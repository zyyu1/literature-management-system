import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNoteClient, MAX_RESPONSE_BYTES } from '../src/api/client.mjs';
import { FIELDS } from '../src/model/conflict-model.mjs';
import { NOTE_PATH } from '../demo/fake-api.mjs';

const secret = 'fixture-synthetic-csrf-token';
const REV = 'a'.repeat(32);
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', ...headers },
});
const client = (fetch, csrf = secret) => createNoteClient({ fetch, path: NOTE_PATH, csrf });

test('U1-06 POST has CSRF and same-origin credentials, with no automatic retry', async () => {
  const requests = [];
  const input = { operationId: 'op_synthetic_1', basedOn: [REV], keep: REV };
  const failed = await client(async (path, options) => {
    requests.push({ path, options });
    throw new Error(secret);
  }).resolve(input);
  assert.equal(failed.kind, 'network-error');
  assert.equal(requests.length, 1, 'U1_POST_NO_RETRY');
  assert.equal(requests[0].options.headers['X-CSRF-Token'], secret, 'U1_CSRF_HEADER');
  assert.equal(requests[0].options.credentials, 'same-origin');
  assert.equal(requests[0].options.mode, 'same-origin');
  assert.equal(requests[0].options.redirect, 'error');
  assert.equal(requests[0].path, NOTE_PATH + '/resolve');
  assert.deepEqual(JSON.parse(requests[0].options.body), input);
  assert.ok(!JSON.stringify(failed).includes(secret));
  for (const path of ['//invalid.test/a', '/api/v1/sync/status', NOTE_PATH + '?']) {
    assert.throws(() => createNoteClient({ fetch() {}, path }), /Invalid/);
  }
});

test('U1-06 typed errors, unknown results and secret-free failures', async () => {
  for (const [status, kind] of [
    [409, 'conflict'], [412, 'precondition'], [428, 'precondition-required'], [401, 'sign-in'], [403, 'forbidden'],
    [422, 'invalid-fields'], [413, 'request-too-large'], [503, 'server-error'], [202, 'bad-response'],
  ]) {
    const response = await client(async () => json({ error: { code: 'FAILED', cookie: secret } }, status)).resolve({});
    assert.equal(response.ok, false);
    assert.equal(response.kind, kind);
    assert.ok(!JSON.stringify(response).includes(secret));
  }
  assert.equal((await client(async () => json({ revision: REV, syncState: 'synced' })).resolve({})).ok, false);
  assert.equal((await client(async () => json({ revision: REV, syncState: 'saved-local' })).resolve({})).ok, true);
  const conflict = await client(async () => json({
    error: { code: 'CONFLICT_CHANGED' }, conflict: true, runId: 'run_test', versions: [{ cookie: secret }],
  }, 412)).resolve({});
  assert.equal(conflict.kind, 'conflict-changed');
  assert.ok(conflict.view);
  assert.ok(!JSON.stringify(conflict).includes(secret));
});

test('U1-06 response cap and truncated JSON fail closed', async () => {
  const value = JSON.stringify({ revision: REV, kind: 'edit', readable: true,
    fields: Object.fromEntries(FIELDS.map((field) => [field, 'synthetic'])) });
  const text = value + ' '.repeat(MAX_RESPONSE_BYTES - value.length);
  const response = (body, headers = {}) => new Response(body, {
    headers: { 'Content-Type': 'application/json', ...headers },
  });
  assert.equal((await client(async () => response(text)).version(REV)).ok, true);
  const oversized = await client(async () => response(text + ' ')).version(REV);
  assert.equal(oversized.kind, 'response-too-large', 'U1_RESPONSE_CAP');
  assert.equal((await client(async () => response('{}')).version(REV)).kind, 'bad-response');
  assert.equal((await client(async () => response('{"revision":')).version(REV)).kind, 'bad-response');
  assert.equal((await client(async () => response('{}', { 'Content-Length': '5' })).version(REV)).kind, 'bad-response');
  assert.equal((await client(async () => response('', { 'Content-Length': String(MAX_RESPONSE_BYTES + 1) })).version(REV)).kind, 'response-too-large');
});
