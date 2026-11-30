import { createHash } from 'node:crypto';
import { API_VERSION, Denial, OP_ID_RE } from '../../wp-01-synthetic-auth-api/src/policy.mjs';
import { ITEM_KEY_RE, LIBRARY_ID_RE, LIBRARY_TYPES, NOTE_KEYS, paperKey } from '../../wp-02-project-paper-read/src/catalog.mjs';
import { isId128 } from '../../wp-sync-1-oplog-core/src/ids.mjs';
import { noteIdFor } from '../../wp-sync-3-notes-bridge/src/note-id.mjs';
import { decodeBodyOrUnreadable, MAX_FIELD_BYTES, MAX_TOTAL_BYTES } from '../../wp-sync-3-notes-bridge/src/note-body.mjs';
import { buildResearchNoteMarkdown, contentDisposition, exportFilename } from '../../wp-04-research-notes-r1/src/export.mjs';
import { RUN_ID_RE } from '../../wp-04-research-notes-r1/src/model.mjs';
import { createOperationLedger } from './ledger.mjs';

export const METHODS = Object.freeze({
  health: ['GET'], note: ['GET', 'PUT'], export: ['GET'], resolve: ['POST'],
  version: ['GET'], syncStatus: ['GET'], syncNow: ['POST'],
});
const LIMIT_VERSIONS = 64;
const FORBIDDEN = ['__proto__', 'constructor', 'prototype'];
const etag = (revision) => ({ ETag: '"rev_' + revision + '"' });
const result = (status, body, options = {}) => ({ status, body, ...options });
const fail = (status, code, extra) => { throw new Denial(status, code, extra); };

export function matchRoute(segs) {
  if (segs[0] !== 'api' || segs[1] !== API_VERSION) return null;
  const [base, type, library, key, note, branch, revision] = segs.slice(2);
  if (base === 'health' && segs.length === 3) return { name: 'health' };
  if (base === 'sync' && segs.length === 4) {
    if (type === 'status') return { name: 'syncStatus' };
    if (type === 'now') return { name: 'syncNow' };
  }
  if (base !== 'papers' || note !== 'research-note') return null;
  const params = { type, library, key };
  if (segs.length === 7) return { name: 'note', params };
  if (segs.length === 8 && (branch === 'export' || branch === 'resolve')) return { name: branch, params };
  if (segs.length === 9 && branch === 'versions') return { name: 'version', params: { ...params, revision } };
  return null;
}

export function validParams(params) {
  return !params || (LIBRARY_TYPES.has(params.type) && LIBRARY_ID_RE.test(params.library) &&
    ITEM_KEY_RE.test(params.key) && !FORBIDDEN.includes(params.library) && !FORBIDDEN.includes(params.key) &&
    (params.revision === undefined || isId128(params.revision)));
}

function object(body, keys) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) fail(400, 'BAD_REQUEST');
  if (Object.keys(body).some((key) => !keys.includes(key))) fail(400, 'UNKNOWN_FIELD');
}

function validateWrite(body, runId) {
  if (typeof body.operationId !== 'string' || !OP_ID_RE.test(body.operationId)) fail(400, 'INVALID_OPERATION_ID');
  if (typeof body.modelRunId !== 'string' || !RUN_ID_RE.test(body.modelRunId)) fail(422, 'INVALID_MODEL_RUN_ID');
  if (body.modelRunId !== runId) fail(409, 'STALE_MODEL_RUN');
}

function validateFields(fields) {
  if (fields === null || typeof fields !== 'object' || Array.isArray(fields) ||
      Object.keys(fields).length !== NOTE_KEYS.length || NOTE_KEYS.some((key) => !Object.hasOwn(fields, key))) {
    fail(422, 'INVALID_FIELDS');
  }
  let size = 0;
  const validated = {};
  for (const key of NOTE_KEYS) {
    const value = fields[key];
    if (typeof value !== 'string') fail(422, 'INVALID_FIELD');
    if (!value.isWellFormed() || value.includes('\u0000')) fail(422, 'INVALID_TEXT');
    const bytes = Buffer.byteLength(value);
    if (bytes > MAX_FIELD_BYTES) fail(413, 'TEXT_TOO_LARGE');
    size += bytes;
    validated[key] = value;
  }
  if (size > MAX_TOTAL_BYTES) fail(413, 'TEXT_TOO_LARGE');
  return validated;
}

function condition(headers) {
  if (['if-modified-since', 'if-unmodified-since', 'if-range'].some((key) => headers[key] !== undefined)) {
    fail(400, 'UNEXPECTED_CONDITIONAL');
  }
  const match = headers['if-match'];
  const none = headers['if-none-match'];
  if (match !== undefined && none !== undefined) fail(400, 'UNEXPECTED_CONDITIONAL');
  if (none !== undefined) {
    if (none !== '*') fail(400, 'INVALID_PRECONDITION');
    return { create: true };
  }
  if (match === undefined) fail(428, 'PRECONDITION_REQUIRED');
  if (!/^"[\x21\x23-\x2b\x2d-\x7e\x80-\xff]{1,128}"$/.test(match)) fail(400, 'INVALID_PRECONDITION');
  return { match };
}

