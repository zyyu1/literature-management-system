// WP-SYNC-3 closed research-note body codec (DESIGN §2).
//
// The op body (WP-SYNC-1 `body`) of a research note is a closed JSON object:
//
//   {
//     schema: "lms.research-note.v1",
//     paper:  { ownerScope, libraryType, libraryId, itemKey },
//     fields: { researchQuestion, argumentsAndContent, theoriesAndMethods,
//               contributionsAndInnovations, limitations }
//   }
//
// The WP-04 text rules are enforced HERE, before any op exists:
//   * exactly the five frozen keys, each value a JSON string (empty is allowed);
//   * no lone surrogate;
//   * no U+0000;
//   * <= 16 KiB UTF-8 per field and <= 48 KiB UTF-8 for the five fields together;
//   * values are stored byte-identically: no Unicode normalisation, trimming, newline conversion,
//     tab expansion, HTML conversion or default text. TAB, CR, LF and every other control character
//     except U+0000 (for example U+0001) are preserved verbatim.
//
// Each rule has its own reason code. A body that fails any rule is never rendered as a note: the
// NoteService reports it as an unreadable version. `decodeBody` never mutates its input and never
// throws anything except NoteBodyError (or NoteIdError for an invalid paper tuple, which is rewrapped
// as NOTE_PAPER_INVALID so the body codec only exposes body reason codes).
import { NOTE_KEYS } from '../../wp-02-project-paper-read/src/catalog.mjs';
import { normaliseTuple, NoteIdError } from './note-id.mjs';

export const NOTE_SCHEMA = 'lms.research-note.v1';
export const BODY_KEYS = Object.freeze(['schema', 'paper', 'fields']);
export const PAPER_KEYS = Object.freeze(['ownerScope', 'libraryType', 'libraryId', 'itemKey']);
export const MAX_FIELD_BYTES = 16 * 1024;
export const MAX_TOTAL_BYTES = 48 * 1024;

export class NoteBodyError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'NoteBodyError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new NoteBodyError(code, message, details);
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

/** True when a string contains an unpaired UTF-16 surrogate (a lone surrogate). */
export function hasLoneSurrogate(value) {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

// One field's text rules, in a fixed order so every rejection is reproducible.
function validateFieldText(key, value) {
  if (typeof value !== 'string') {
    fail('NOTE_FIELD_NOT_STRING', `field ${JSON.stringify(key)} must be a string`, { key });
  }
  if (value.includes('\u0000')) {
    fail('NOTE_TEXT_NUL', `field ${JSON.stringify(key)} contains U+0000`, { key });
  }
  if (hasLoneSurrogate(value)) {
    fail('NOTE_TEXT_LONE_SURROGATE', `field ${JSON.stringify(key)} contains a lone surrogate`, { key });
  }
  const bytes = Buffer.byteLength(value, 'utf8');
  if (bytes > MAX_FIELD_BYTES) {
    fail('NOTE_FIELD_TOO_LARGE', `field ${JSON.stringify(key)} is ${bytes} UTF-8 bytes; the limit is ${MAX_FIELD_BYTES}`, {
      key, bytes, limit: MAX_FIELD_BYTES,
    });
  }
  return bytes;
}

/**
 * Validate the five WP-04 note fields and return a frozen copy in the frozen WP-04 order.
 * The copy is byte-identical to the input values: no normalisation of any kind is applied.
 */
export function validateFields(fields) {
  if (!isPlainObject(fields)) fail('NOTE_FIELDS_NOT_OBJECT', 'fields must be a plain object of exactly the five WP-04 keys');
  for (const key of Object.keys(fields)) {
    if (!NOTE_KEYS.includes(key)) fail('NOTE_UNKNOWN_FIELD', `unknown field ${JSON.stringify(key)}`, { key });
  }
  for (const key of NOTE_KEYS) {
    if (!Object.hasOwn(fields, key)) fail('NOTE_MISSING_FIELD', `missing field ${JSON.stringify(key)}`, { key });
  }
  let total = 0;
  for (const key of NOTE_KEYS) total += validateFieldText(key, fields[key]);
  if (total > MAX_TOTAL_BYTES) {
    fail('NOTE_TEXT_TOO_LARGE', `the five fields are ${total} UTF-8 bytes; the limit is ${MAX_TOTAL_BYTES}`, {
      bytes: total, limit: MAX_TOTAL_BYTES,
    });
  }
  const copy = {};
  for (const key of NOTE_KEYS) copy[key] = fields[key];
  return deepFreeze(copy);
}

/**
 * Build the closed body for a paper tuple and its five fields.
 * Tuple and text rules run before the caller can create an op.
 */
export function encodeBody(tuple, fields) {
  const paper = normaliseTuple(tuple);
  const validated = validateFields(fields);
  const body = {
    schema: NOTE_SCHEMA,
    paper: {
      ownerScope: paper.ownerScope,
      libraryType: paper.libraryType,
      libraryId: paper.libraryId,
      itemKey: paper.itemKey,
    },
    fields: validated,
  };
  return deepFreeze(body);
}

/** Decode and validate a whole-note body. Returns `{schema, paper, fields}` (frozen). */
export function decodeBody(body) {
  if (!isPlainObject(body)) fail('NOTE_BODY_NOT_OBJECT', 'a note body must be a plain JSON object');
  for (const key of Object.keys(body)) {
    if (!BODY_KEYS.includes(key)) fail('NOTE_BODY_UNKNOWN_KEY', `unknown note body key ${JSON.stringify(key)}`, { key });
  }
  for (const key of BODY_KEYS) {
    if (!Object.hasOwn(body, key)) fail('NOTE_BODY_MISSING_KEY', `missing note body key ${JSON.stringify(key)}`, { key });
  }
  if (body.schema !== NOTE_SCHEMA) {
    fail('NOTE_SCHEMA_INVALID', `the note body schema must be ${JSON.stringify(NOTE_SCHEMA)}`);
  }
  let paper;
  try {
    paper = normaliseTuple(body.paper);
  } catch (error) {
    if (error instanceof NoteIdError) {
      fail('NOTE_PAPER_INVALID', 'the note body paper tuple is not a valid canonical paper tuple', {
        cause: error.code,
      });
    }
    throw error;
  }
  const fields = validateFields(body.fields);
  return deepFreeze({ schema: NOTE_SCHEMA, paper, fields });
}

/**
 * Decode a body received from another device without throwing.
 * Returns `{readable:true, schema, paper, fields}` or `{readable:false, code}`; the caller renders the
 * second case as an unreadable version and never as note text.
 */
export function decodeBodyOrUnreadable(body) {
  try {
    const decoded = decodeBody(body);
    return { readable: true, schema: decoded.schema, paper: decoded.paper, fields: decoded.fields };
  } catch (error) {
    if (error instanceof NoteBodyError) return { readable: false, code: error.code };
    throw error;
  }
}
