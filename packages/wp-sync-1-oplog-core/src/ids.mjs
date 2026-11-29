// 128-bit random identifiers for WP-SYNC-1.
//
// Every id is 16 random bytes rendered as 32 lowercase hexadecimal characters. The random byte
// source is injectable so tests can be fully deterministic; production callers use node:crypto.
import { randomBytes as nodeRandomBytes } from 'node:crypto';

export const ID_BYTES = 16;
export const ID_HEX_LENGTH = ID_BYTES * 2;
export const ID_RE = /^[0-9a-f]{32}$/;

export class IdError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.name = 'IdError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new IdError(code, message);
}

export function bytesToHex(bytes) {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

/** True for a canonical 128-bit id (32 lowercase hex characters). */
export function isId128(value) {
  return typeof value === 'string' && ID_RE.test(value);
}

/** Assert the 128-bit id shape and return it unchanged. */
export function assertId128(value, label = 'id') {
  if (!isId128(value)) fail('ID_INVALID', `${label} is not a 128-bit lowercase hex id`);
  return value;
}

function readRandomBytes(randomBytes, count) {
  const out = randomBytes(count);
  if (!(out instanceof Uint8Array) || out.length !== count) {
    fail('ID_RNG_INVALID', `random source must return exactly ${count} bytes`);
  }
  return out;
}

/** One-shot 128-bit id from an injectable random byte source. */
export function randomId128(randomBytes = nodeRandomBytes) {
  if (typeof randomBytes !== 'function') fail('ID_RNG_INVALID', 'random source must be a function');
  return bytesToHex(readRandomBytes(randomBytes, ID_BYTES));
}

/**
 * Injectable id source used by a replica. Each call consumes ID_BYTES from the injected source, so a
 * seeded byte generator makes every opId, deviceId and segment suffix reproducible.
 */
export class IdSource {
  constructor({ randomBytes = nodeRandomBytes } = {}) {
    if (typeof randomBytes !== 'function') fail('ID_RNG_INVALID', 'random source must be a function');
    this.randomBytes = randomBytes;
  }

  /** 128 random bits as 32 lowercase hex characters. */
  id128() {
    return bytesToHex(readRandomBytes(this.randomBytes, ID_BYTES));
  }

  opId() {
    return this.id128();
  }

  deviceId() {
    return this.id128();
  }

  noteId() {
    return this.id128();
  }

  segmentSuffix() {
    return this.id128();
  }
}
