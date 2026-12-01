import { randomBytes } from 'node:crypto';
import { NOTE_KEYS } from '../../wp-sync-3-notes-bridge/src/note-service.mjs';
import { noteIdFor } from '../../wp-sync-3-notes-bridge/src/note-id.mjs';
import { notePath, papers } from './papers.mjs';

export function createDevActions({ engine, noteService, ownerId, runId, setOffline, setRevoked }) {
  return async (action, bytes, forward) => {
    const respond = (status, error) => ({ status, body: error ? { error } : { accepted: true } });
    if (['offline', 'online', 'revoke', 'restore'].includes(action)) {
      if (bytes.length) return respond(400, 'UNEXPECTED_BODY');
      if (action === 'offline' || action === 'online') setOffline(action === 'offline');
      else await setRevoked(action === 'revoke');
      return respond(200);
    }

    let input;
    try {
      input = JSON.parse(bytes.toString('utf8'));
    } catch {
      return respond(400, 'INVALID_DEV_INPUT');
    }
    if (!papers.includes(input?.paper)) return respond(400, 'INVALID_PAPER');
    const tuple = [ownerId, ...input.paper.split('/')];
    const current = noteService.read(tuple);
    if (current.conflict) return respond(409, 'NOTE_IN_CONFLICT');
    if (action === 'write') {
      if (!NOTE_KEYS.includes(input.field) || !['A', 'B'].includes(input.edit)) return respond(400, 'INVALID_EDIT');
      if (current.exists && !current.fields) return respond(409, 'UNREADABLE_NOTE');
      const fields = current.fields ?? Object.fromEntries(NOTE_KEYS.map((key) => [key, '']));
      const old = fields[input.field];
      const next = old === 'Synthetic edit ' + input.edit ? old + ' again' : 'Synthetic edit ' + input.edit;
      const result = await forward('PUT', notePath(input.paper), Buffer.from(JSON.stringify({
        operationId: 'op_' + randomBytes(16).toString('hex'),
        modelRunId: runId,
        scope: 'GLOBAL_PAPER',
        fields: { ...fields, [input.field]: next },
      })), { 'content-type': 'application/json',
        ...(current.exists ? { 'if-match': '"rev_' + current.revision + '"' } : { 'if-none-match': '*' }) });
      return { status: result.status, body: JSON.parse(result.bytes.toString('utf8')) };
    }
    if (!current.exists) return respond(409, 'NOTE_REQUIRED');
    if (action === 'delete') {
      noteService.delete(tuple, { ifRevision: current.revision });
    } else {
      engine.editNote(noteIdFor(tuple), { title: 'Synthetic unreadable version', text: 'Alternate codec', tags: [] });
      engine.notifySave();
    }
    return respond(200);
  };
}
