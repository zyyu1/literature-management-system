// WP-SYNC-3 note service over one WP-SYNC-2 SyncEngine (DESIGN §3, normative).
//
// The service is a thin, stateless projection of the engine's version graph onto the WP-04 note
// semantics: it never keeps its own note state, so a new NoteService over a recovered engine (WP-SYNC-2
// local store) shows exactly the same read()/list()/conflicts(). No ledger, quarantine or fault
// control is carried over from WP-04; those belong to the later HTTP layer.
//
// read(tuple) -> {exists:false}
//              | {exists:true, fields, revision}
//              | {exists:true, conflict:true, fields, revision:null, versions:[…]}
//   * a note whose only head is a delete is `{exists:false}`;
//   * a note whose single head body fails the codec is `{exists:true, fields:null, revision}`: the
//     note is not rendered, but it is not hidden either;
//   * in a conflict, `fields` are the WP-SYNC-1 default head's (an edit beats a delete); every head is
//     listed in the deterministic WP-SYNC-1 head order with its own fields (null for a delete and for
//     an undecodable body) and `readable:false` when its body fails the codec.
//
// write(tuple, fields, {create:true} | {ifRevision}) -> {revision}
//   * create needs no current note (absent or deleted), otherwise NOTE_EXISTS;
//   * update needs ifRevision equal to the single current head, otherwise STALE_REVISION with
//     currentRevision (null when there is no visible note);
//   * any write while the note is conflicted -> NOTE_IN_CONFLICT, no op;
//   * invalid fields -> their codec reason code, no op;
//   * success creates exactly one WP-SYNC-1 op and calls engine.notifySave() (Q5 on-save trigger).
//
// resolve(tuple, {keep:versionId} | {fields}) -> {revision}; delete(tuple, {ifRevision}) -> {revision};
// conflicts(); export(tuple); list(). A remote delete is a tombstone only: no remote file is deleted
// (LIM-P0S-4) and this package has no transport delete at all (the WP-SYNC-2 transport exposes no
// delete method).
import { NOTE_KEYS, paperKey } from '../../wp-02-project-paper-read/src/catalog.mjs';
import {
  noteIdFor, normaliseTuple, NoteIdError,
} from './note-id.mjs';
import {
  encodeBody, decodeBodyOrUnreadable, NoteBodyError, NOTE_SCHEMA,
} from './note-body.mjs';
import {
  loadFrozenCatalog, paperMetadataFor, renderSavedNote, ExportError,
} from './export.mjs';

export const WRITE_OPTION_KEYS = Object.freeze(['create', 'ifRevision']);
export const DELETE_OPTION_KEYS = Object.freeze(['ifRevision']);
export const RESOLVE_OPTION_KEYS = Object.freeze(['keep', 'fields']);
export const KEEP_DELETE_LIMIT = 'LIM-SYNC1-1';

export class NoteServiceError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'NoteServiceError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new NoteServiceError(code, message, details);
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// Preserve the dedicated code of a tuple/codec/export error as a NoteServiceError.
function rethrow(error) {
  if (error instanceof NoteServiceError) throw error;
  if (error instanceof NoteIdError || error instanceof NoteBodyError || error instanceof ExportError) {
    const prefix = `${error.code}: `;
    const message = error.message.startsWith(prefix) ? error.message.slice(prefix.length) : error.message;
    throw new NoteServiceError(error.code, message, error.details ?? {});
  }
  throw error;
}

function checkOptions(options, allowedKeys, label) {
  if (!isPlainObject(options)) fail('INVALID_OPTIONS', `${label} options must be a plain object`);
  for (const key of Object.keys(options)) {
    if (!allowedKeys.includes(key)) fail('INVALID_OPTIONS', `unknown ${label} option ${JSON.stringify(key)}`, { key });
  }
}

function parseWriteOptions(options) {
  checkOptions(options, WRITE_OPTION_KEYS, 'write');
  const hasCreate = Object.hasOwn(options, 'create');
  const hasRevision = Object.hasOwn(options, 'ifRevision');
  if (hasCreate && options.create !== true) fail('INVALID_OPTIONS', 'create must be exactly true');
  if (hasRevision && typeof options.ifRevision !== 'string') {
    fail('INVALID_OPTIONS', 'ifRevision must be a version id string');
  }
  if (hasCreate && hasRevision) fail('PRECONDITION_CONFLICT', 'create and ifRevision are mutually exclusive');
  if (!hasCreate && !hasRevision) fail('PRECONDITION_REQUIRED', 'write needs {create:true} or {ifRevision}');
  return hasCreate ? { create: true, ifRevision: null } : { create: false, ifRevision: options.ifRevision };
}

