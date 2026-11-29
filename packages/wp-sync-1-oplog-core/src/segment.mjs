// Immutable op segment for WP-SYNC-1 (sync design §2/§3).
//
// A segment is one JSON array of ops produced by exactly ONE device, with contiguous per-device seq
// numbers (first, first+1, ...). Its file name is `seg-<firstSeq>-<rand>.json`, where <rand> is a
// 128-bit lowercase hex suffix. Encoded size is capped at 1 MiB. Segments are written once and never
// rewritten; HEAD lists them with their sha256.
import { canonicalJson, sha256Hex } from './canonical.mjs';
import { isId128 } from './ids.mjs';
import { validateOp } from './op.mjs';

export const SEGMENT_MAX_BYTES = 1024 * 1024;
export const SEGMENT_NAME_RE = /^seg-([1-9][0-9]*)-([0-9a-f]{32})\.json$/;

export class SegmentError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'SegmentError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new SegmentError(code, message, details);
}

/** Build the canonical segment file name. */
export function segmentName(firstSeq, rand) {
  if (!Number.isSafeInteger(firstSeq) || firstSeq < 1) fail('SEGMENT_NAME_INVALID', 'firstSeq must be >= 1');
  if (!isId128(rand)) fail('SEGMENT_NAME_INVALID', 'segment suffix must be a 128-bit lowercase hex id');
  return `seg-${firstSeq}-${rand}.json`;
}

/** Parse a segment file name into {firstSeq, rand}. */
export function parseSegmentName(name) {
  if (typeof name !== 'string') fail('SEGMENT_NAME_INVALID', 'segment name must be a string');
  const match = SEGMENT_NAME_RE.exec(name);
  if (!match) fail('SEGMENT_NAME_INVALID', `not a segment name: ${JSON.stringify(name)}`);
  return { firstSeq: Number(match[1]), rand: match[2] };
}

function payloadLength(bytes) {
  if (typeof bytes === 'string') return Buffer.byteLength(bytes, 'utf8');
  if (bytes instanceof Uint8Array) return bytes.length;
  fail('SEGMENT_INPUT_INVALID', 'segment input must be a string, Buffer or Uint8Array');
}

function assertSegmentSize(bytes) {
  const length = payloadLength(bytes);
  if (length > SEGMENT_MAX_BYTES) {
    fail('SEGMENT_TOO_LARGE', `segment is ${length} bytes; the limit is ${SEGMENT_MAX_BYTES}`);
  }
  return length;
}

/**
 * Validate one segment's ops and return the normalised ops plus the concrete interval.
 * Rules: non-empty array, each op schema-valid, exactly one device, contiguous seq numbers in array
 * order, no duplicate opId.
 */
export function validateSegment(ops) {
  if (!Array.isArray(ops) || ops.length === 0) fail('SEGMENT_EMPTY', 'a segment must be a non-empty array of ops');
  const normalised = [];
  const opIds = new Set();
  let deviceId = null;
  let previousSeq = null;
  for (let index = 0; index < ops.length; index += 1) {
    const op = validateOp(ops[index]);
    if (deviceId === null) deviceId = op.deviceId;
    else if (op.deviceId !== deviceId) {
      fail('SEGMENT_MULTI_DEVICE', 'a segment may contain ops from exactly one device', {
        first: deviceId, at: index, deviceId: op.deviceId,
      });
    }
    if (previousSeq !== null && op.seq !== previousSeq + 1) {
      fail('SEGMENT_SEQ_NOT_CONTIGUOUS', `seq ${op.seq} does not follow ${previousSeq}`, { at: index });
    }
    if (opIds.has(op.opId)) fail('SEGMENT_DUPLICATE_OPID', `duplicate opId ${op.opId}`, { at: index });
    opIds.add(op.opId);
    previousSeq = op.seq;
    normalised.push(op);
  }
  return {
    deviceId,
    firstSeq: normalised[0].seq,
    lastSeq: normalised[normalised.length - 1].seq,
    ops: normalised,
  };
}

/** Encode one segment as canonical UTF-8 JSON bytes, enforcing the 1 MiB cap. */
export function encodeSegment(ops) {
  const segment = validateSegment(ops);
  const bytes = Buffer.from(canonicalJson(segment.ops), 'utf8');
  assertSegmentSize(bytes);
  return bytes;
}

/** Decode and validate one segment from JSON text or bytes. */
export function decodeSegment(bytes) {
  assertSegmentSize(bytes);
  const text = typeof bytes === 'string' ? bytes : Buffer.from(bytes).toString('utf8');
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    fail('SEGMENT_DECODE_INVALID', 'segment is not valid JSON');
  }
  if (!Array.isArray(raw)) fail('SEGMENT_NOT_ARRAY', 'a segment must be a JSON array of ops');
  return validateSegment(raw).ops;
}

/** Lowercase sha256 hex of the exact segment bytes. */
export function segmentSha256(bytes) {
  return sha256Hex(bytes);
}

/** True when encoded bytes fit the segment cap. */
export function isSegmentWithinLimit(bytes) {
  return payloadLength(bytes) <= SEGMENT_MAX_BYTES;
}
