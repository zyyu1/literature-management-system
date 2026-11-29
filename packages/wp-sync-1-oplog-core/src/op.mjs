// Closed op schema for WP-SYNC-1 (sync design §3, Q8).
//
// An op is one whole-note change produced by exactly one device:
//
//   { opId, deviceId, seq, hlc, kind, noteId, parents, body, bodyHash, choice? }
//
//   kind        create | edit | delete | resolve
//   parents     [] for create; exactly one versionId for edit/delete; >= 2 for resolve
//   body        whole-note JSON object, or null only for delete
//   bodyHash    sha256 of the canonical JSON body (sha256("null") for delete)
//   choice      resolve only: "merge" or "keep:<versionId>" (the target must be a parent)
//
// `enc` is reserved for a later encryption layer (Q8). In v1 any op that carries the key is rejected
// with OP_ENC_RESERVED, even before the generic closed-schema check. Unknown keys are rejected with
// OP_UNKNOWN_KEY. Every rejection has a dedicated reason code and never changes any state.
import { canonicalJson, canonicalBytes, stableClone, sha256Hex } from './canonical.mjs';
import { isId128 } from './ids.mjs';
import { assertHlc } from './hlc.mjs';

export const OP_KINDS = Object.freeze(['create', 'edit', 'delete', 'resolve']);
export const OP_KEYS = Object.freeze([
  'opId', 'deviceId', 'seq', 'hlc', 'kind', 'noteId', 'parents', 'body', 'bodyHash', 'choice',
]);
export const REQUIRED_OP_KEYS = Object.freeze([
  'opId', 'deviceId', 'seq', 'hlc', 'kind', 'noteId', 'parents', 'body', 'bodyHash',
]);
export const RESERVED_ENC_KEY = 'enc';
export const BODY_HASH_RE = /^[0-9a-f]{64}$/;
export const NOTE_ID_RE = /^[A-Za-z0-9._:-]{1,256}$/;
export const KEEP_CHOICE_RE = /^keep:([0-9a-f]{32})$/;

export class OpError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'OpError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new OpError(code, message, details);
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

function bodyBytesFor(body) {
  try {
    return canonicalBytes(body);
  } catch (error) {
    fail('OP_BODY_INVALID', 'body is not canonical JSON data', { cause: error.code || 'CANONICAL' });
  }
}

/** sha256 hex of the canonical JSON body. `null` hashes as the four bytes `null`. */
export function bodyHashFor(body) {
  return sha256Hex(bodyBytesFor(body));
}

function assertKnownKeys(raw) {
  if (Object.hasOwn(raw, RESERVED_ENC_KEY)) {
    fail('OP_ENC_RESERVED', 'enc is reserved for a later encryption layer and is rejected in v1');
  }
  for (const key of Object.keys(raw)) {
    if (!OP_KEYS.includes(key)) fail('OP_UNKNOWN_KEY', `unknown key ${JSON.stringify(key)}`, { key });
  }
  for (const key of REQUIRED_OP_KEYS) {
    if (!Object.hasOwn(raw, key)) fail('OP_MISSING_KEY', `missing key ${JSON.stringify(key)}`, { key });
  }
}

function validateParents(raw) {
  if (!Array.isArray(raw.parents)) fail('OP_INVALID_PARENTS', 'parents must be an array');
  const parents = [];
  const seen = new Set();
  for (const parent of raw.parents) {
    if (!isId128(parent)) fail('OP_INVALID_PARENTS', 'every parent must be a 128-bit version id');
    if (seen.has(parent)) fail('OP_PARENTS_DUPLICATE', `duplicate parent ${parent}`);
    seen.add(parent);
    parents.push(parent);
  }
  return parents;
}

function validateKindRules(kind, parents, body, choice) {
  switch (kind) {
    case 'create':
      if (parents.length !== 0) fail('OP_PARENTS_CREATE_NOT_EMPTY', 'create must not name parents');
      if (!isPlainObject(body)) fail('OP_BODY_REQUIRED', 'create body must be a whole-note JSON object');
      break;
    case 'edit':
      if (parents.length !== 1) fail('OP_PARENTS_SINGLE_REQUIRED', 'edit must name exactly one parent');
      if (!isPlainObject(body)) fail('OP_BODY_REQUIRED', 'edit body must be a whole-note JSON object');
      break;
    case 'delete':
      if (parents.length !== 1) fail('OP_PARENTS_SINGLE_REQUIRED', 'delete must name exactly one parent');
      if (body !== null) fail('OP_BODY_DELETE_NOT_NULL', 'delete body must be null');
      break;
    case 'resolve':
      if (parents.length < 2) fail('OP_PARENTS_RESOLVE_MIN', 'resolve must name at least two parents');
      if (!isPlainObject(body)) fail('OP_BODY_REQUIRED', 'resolve body must be a whole-note JSON object');
      break;
    default:
      fail('OP_INVALID_KIND', `kind must be one of ${OP_KINDS.join(', ')}`);
  }
}