export function createRoutes({ engine, noteService, catalog, runId, labels, errorBody, offline }) {
  const ledger = createOperationLedger();
  const localDevice = engine.deviceId;
  const snapshot = (tuple) => engine.replica.graph.note(noteIdFor(tuple))?.snapshot() ?? null;
  const ackSeq = () => engine.store.ownHead()?.head?.lastSeq ?? 0;
  const unpushed = () => {
    const acknowledged = ackSeq();
    return engine.store.ownOps().filter((op) => op.seq > acknowledged);
  };

  function describe(version) {
    return {
      revision: version.versionId,
      kind: version.kind,
      deviceLabel: labels.get(version.deviceId) ?? 'Device ' + version.deviceId.slice(0, 8),
      thisDevice: version.deviceId === localDevice,
      hlc: { wall: version.hlc.wall, counter: version.hlc.counter },
      readable: version.readable,
    };
  }

  function summarize(tuple, note) {
    const versions = note.versions.map((version) => ({
      ...describe(version),
      fieldDigests: version.readable ? Object.fromEntries(NOTE_KEYS.map((key) =>
        [key, createHash('sha256').update(version.fields[key], 'utf8').digest('hex')])) : null,
    }));
    const fields = NOTE_KEYS.map((name) => {
      const digests = versions.map(({ revision, fieldDigests }) => ({ revision, sha256: fieldDigests?.[name] ?? null }));
      return { name, differs: new Set(digests.map(({ sha256 }) => sha256).filter(Boolean)).size > 1, digests };
    });
    const defaultRevision = snapshot(tuple)?.displayVersionId ?? null;
    const summary = { versions: versions.map(({ fieldDigests, ...metadata }) => metadata), fields };
    return { exists: true, conflict: true, revision: null, defaultRevision, versions, summary, runId };
  }

  function syncStatus() {
    const status = engine.status();
    const pending = unpushed().length;
    const conflicts = noteService.conflicts().length;
    let state = 'idle-synced';
    if (status.authRequired) state = 'auth-required';
    else if (status.state === 'SYNCING' || status.running) state = 'syncing';
    else if (offline()) state = 'offline';
    else if (status.lastError) state = 'failed-retrying';
    else if (pending) state = 'pending';

    // A published local op or an ingested remote op is already acknowledged.
    let lastSyncedHlc = null;
    const acknowledged = ackSeq();
    const remoteIds = engine.store.remoteDeviceIds();
    for (const note of engine.replica.graph.notes.values()) {
      for (const revision of note.snapshot().versionIds) {
        const version = note.versionView(revision);
        if (version.deviceId === localDevice ? (engine.store.ownOp(revision)?.seq ?? Infinity) > acknowledged
          : !remoteIds.includes(version.deviceId)) continue;
        const { wall, counter } = version.hlc;
        if (!lastSyncedHlc || wall > lastSyncedHlc.wall || (wall === lastSyncedHlc.wall && counter > lastSyncedHlc.counter)) {
          lastSyncedHlc = { wall, counter };
        }
      }
    }
    return result(200, { state, pendingOps: pending, conflicts, lastSyncedHlc });
  }

  function noteRead(tuple, view) {
    if (!view.exists) return result(200, { exists: false, runId });
    if (view.conflict) {
      if (view.versions.length > LIMIT_VERSIONS) fail(409, 'CONFLICT_TOO_MANY_VERSIONS', { count: view.versions.length });
      return result(200, summarize(tuple, view));
    }
    const syncState = unpushed().some((op) => op.noteId === noteIdFor(tuple)) ? 'saved-local' : 'synced';
    return result(200, {
      exists: true, fields: view.fields, revision: view.revision, syncState, runId,
      ...(view.fields === null ? { readable: false } : {}),
    }, { headers: etag(view.revision), noteBody: true });
  }

  function versionRead(tuple, revision) {
    const current = snapshot(tuple)?.heads.find((head) => head.versionId === revision);
    if (!current) fail(404, 'NOT_A_CURRENT_VERSION');
    const decoded = decodeBodyOrUnreadable(current.body);
    const version = { ...current, readable: current.kind !== 'delete' && decoded.readable };
    return result(200, {
      ...describe(version), fields: version.readable ? decoded.fields : null,
    }, { headers: etag(revision), noteBody: true });
  }

  function writeOperation({ tuple, principal, body, headers }) {
    object(body, ['operationId', 'modelRunId', 'scope', 'fields']);
    validateWrite(body, runId);
    if (typeof body.scope !== 'string') fail(422, 'INVALID_SCOPE');
    if (body.scope !== 'GLOBAL_PAPER') fail(400, 'SCOPE_MISMATCH');
    const fields = validateFields(body.fields);
    const pre = condition(headers);
    return ledger.run(principal.id, body.operationId, { kind: 'put', tuple, fields, pre }, () => {
      const current = noteService.read(tuple);
      if (current.conflict) return result(409, errorBody('NOTE_IN_CONFLICT'));
      if (pre.create && current.exists) return result(412, errorBody('NOTE_EXISTS'));
      if (!pre.create && (!current.exists || pre.match !== etag(current.revision).ETag)) {
        return result(412, errorBody('STALE_RESOURCE_REVISION', { currentRevision: current.revision ?? null }));
      }
      // NoteService schedules the existing engine.notifySave() exactly once for a successful write.
      const { revision } = noteService.write(tuple, fields, pre.create ? { create: true } : { ifRevision: current.revision });
      return result(pre.create ? 201 : 200, { revision, syncState: 'saved-local' });
    });
  }

  function resolveOperation({ tuple, principal, body }) {
    object(body, ['operationId', 'modelRunId', 'basedOn', 'keep', 'fields']);
    validateWrite(body, runId);
    const keep = Object.hasOwn(body, 'keep');
    const fields = Object.hasOwn(body, 'fields');
    if (keep === fields || (keep && !isId128(body.keep))) fail(422, 'INVALID_RESOLVE_CHOICE');
    if (!Array.isArray(body.basedOn) || !body.basedOn.every(isId128) ||
        new Set(body.basedOn).size !== body.basedOn.length) fail(422, 'INVALID_BASED_ON');
    const choice = keep ? { keep: body.keep } : { fields: validateFields(body.fields) };
    const basedOn = [...body.basedOn].sort();
    return ledger.run(principal.id, body.operationId, { kind: 'resolve', tuple, basedOn, choice }, () => {
      const current = noteService.read(tuple);
      if (!current.conflict) return result(409, errorBody('NO_CONFLICT'));
      const currentHeads = current.versions.map(({ versionId }) => versionId).sort();
      if (basedOn.length !== currentHeads.length || basedOn.some((id, index) => id !== currentHeads[index])) {
        const summary = current.versions.length <= LIMIT_VERSIONS
          ? summarize(tuple, current)
          : { revision: null, versions: current.versions.map(describe), runId };
        return result(412, errorBody('CONFLICT_CHANGED', summary));
      }
      if (keep) {
        const version = current.versions.find(({ versionId }) => versionId === choice.keep);
        if (!version) return result(409, errorBody('KEEP_TARGET_NOT_HEAD'));
        if (version.kind === 'delete') return result(409, errorBody('KEEP_DELETE_REFUSED'));
        if (!version.readable) return result(409, errorBody('KEEP_UNREADABLE_REFUSED'));
      }
      const { revision } = noteService.resolve(tuple, choice);
      return result(200, { revision, syncState: 'saved-local' });
    });
  }

  return function dispatch({ name, params, method, principal, body, headers }) {
    if (name === 'health') return result(200, {
      apiVersion: API_VERSION, mode: 'LOCAL_SYNTHETIC_ONLY', provider: 'FAKE_ONLY', storage: 'MEMORY_ONLY',
      noteStorage: 'MEMORY_ONLY', memoryOnly: true, durable: false, persistence: 'NONE',
      productionSuitable: false, r2MutationEnabled: false, runId, fixtureSchemaVersion: 'WP02-SYNTHETIC-v1.0.0', syncBacked: true,
    });
    if (name === 'syncStatus' || name === 'syncNow') {
      if (principal.role !== 'OWNER') fail(403, 'NOT_AVAILABLE');
      if (name === 'syncStatus') return syncStatus();
      if (body !== null) object(body, []);
      void engine.syncNow({ reason: 'manual' }).catch(() => {});
      return result(202, { accepted: true });
    }
    const tuple = [principal.ownerId, params.type, params.library, params.key];
    const paper = catalog.papers.get(paperKey(...tuple));
    if (!paper) fail(403, 'NOT_AVAILABLE');
    if (method !== 'GET' && principal.role !== 'OWNER') fail(403, 'WORKSPACE_READ_ONLY');
    if (name === 'resolve') return resolveOperation({ tuple, principal, body });
    if (name === 'note' && method === 'PUT') return writeOperation({ tuple, principal, body, headers });
    if (name === 'version') return versionRead(tuple, params.revision);

    const view = noteService.read(tuple);
    if (name === 'note') return noteRead(tuple, view);
    if (principal.role !== 'OWNER') fail(403, 'NOT_AVAILABLE');
    if (!view.exists) fail(409, 'NO_SAVED_NOTE');
    if (view.conflict) fail(409, 'NOTE_IN_CONFLICT');
    if (view.fields === null) fail(409, 'NOTE_UNREADABLE');
    return result(200, buildResearchNoteMarkdown({ ...paper, fields: view.fields }), {
      markdown: true, headers: { 'Content-Disposition': contentDisposition(exportFilename(paper.title, paper.itemKey)) },
    });
  };
}