function parseDeleteOptions(options) {
  checkOptions(options, DELETE_OPTION_KEYS, 'delete');
  if (!Object.hasOwn(options, 'ifRevision')) fail('PRECONDITION_REQUIRED', 'delete needs {ifRevision}');
  if (typeof options.ifRevision !== 'string') fail('INVALID_OPTIONS', 'ifRevision must be a version id string');
  return { ifRevision: options.ifRevision };
}

function parseResolveOptions(options) {
  checkOptions(options, RESOLVE_OPTION_KEYS, 'resolve');
  const hasKeep = Object.hasOwn(options, 'keep');
  const hasFields = Object.hasOwn(options, 'fields');
  if (hasKeep === hasFields) fail('RESOLVE_CHOICE_INVALID', 'resolve needs exactly one of {keep} or {fields}');
  if (hasKeep) {
    if (typeof options.keep !== 'string') fail('RESOLVE_CHOICE_INVALID', 'keep must be a version id string');
    return { keep: options.keep, fields: null };
  }
  return { keep: null, fields: options.fields };
}

function headView(head) {
  const view = {
    versionId: head.versionId,
    kind: head.kind,
    fields: null,
    deviceId: head.deviceId,
    hlc: { wall: head.hlc.wall, counter: head.hlc.counter },
    readable: false,
  };
  if (head.kind === 'delete' || head.body === null) return view;
  const decoded = decodeBodyOrUnreadable(head.body);
  if (!decoded.readable) return view;
  view.fields = decoded.fields;
  view.readable = true;
  return view;
}

function decodedFieldsOrNull(body) {
  if (body === null) return null;
  const decoded = decodeBodyOrUnreadable(body);
  return decoded.readable ? decoded.fields : null;
}

export class NoteService {
  #engine;
  #catalog;
  #fallbackCatalog = null;

  /**
   * @param {object} options
   * @param {object} options.engine one WP-SYNC-2 SyncEngine
   * @param {object|null} [options.catalog] WP-02 catalog for export metadata (default: frozen fixture)
   */
  constructor({ engine, catalog = null } = {}) {
    if (engine === null || typeof engine !== 'object') {
      fail('NOTE_SERVICE_ENGINE_INVALID', 'a WP-SYNC-2 SyncEngine is required');
    }
    for (const method of ['createNote', 'editNote', 'deleteNote', 'resolveNote', 'notifySave']) {
      if (typeof engine[method] !== 'function') {
        fail('NOTE_SERVICE_ENGINE_INVALID', `the engine does not implement ${method}()`);
      }
    }
    const graph = engine.replica?.graph;
    if (graph === null || typeof graph !== 'object' || typeof graph.note !== 'function'
      || !(graph.notes instanceof Map)) {
      fail('NOTE_SERVICE_ENGINE_INVALID', 'the engine does not expose the WP-SYNC-1 version graph');
    }
    if (catalog !== null && (typeof catalog !== 'object' || !(catalog.papers instanceof Map))) {
      fail('NOTE_SERVICE_CATALOG_INVALID', 'catalog must be a WP-02 catalog');
    }
    this.#engine = engine;
    this.#catalog = catalog;
  }

  get deviceId() {
    return this.#engine.deviceId;
  }

  // -------------------------------------------------------------------------------------- internals

