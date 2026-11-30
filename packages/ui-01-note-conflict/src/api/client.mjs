import { FIELDS, REVISION } from '../model/conflict-model.mjs';

export const MAX_RESPONSE_BYTES = 307_200;
const NOTES = /^\/api\/v1\/papers\/(?:user|group)\/[A-Za-z0-9]{1,64}\/[A-Za-z0-9]{1,32}\/research-note$/;
const errors = Object.freeze({
  409: 'conflict', 412: 'precondition', 428: 'precondition-required', 401: 'sign-in',
  403: 'forbidden', 404: 'not-found', 422: 'invalid-fields', 413: 'request-too-large',
});
const fail = (kind, status = null) => ({ ok: false, kind, status });

async function readJson(response) {
  if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
    return fail('bad-response', response.status);
  }
  const lengthHeader = response.headers.get('content-length');
  const declared = lengthHeader !== null && /^\d+$/.test(lengthHeader) ? Number(lengthHeader) : null;
  if (declared !== null && declared > MAX_RESPONSE_BYTES) {
    await response.body?.cancel().catch(() => {});
    return fail('response-too-large', response.status);
  }
  if (!response.body) return fail('bad-response', response.status);
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {});
        return fail('response-too-large', response.status);
      }
      text += decoder.decode(value, { stream: true });
    }
    if (declared !== null && !response.headers.get('content-encoding') && size !== declared) {
      return fail('bad-response', response.status);
    }
    text += decoder.decode();
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return fail('bad-response', response.status);
  } finally { reader.releaseLock(); }
}

function conflictPayload(body) {
  if (body?.conflict !== true || !Array.isArray(body.versions) || typeof body.runId !== 'string') return null;
  return {
    conflict: true, runId: body.runId, defaultRevision: body.defaultRevision ?? null,
    versions: body.versions.map((item) => ({
      revision: item?.revision, kind: item?.kind, deviceLabel: item?.deviceLabel,
      thisDevice: item?.thisDevice === true, hlc: { wall: item?.hlc?.wall, counter: item?.hlc?.counter },
      readable: item?.readable === true, fieldDigests: item?.fieldDigests && Object.fromEntries(
        FIELDS.map((key) => [key, item.fieldDigests[key]])),
    })),
  };
}

function fieldsOf(record) {
  return record !== null && typeof record === 'object' && !Array.isArray(record) &&
    FIELDS.every((field) => typeof record[field] === 'string');
}

function validGet(target, path, value) {
  if (target === path) {
    return typeof value.runId === 'string' && (value.exists === false ||
      (value.exists === true && (value.conflict === true ? conflictPayload(value) !== null :
        REVISION.test(value.revision ?? '') && (fieldsOf(value.fields) || (value.readable === false && value.fields === null)))));
  }
  if (target === '/api/v1/sync/status') {
    return ['pending', 'syncing', 'idle-synced', 'offline', 'failed-retrying', 'auth-required'].includes(value.state);
  }
  return value.revision === target.slice(target.lastIndexOf('/') + 1) &&
    ['create', 'edit', 'resolve', 'delete'].includes(value.kind) &&
    (value.readable === true ? fieldsOf(value.fields) : value.readable === false && value.fields === null);
}

export function createNoteClient({ fetch, path, csrf } = {}) {
  if (typeof fetch !== 'function' || typeof path !== 'string' || !NOTES.test(path)) throw new TypeError('Invalid note client options');

  async function send(target, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' };
    if (method === 'POST') {
      if (typeof csrf !== 'string' || !csrf) return fail('csrf-missing');
      headers['X-CSRF-Token'] = csrf;
      headers['Content-Type'] = 'application/json';
    }
    try {
      const response = await fetch(target, {
        method, headers, mode: 'same-origin', credentials: 'same-origin', redirect: 'error',
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const parsed = await readJson(response);
      if (!parsed.ok) return parsed;
      const { value } = parsed;
      if (response.status !== 200 || !value || typeof value !== 'object' || Array.isArray(value)) {
        if (response.status === 412 && value?.error?.code === 'CONFLICT_CHANGED') {
          return { ...fail('conflict-changed', 412), view: conflictPayload(value) };
        }
        return fail(errors[response.status] ?? (response.status >= 500 ? 'server-error' : 'bad-response'), response.status);
      }
      if (Object.hasOwn(value, 'error') || (method === 'GET' && !validGet(target, path, value)) || (method === 'POST' &&
          (!REVISION.test(value.revision ?? '') || value.syncState !== 'saved-local'))) {
        return fail('bad-response', response.status);
      }
      return { ok: true, status: response.status, value };
    } catch {
      return fail('network-error');
    }
  }

  return Object.freeze({
    note() { return send(path); },
    version(revision) {
      return typeof revision === 'string' && REVISION.test(revision)
        ? send(path + '/versions/' + revision) : Promise.resolve(fail('bad-version'));
    },
    syncStatus() { return send('/api/v1/sync/status'); },
    resolve(body) { return send(path + '/resolve', { method: 'POST', body }); },
  });
}