function validateChoice(kind, parents, choice) {
  if (kind !== 'resolve') {
    if (choice !== undefined) fail('OP_CHOICE_NOT_ALLOWED', `choice is not allowed on ${kind}`);
    return null;
  }
  if (choice === undefined) fail('OP_CHOICE_REQUIRED', 'resolve must carry a choice');
  if (typeof choice !== 'string') fail('OP_CHOICE_INVALID', 'choice must be a string');
  if (choice === 'merge') return 'merge';
  const keep = KEEP_CHOICE_RE.exec(choice);
  if (!keep) fail('OP_CHOICE_INVALID', 'choice must be "merge" or "keep:<versionId>"');
  const target = keep[1];
  if (!parents.includes(target)) {
    fail('OP_CHOICE_TARGET_NOT_PARENT', 'keep:<versionId> target must be one of the op parents', { target });
  }
  return choice;
}

/**
 * Validate and normalise an op. Returns a deeply frozen object in canonical key order. The result is
 * what callers store and re-encode; the input is never mutated.
 */
export function validateOp(raw) {
  if (!isPlainObject(raw)) fail('OP_NOT_OBJECT', 'op must be a plain JSON object');
  assertKnownKeys(raw);
  if (!isId128(raw.opId)) fail('OP_INVALID_OPID', 'opId must be a 128-bit lowercase hex id');
  if (!isId128(raw.deviceId)) fail('OP_INVALID_DEVICE_ID', 'deviceId must be a 128-bit lowercase hex id');
  if (!Number.isSafeInteger(raw.seq) || raw.seq < 1) fail('OP_INVALID_SEQ', 'seq must be a safe integer >= 1');
  try {
    assertHlc(raw.hlc, 'op hlc');
  } catch (error) {
    fail('OP_INVALID_HLC', 'hlc must be {wall, counter} non-negative safe integers', { cause: error.code });
  }
  if (!OP_KINDS.includes(raw.kind)) fail('OP_INVALID_KIND', `kind must be one of ${OP_KINDS.join(', ')}`);
  if (typeof raw.noteId !== 'string' || !NOTE_ID_RE.test(raw.noteId)) {
    fail('OP_INVALID_NOTE_ID', 'noteId must be 1..256 characters from [A-Za-z0-9._:-]');
  }
  const parents = validateParents(raw);
  if (raw.body !== null && !isPlainObject(raw.body)) {
    fail(raw.kind === 'delete' ? 'OP_BODY_DELETE_NOT_NULL' : 'OP_BODY_REQUIRED', 'body must be a whole-note JSON object');
  }
  validateKindRules(raw.kind, parents, raw.body, raw.choice);
  if (typeof raw.bodyHash !== 'string' || !BODY_HASH_RE.test(raw.bodyHash)) {
    fail('OP_INVALID_BODY_HASH', 'bodyHash must be 64 lowercase hex characters');
  }
  let bodyHash;
  try {
    bodyHash = bodyHashFor(raw.body);
  } catch (error) {
    fail('OP_BODY_INVALID', 'body is not canonical JSON data', { cause: error.code });
  }
  if (raw.bodyHash !== bodyHash) {
    fail('OP_BODY_HASH_MISMATCH', 'bodyHash does not match the canonical body bytes', {
      expected: bodyHash, actual: raw.bodyHash,
    });
  }
  const choice = validateChoice(raw.kind, parents, raw.choice);
  const normalised = {
    opId: raw.opId,
    deviceId: raw.deviceId,
    seq: raw.seq,
    hlc: { wall: raw.hlc.wall, counter: raw.hlc.counter },
    kind: raw.kind,
    noteId: raw.noteId,
    parents,
    body: stableClone(raw.body),
    bodyHash,
  };
  if (choice !== null) normalised.choice = choice;
  return deepFreeze(normalised);
}

/** Build an op from its logical fields, computing bodyHash. */
export function buildOp({
  opId, deviceId, seq, hlc, kind, noteId, parents = [], body = undefined, choice = undefined,
} = {}) {
  const effectiveBody = body === undefined && kind === 'delete' ? null : body;
  const raw = {
    opId,
    deviceId,
    seq,
    hlc,
    kind,
    noteId,
    parents: Array.isArray(parents) ? [...parents] : parents,
    body: effectiveBody,
    bodyHash: bodyHashFor(effectiveBody),
  };
  if (choice !== undefined) raw.choice = choice;
  return validateOp(raw);
}

/** Canonical JSON text of a validated op. */
export function encodeOp(op) {
  return canonicalJson(validateOp(op));
}

/** Canonical UTF-8 bytes of a validated op. */
export function encodeOpBytes(op) {
  return Buffer.from(encodeOp(op), 'utf8');
}

/** Parse and validate one op from JSON text or bytes. */
export function decodeOp(text) {
  let source;
  if (typeof text === 'string') source = text;
  else if (text instanceof Uint8Array) source = Buffer.from(text).toString('utf8');
  else fail('OP_DECODE_INVALID', 'op input must be a string, Buffer or Uint8Array');
  let raw;
  try {
    raw = JSON.parse(source);
  } catch {
    fail('OP_DECODE_INVALID', 'op is not valid JSON');
  }
  return validateOp(raw);
}
