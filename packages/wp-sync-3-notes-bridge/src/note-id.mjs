// WP-SYNC-3 deterministic research-note id (DESIGN §2).
//
// A note belongs to exactly one canonical paper tuple `(ownerScope, libraryType, libraryId, itemKey)`.
// The note id is derived from that tuple only:
//
//   noteId = "rn:" + first 40 lowercase hex characters of sha256(canonicalJson(tuple))
//
// Consequences that the tests pin:
//   * the id is pure: no clock, no random source, no device id, no fixture membership;
//   * it is canonical: array and object argument forms, and any key order, give the same bytes;
//   * the same tuple gives the same id on every device and in every process;
//   * the result satisfies WP-SYNC-1 `NOTE_ID_RE` (1..256 characters from [A-Za-z0-9._:-]).
//
// Tuple parts are validated with the frozen WP-02 rules: `LIBRARY_TYPES`, `LIBRARY_ID_RE` and
// `ITEM_KEY_RE` are imported from `wp-02-project-paper-read/src/catalog.mjs` (never copied). WP-02
// itself has no owner-scope rule (its fixture owner ids are used verbatim), so the owner scope uses
// the WP-01 principal id shape `/^[a-z][a-z0-9_]{0,63}$/` inlined here; that shape accepts every
// owner id of the frozen WP-02 fixture and nothing that WP-01 would reject.
import { createHash } from 'node:crypto';
import {
  LIBRARY_TYPES, LIBRARY_ID_RE, ITEM_KEY_RE,
} from '../../wp-02-project-paper-read/src/catalog.mjs';
import { canonicalJson } from '../../wp-sync-1-oplog-core/src/canonical.mjs';
import { NOTE_ID_RE } from '../../wp-sync-1-oplog-core/src/op.mjs';

export const NOTE_ID_PREFIX = 'rn:';
export const NOTE_ID_HEX_LENGTH = 40;
export const PAPER_PARTS = Object.freeze(['ownerScope', 'libraryType', 'libraryId', 'itemKey']);
export const TUPLE_ARITY = PAPER_PARTS.length;
export const OWNER_SCOPE_RE = /^[a-z][a-z0-9_]{0,63}$/;
/** The exact shape every note id produced by this module has. */
export const NOTE_ID_FORMAT_RE = /^rn:[0-9a-f]{40}$/;

export class NoteIdError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'NoteIdError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new NoteIdError(code, message, details);
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function stringParts(parts) {
  const [ownerScope, libraryType, libraryId, itemKey] = parts;
  if (typeof ownerScope !== 'string') fail('TUPLE_PART_TYPE', 'ownerScope must be a string');
  if (typeof libraryType !== 'string') fail('TUPLE_PART_TYPE', 'libraryType must be a string');
  if (typeof libraryId !== 'string') fail('TUPLE_PART_TYPE', 'libraryId must be a string');
  if (typeof itemKey !== 'string') fail('TUPLE_PART_TYPE', 'itemKey must be a string');
  if (!OWNER_SCOPE_RE.test(ownerScope)) {
    fail('TUPLE_OWNER_SCOPE_INVALID', 'ownerScope must match /^[a-z][a-z0-9_]{0,63}$/');
  }
  if (!LIBRARY_TYPES.has(libraryType)) {
    fail('TUPLE_LIBRARY_TYPE_INVALID', 'libraryType must be one of the WP-02 library types (user, group)');
  }
  if (!LIBRARY_ID_RE.test(libraryId)) {
    fail('TUPLE_LIBRARY_ID_INVALID', 'libraryId must match the WP-02 LIBRARY_ID_RE');
  }
  if (!ITEM_KEY_RE.test(itemKey)) {
    fail('TUPLE_ITEM_KEY_INVALID', 'itemKey must match the WP-02 ITEM_KEY_RE');
  }
  return { ownerScope, libraryType, libraryId, itemKey };
}

/**
 * Validate a paper tuple and return it as a frozen canonical object.
 * Accepts `[ownerScope, libraryType, libraryId, itemKey]` or the equivalent closed object.
 */
export function normaliseTuple(input) {
  if (Array.isArray(input)) {
    if (input.length !== TUPLE_ARITY) {
      fail('TUPLE_ARITY', `a paper tuple has exactly ${TUPLE_ARITY} parts, got ${input.length}`);
    }
    return Object.freeze(stringParts(input));
  }
  if (!isPlainObject(input)) fail('TUPLE_NOT_OBJECT', 'a paper tuple must be an array or a plain object');
  for (const key of Object.keys(input)) {
    if (!PAPER_PARTS.includes(key)) fail('TUPLE_UNKNOWN_PART', `unknown paper tuple part ${JSON.stringify(key)}`, { key });
  }
  for (const key of PAPER_PARTS) {
    if (!Object.hasOwn(input, key)) fail('TUPLE_MISSING_PART', `missing paper tuple part ${JSON.stringify(key)}`, { key });
  }
  return Object.freeze(stringParts(PAPER_PARTS.map((key) => input[key])));
}

/**
 * Deterministic note id for a paper tuple. Pure: the only input is the canonical tuple bytes.
 * Throws NoteIdError with a dedicated code for an invalid tuple part.
 */
export function noteIdFor(input) {
  const tuple = normaliseTuple(input);
  const digest = createHash('sha256').update(canonicalJson(tuple), 'utf8').digest('hex');
  const noteId = NOTE_ID_PREFIX + digest.slice(0, NOTE_ID_HEX_LENGTH);
  if (!NOTE_ID_FORMAT_RE.test(noteId) || !NOTE_ID_RE.test(noteId)) {
    fail('NOTE_ID_INVALID', 'the derived note id does not satisfy the WP-SYNC-1 NOTE_ID_RE');
  }
  return noteId;
}

/** True for a note id produced by this module (`rn:` + 40 lowercase hex characters). */
export function isNoteId(value) {
  return typeof value === 'string' && NOTE_ID_FORMAT_RE.test(value);
}

/** Assert the note id shape and return it unchanged. */
export function assertNoteId(value) {
  if (!isNoteId(value)) fail('NOTE_ID_INVALID', 'noteId must be "rn:" followed by 40 lowercase hex characters');
  return value;
}
