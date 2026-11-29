// Per-device HEAD for WP-SYNC-1 (sync design §2).
//
// HEAD is the only rewritten file and only its owner rewrites it. It carries the last committed
// per-device seq, the ordered segment list with hashes, a `seen` vector for future GC and the HEAD
// stamp. A segment that exists remotely but is not listed here is an orphan and is ignored until a
// HEAD lists it (crash between segment PUT and HEAD write).
import { sha256Hex } from './canonical.mjs';
import { isId128 } from './ids.mjs';
import { assertHlc } from './hlc.mjs';
import { parseSegmentName, decodeSegment } from './segment.mjs';

export const HEAD_KEYS = Object.freeze(['deviceId', 'lastSeq', 'segments', 'seen', 'hlc']);
export const SEGMENT_ENTRY_KEYS = Object.freeze(['name', 'sha256', 'firstSeq', 'lastSeq']);
export const SHA256_RE = /^[0-9a-f]{64}$/;

export class HeadError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'HeadError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new HeadError(code, message, details);
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function deepFreeze(value) {
  if (value === null || typeof value !== 'object') return value;
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return Object.freeze(value);
}

function assertClosedObject(value, keys, label, code) {
  if (!isPlainObject(value)) fail(code, `${label} must be a plain object`);
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) fail('HEAD_UNKNOWN_KEY', `unknown ${label} key ${JSON.stringify(key)}`, { key });
  }
  for (const key of keys) {
    if (!Object.hasOwn(value, key)) fail('HEAD_MISSING_KEY', `missing ${label} key ${JSON.stringify(key)}`, { key });
  }
}

/** Validate one HEAD segment descriptor {name, sha256, firstSeq, lastSeq}. */
export function validateSegmentEntry(entry) {
  assertClosedObject(entry, SEGMENT_ENTRY_KEYS, 'segment entry', 'HEAD_SEGMENT_ENTRY_INVALID');
  const parsed = parseSegmentName(entry.name);
  if (typeof entry.sha256 !== 'string' || !SHA256_RE.test(entry.sha256)) {
    fail('HEAD_SEGMENT_ENTRY_INVALID', 'segment sha256 must be 64 lowercase hex characters');
  }
  if (!Number.isSafeInteger(entry.firstSeq) || entry.firstSeq < 1) {
    fail('HEAD_SEGMENT_ENTRY_INVALID', 'segment firstSeq must be a safe integer >= 1');
  }
  if (!Number.isSafeInteger(entry.lastSeq) || entry.lastSeq < entry.firstSeq) {
    fail('HEAD_SEGMENT_ENTRY_INVALID', 'segment lastSeq must be a safe integer >= firstSeq');
  }
  if (parsed.firstSeq !== entry.firstSeq) {
    fail('HEAD_SEGMENT_NAME_MISMATCH', 'segment file name firstSeq does not match the descriptor', {
      name: entry.name, firstSeq: entry.firstSeq,
    });
  }
  return deepFreeze({
    name: entry.name, sha256: entry.sha256, firstSeq: entry.firstSeq, lastSeq: entry.lastSeq,
  });
}

/** Validate a complete HEAD and return a frozen normalised copy. */
export function validateHead(head) {
  assertClosedObject(head, HEAD_KEYS, 'HEAD', 'HEAD_INVALID');
  if (!isId128(head.deviceId)) fail('HEAD_INVALID_DEVICE_ID', 'HEAD deviceId must be a 128-bit lowercase hex id');
  if (!Number.isSafeInteger(head.lastSeq) || head.lastSeq < 0) {
    fail('HEAD_INVALID_LAST_SEQ', 'HEAD lastSeq must be a safe integer >= 0');
  }
  try {
    assertHlc(head.hlc, 'HEAD hlc');
  } catch (error) {
    fail('HEAD_INVALID_HLC', 'HEAD hlc must be {wall, counter}', { cause: error.code });
  }
  if (!isPlainObject(head.seen)) fail('HEAD_INVALID_SEEN', 'HEAD seen must be a plain object');
  const seen = {};
  for (const key of Object.keys(head.seen)) {
    if (!isId128(key)) fail('HEAD_INVALID_SEEN', `seen key ${JSON.stringify(key)} is not a deviceId`);
    const value = head.seen[key];
    if (!Number.isSafeInteger(value) || value < 0) {
      fail('HEAD_INVALID_SEEN', `seen[${key}] must be a non-negative safe integer`);
    }
    seen[key] = value;
  }
  if (!Object.hasOwn(seen, head.deviceId)) {
    fail('HEAD_SEEN_MISSING_SELF', 'HEAD seen must include the owning device');
  }
  if (seen[head.deviceId] !== head.lastSeq) {
    fail('HEAD_SEEN_SELF_MISMATCH', 'HEAD seen[deviceId] must equal lastSeq', {
      seen: seen[head.deviceId], lastSeq: head.lastSeq,
    });
  }
  if (!Array.isArray(head.segments)) fail('HEAD_INVALID_SEGMENTS', 'HEAD segments must be an array');
  const segments = [];
  const names = new Set();
  let expectedFirst = 1;
  for (const rawEntry of head.segments) {
    const entry = validateSegmentEntry(rawEntry);
    if (names.has(entry.name)) fail('HEAD_SEGMENT_DUPLICATE_NAME', `duplicate segment name ${entry.name}`);
    if (entry.firstSeq !== expectedFirst) {
      fail('HEAD_SEGMENT_GAP', `segment ${entry.name} starts at ${entry.firstSeq}; expected ${expectedFirst}`, {
        expectedFirst, actualFirst: entry.firstSeq,
      });
    }
    names.add(entry.name);
    expectedFirst = entry.lastSeq + 1;
    segments.push(entry);
  }
  if (segments.length === 0) {
    if (head.lastSeq !== 0) fail('HEAD_LASTSEQ_MISMATCH', 'an empty HEAD must have lastSeq 0');
  } else if (segments[segments.length - 1].lastSeq !== head.lastSeq) {
    fail('HEAD_LASTSEQ_MISMATCH', 'lastSeq must equal the last segment lastSeq', {
      lastSeq: head.lastSeq, lastSegment: segments[segments.length - 1].lastSeq,
    });
  }
  return deepFreeze({
    deviceId: head.deviceId,
    lastSeq: head.lastSeq,
    segments,
    seen,
    hlc: { wall: head.hlc.wall, counter: head.hlc.counter },
  });
}