  #noteId(tuple) {
    try {
      return noteIdFor(tuple);
    } catch (error) {
      return rethrow(error);
    }
  }

  #encode(tuple, fields) {
    try {
      return encodeBody(tuple, fields);
    } catch (error) {
      return rethrow(error);
    }
  }

  #graphNote(noteId) {
    return this.#engine.replica.graph.note(noteId);
  }

  #snapshot(noteId) {
    const note = this.#graphNote(noteId);
    if (note === null || note.versionCount === 0) return null;
    return note.snapshot();
  }

  // The paper tuple is carried by the note body; scan this note's versions in the deterministic
  // WP-SYNC-1 order until one decodes. A note whose every version body is undecodable has no
  // recoverable tuple (the noteId is a one-way hash) and is reported with tuple:null.
  #tupleOf(note, snapshot) {
    for (const versionId of snapshot.versionIds) {
      const version = note.versionView(versionId);
      if (version === null || version.body === null) continue;
      const decoded = decodeBodyOrUnreadable(version.body);
      if (decoded.readable) {
        return [
          decoded.paper.ownerScope, decoded.paper.libraryType, decoded.paper.libraryId, decoded.paper.itemKey,
        ];
      }
    }
    return null;
  }

  #getCatalog() {
    if (this.#catalog !== null) return this.#catalog;
    if (this.#fallbackCatalog !== null) return this.#fallbackCatalog;
    try {
      this.#fallbackCatalog = loadFrozenCatalog();
    } catch (error) {
      return rethrow(error);
    }
    return this.#fallbackCatalog;
  }

  // ------------------------------------------------------------------------------------------- read

  read(tuple) {
    const noteId = this.#noteId(tuple);
    const snapshot = this.#snapshot(noteId);
    if (snapshot === null || snapshot.heads.length === 0) return { exists: false };
    if (snapshot.heads.length > 1) {
      // Conflict: WP-SYNC-1 keeps every head and picks the default (an edit beats a delete).
      const versions = snapshot.heads.map((head) => headView(head));
      return {
        exists: true,
        conflict: true,
        fields: decodedFieldsOrNull(snapshot.displayBody),
        revision: null,
        versions,
      };
    }
    const [head] = snapshot.heads;
    if (head.kind === 'delete') return { exists: false };
    return {
      exists: true,
      fields: decodedFieldsOrNull(head.body),
      revision: head.versionId,
    };
  }

  // ------------------------------------------------------------------------------------------ write

  write(tuple, fields, options) {
    const noteId = this.#noteId(tuple);
    const body = this.#encode(tuple, fields);
    const mode = parseWriteOptions(options);
    const snapshot = this.#snapshot(noteId);
    if (snapshot !== null && snapshot.heads.length > 1) {
      fail('NOTE_IN_CONFLICT', 'the note is in conflict; resolve it before writing', { noteId });
    }
    const singleHead = snapshot !== null && snapshot.heads.length === 1 ? snapshot.heads[0] : null;
    const visible = singleHead !== null && singleHead.kind !== 'delete';
    let op;
    if (mode.create) {
      if (visible) fail('NOTE_EXISTS', 'a note already exists for this paper tuple', { currentRevision: singleHead.versionId });
      // Absent: create. Deleted (a lone tombstone): edit the tombstone, so the note is resurrected in
      // one op. Both paths create exactly one WP-SYNC-1 op.
      op = singleHead === null
        ? this.#engine.createNote({ noteId, body })
        : this.#engine.editNote(noteId, body);
    } else {
      if (!visible) {
        fail('STALE_REVISION', 'there is no visible note to update', { currentRevision: null });
      }
      if (singleHead.versionId !== mode.ifRevision) {
        fail('STALE_REVISION', 'ifRevision does not match the single current head', {
          currentRevision: singleHead.versionId,
        });
      }
      op = this.#engine.editNote(noteId, body);
    }
    this.#engine.notifySave();
    return { revision: op.opId };
  }

  // ----------------------------------------------------------------------------------------- delete

  delete(tuple, options) {
    const noteId = this.#noteId(tuple);
    const { ifRevision } = parseDeleteOptions(options);
    const snapshot = this.#snapshot(noteId);
    if (snapshot === null || snapshot.heads.length === 0) {
      fail('NO_SAVED_NOTE', 'there is no saved note to delete', { noteId });
    }
    if (snapshot.heads.length > 1) {
      fail('NOTE_IN_CONFLICT', 'the note is in conflict; resolve it before deleting', { noteId });
    }
    const [head] = snapshot.heads;
    if (head.kind === 'delete') fail('NO_SAVED_NOTE', 'the note is already deleted', { noteId });
    if (head.versionId !== ifRevision) {
      fail('STALE_REVISION', 'ifRevision does not match the single current head', {
        currentRevision: head.versionId,
      });
    }
    // A delete op is a tombstone. Nothing is deleted remotely: the WP-SYNC-2 transport has no delete
    // method and this package never asks for one (LIM-P0S-4).
    const op = this.#engine.deleteNote(noteId);
    this.#engine.notifySave();
    return { revision: op.opId };
  }

  // ---------------------------------------------------------------------------------------- resolve

  resolve(tuple, options) {
    const noteId = this.#noteId(tuple);
    const { keep, fields } = parseResolveOptions(options);
    const snapshot = this.#snapshot(noteId);
    if (snapshot === null || snapshot.heads.length === 0) {
      fail('NO_SAVED_NOTE', 'there is no saved note to resolve', { noteId });
    }
    if (snapshot.heads.length < 2) {
      fail('NO_CONFLICT', 'the note has no conflict to resolve', { noteId });
    }
    let op;
    if (keep !== null) {
      const target = snapshot.heads.find((head) => head.versionId === keep);
      if (target === undefined) {
        fail('KEEP_TARGET_NOT_HEAD', 'keep must name one of the current heads', {
          heads: snapshot.heads.map((head) => head.versionId),
        });
      }
      if (target.kind === 'delete') {
        fail('KEEP_DELETE_REFUSED', 'a delete head may not be kept in this slice (LIM-SYNC1-1)', {
          limit: KEEP_DELETE_LIMIT,
          versionId: keep,
        });
      }
      if (decodedFieldsOrNull(target.body) === null) {
        fail('KEEP_UNREADABLE_REFUSED', 'an unreadable head may not be kept', { versionId: keep });
      }
      op = this.#engine.resolveNote(noteId, { choice: `keep:${keep}` });
    } else {
      // A whole-note merge is validated by the codec before the resolve op exists.
      const body = this.#encode(tuple, fields);
      op = this.#engine.resolveNote(noteId, { choice: 'merge', body });
    }
    this.#engine.notifySave();
    return { revision: op.opId };
  }

  // -------------------------------------------------------------------------------------- conflicts

  conflicts() {
    const rows = [];
    for (const [noteId, note] of this.#engine.replica.graph.notes) {
      const snapshot = note.snapshot();
      if (snapshot.heads.length < 2) continue;
      rows.push({
        noteId,
        entry: {
          tuple: this.#tupleOf(note, snapshot),
          exists: true,
          conflict: true,
          fields: decodedFieldsOrNull(snapshot.displayBody),
          revision: null,
          versions: snapshot.heads.map((head) => headView(head)),
        },
      });
    }
    return sortRows(rows).map((row) => row.entry);
  }

  // ------------------------------------------------------------------------------------------- list

  list() {
    const rows = [];
    for (const [noteId, note] of this.#engine.replica.graph.notes) {
      const snapshot = note.snapshot();
      if (snapshot.heads.length === 0) continue;
      const conflicted = snapshot.heads.length > 1;
      if (!conflicted && snapshot.heads[0].kind === 'delete') continue;
      rows.push({
        noteId,
        entry: {
          tuple: this.#tupleOf(note, snapshot),
          revision: conflicted ? null : snapshot.heads[0].versionId,
        },
      });
    }
    return sortRows(rows).map((row) => row.entry);
  }

  // ----------------------------------------------------------------------------------------- export

  /**
   * Saved-version Markdown export. Only a single readable head is exported; this method never calls a
   * mutating engine method, so it cannot change a revision, dispatch an op or trigger a save.
   */
  export(tuple) {
    const noteId = this.#noteId(tuple);
    const snapshot = this.#snapshot(noteId);
    if (snapshot === null || snapshot.heads.length === 0) {
      fail('NO_SAVED_NOTE', 'there is no saved note to export', { noteId });
    }
    if (snapshot.heads.length > 1) {
      fail('NOTE_IN_CONFLICT', 'the note is in conflict; export needs a single saved head', { noteId });
    }
    const [head] = snapshot.heads;
    if (head.kind === 'delete') fail('NO_SAVED_NOTE', 'the note is deleted', { noteId });
    const decoded = decodeBodyOrUnreadable(head.body);
    if (!decoded.readable) {
      fail('NOTE_UNREADABLE', 'the single saved head has no readable note body', {
        noteId, revision: head.versionId, cause: decoded.code,
      });
    }
    const metadata = paperMetadataFor(this.#getCatalog(), normaliseTuple(tuple));
    if (metadata === null) {
      fail('UNKNOWN_PAPER', 'the frozen WP-02 catalog has no paper metadata for this tuple', { noteId });
    }
    return renderSavedNote({ metadata, fields: decoded.fields });
  }
}

// Deterministic order for list()/conflicts(): by canonical tuple bytes, then by noteId. A note whose
// tuple cannot be recovered sorts last, by noteId, so every device renders the same order.
function sortRows(rows) {
  const decorated = rows.map((row) => ({
    row,
    tupleKey: row.entry.tuple === null ? null : paperKey(...row.entry.tuple),
  }));
  decorated.sort((left, right) => {
    if (left.tupleKey === null && right.tupleKey === null) return compareStrings(left.row.noteId, right.row.noteId);
    if (left.tupleKey === null) return 1;
    if (right.tupleKey === null) return -1;
    const byTuple = compareStrings(left.tupleKey, right.tupleKey);
    return byTuple !== 0 ? byTuple : compareStrings(left.row.noteId, right.row.noteId);
  });
  return decorated.map((item) => item.row);
}

function compareStrings(left, right) {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

export { NOTE_KEYS, NOTE_SCHEMA };
