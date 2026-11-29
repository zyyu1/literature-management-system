// Canonical JSON for WP-SYNC-1.
//
// The canonical form is UTF-8 JSON with object keys sorted recursively, no insignificant whitespace,
// JSON string escaping exactly as produced by JSON.stringify and finite JSON numbers. It is used for
// every byte-level contract in the package (op bodies, segments, comparisons, hashes).
//
// Only JSON data is accepted: null, booleans, strings, finite numbers, arrays and plain objects.
// undefined, functions, symbols, BigInt, non-finite numbers, unsafe integers, sparse arrays, symbol
// keys, class instances and cycles are rejected with a dedicated code instead of being coerced
// silently.
import { createHash } from 'node:crypto';

const MAX_DEPTH = 64;
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

export class CanonicalError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.name = 'CanonicalError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new CanonicalError(code, message);
}

function isPlainObject(value) {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function encode(value, depth, stack) {
  if (depth > MAX_DEPTH) fail('CANONICAL_DEPTH', `value nests deeper than ${MAX_DEPTH} levels`);
  if (value === null) return 'null';
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'string':
      return JSON.stringify(value);
    case 'number': {
      if (!Number.isFinite(value)) fail('CANONICAL_NUMBER', `non-finite number ${String(value)}`);
      if (Number.isInteger(value) && !Number.isSafeInteger(value)) {
        fail('CANONICAL_UNSAFE_INTEGER', `integer ${String(value)} is outside the safe range`);
      }
      // JSON.stringify gives the ECMAScript canonical number form; -0 becomes "0".
      return JSON.stringify(value);
    }
    case 'object':
      break;
    default:
      fail('CANONICAL_TYPE', `unsupported ${typeof value} value`);
  }
  if (stack.has(value)) fail('CANONICAL_CYCLE', 'cyclic value');
  if (stack.size >= MAX_DEPTH) fail('CANONICAL_DEPTH', `value nests deeper than ${MAX_DEPTH} levels`);
  stack.add(value);
  try {
    if (Array.isArray(value)) {
      const parts = [];
      for (let index = 0; index < value.length; index += 1) {
        if (!(index in value)) fail('CANONICAL_SPARSE_ARRAY', `array index ${index} is a hole`);
        parts.push(encode(value[index], depth + 1, stack));
      }
      return `[${parts.join(',')}]`;
    }
    if (!isPlainObject(value)) fail('CANONICAL_OBJECT', 'only plain objects are JSON-serialisable here');
    if (Object.getOwnPropertySymbols(value).length > 0) fail('CANONICAL_SYMBOL_KEY', 'symbol keys are not JSON');
    const keys = Object.keys(value).sort();
    const parts = [];
    for (const key of keys) {
      if (value[key] === undefined) fail('CANONICAL_UNDEFINED', `property ${JSON.stringify(key)} is undefined`);
      parts.push(`${JSON.stringify(key)}:${encode(value[key], depth + 1, stack)}`);
    }
    return `{${parts.join(',')}}`;
  } finally {
    stack.delete(value);
  }
}

/** Canonical JSON text for a JSON value. Throws CanonicalError with a dedicated code. */
export function canonicalJson(value) {
  return encode(value, 0, new Set());
}

/** Canonical JSON encoded as UTF-8 bytes. */
export function canonicalBytes(value) {
  return Buffer.from(canonicalJson(value), 'utf8');
}

/** Lowercase SHA-256 hex of a string (UTF-8) or a byte sequence. */
export function sha256Hex(data) {
  let bytes;
  if (typeof data === 'string') {
    bytes = Buffer.from(data, 'utf8');
  } else if (data instanceof Uint8Array) {
    bytes = Buffer.isBuffer(data) ? data : Buffer.from(data);
  } else {
    throw new TypeError('sha256Hex expects a string, Buffer or Uint8Array');
  }
  return createHash('sha256').update(bytes).digest('hex');
}

/** Deep copy of a JSON value with canonical key order and no shared references. */
export function stableClone(value) {
  return JSON.parse(canonicalJson(value));
}

/** Structural equality in canonical bytes. */
export function canonicalEqual(left, right) {
  return canonicalJson(left) === canonicalJson(right);
}

/** True when a value is JSON data this module can canonicalise. */
export function isCanonicalJsonValue(value) {
  try {
    canonicalJson(value);
    return true;
  } catch {
    return false;
  }
}