/** Fresh empty HEAD for a device. */
export function createHead(deviceId, hlc, seen = {}) {
  try {
    assertHlc(hlc, 'HEAD hlc');
  } catch (error) {
    fail('HEAD_INVALID_HLC', 'createHead needs a valid hlc', { cause: error.code });
  }
  if (!isId128(deviceId)) fail('HEAD_INVALID_DEVICE_ID', 'deviceId must be a 128-bit lowercase hex id');
  if (seen === null || typeof seen !== 'object' || Array.isArray(seen)) {
    fail('HEAD_INVALID_SEEN', 'seen must be a plain object');
  }
  return validateHead({
    deviceId,
    lastSeq: 0,
    segments: [],
    seen: { ...seen, [deviceId]: 0 },
    hlc,
  });
}

/**
 * Append a segment descriptor to a HEAD. Keeps lastSeq, the segment list and the owner's `seen`
 * entry consistent; any gap, duplicate name or malformed descriptor is refused and the input HEAD is
 * left untouched.
 */
export function appendSegment(head, entry, options = {}) {
  const normalHead = validateHead(head);
  const normalEntry = validateSegmentEntry(entry);
  if (normalHead.segments.some((existing) => existing.name === normalEntry.name)) {
    fail('HEAD_SEGMENT_DUPLICATE_NAME', `segment ${normalEntry.name} is already listed`);
  }
  const expectedFirst = normalHead.lastSeq + 1;
  if (normalEntry.firstSeq !== expectedFirst) {
    fail('HEAD_SEGMENT_GAP', `segment starts at ${normalEntry.firstSeq}; expected ${expectedFirst}`, {
      expectedFirst, actualFirst: normalEntry.firstSeq,
    });
  }
  const extraSeen = options.seen === undefined ? {} : options.seen;
  if (extraSeen === null || typeof extraSeen !== 'object' || Array.isArray(extraSeen)) {
    fail('HEAD_INVALID_SEEN', 'options.seen must be a plain object');
  }
  const nextHlc = options.hlc === undefined ? normalHead.hlc : options.hlc;
  try {
    assertHlc(nextHlc, 'HEAD hlc');
  } catch (error) {
    fail('HEAD_INVALID_HLC', 'appendSegment options.hlc must be a valid hlc', { cause: error.code });
  }
  return validateHead({
    deviceId: normalHead.deviceId,
    lastSeq: normalEntry.lastSeq,
    segments: [...normalHead.segments, normalEntry],
    seen: { ...normalHead.seen, ...extraSeen, [normalHead.deviceId]: normalEntry.lastSeq },
    hlc: nextHlc,
  });
}

/** True when the HEAD lists a segment with this exact name. */
export function headListsSegment(head, name) {
  return validateHead(head).segments.some((entry) => entry.name === name);
}

/**
 * Verify a fetched segment against a HEAD entry: it must be listed (orphans are ignored), its sha256
 * must match the listed hash, and its ops must be the listed device's contiguous seq interval.
 * Returns {entry, ops}; throws a dedicated HEAD_* code otherwise.
 */
export function verifySegment(head, name, bytes) {
  const normalHead = validateHead(head);
  if (typeof name !== 'string') fail('HEAD_SEGMENT_NOT_LISTED', 'segment name must be a string');
  const entry = normalHead.segments.find((candidate) => candidate.name === name);
  if (!entry) {
    fail('HEAD_SEGMENT_NOT_LISTED', `segment ${name} is not listed by HEAD; it is an orphan and is ignored`);
  }
  let actualSha;
  try {
    actualSha = sha256Hex(bytes);
  } catch {
    fail('HEAD_SEGMENT_HASH_MISMATCH', 'segment bytes must be a string or byte array');
  }
  if (actualSha !== entry.sha256) {
    fail('HEAD_SEGMENT_HASH_MISMATCH', 'segment sha256 does not match HEAD', {
      expected: entry.sha256, actual: actualSha,
    });
  }
  const ops = decodeSegment(bytes);
  if (ops[0].deviceId !== normalHead.deviceId) {
    fail('HEAD_SEGMENT_DEVICE_MISMATCH', 'segment ops belong to another device than the HEAD owner');
  }
  if (ops[0].seq !== entry.firstSeq || ops[ops.length - 1].seq !== entry.lastSeq) {
    fail('HEAD_SEGMENT_RANGE_MISMATCH', 'segment seq interval does not match HEAD', {
      expected: { firstSeq: entry.firstSeq, lastSeq: entry.lastSeq },
      actual: { firstSeq: ops[0].seq, lastSeq: ops[ops.length - 1].seq },
    });
  }
  return { entry, ops };
}
