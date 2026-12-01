import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createConflictModel, FIELDS } from '../../ui-01-note-conflict/src/model/conflict-model.mjs';
import { createNoteClient } from '../../ui-01-note-conflict/src/api/client.mjs';
import { startSandbox } from '../src/sandbox.mjs';
import { notePath, papers } from '../src/papers.mjs';
import { call } from '../support/http-client.mjs';

const api = (device, path, method = 'GET', body) => call(device.gateway.origin, path, {
  method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { Origin: device.gateway.origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' },
});
const dev = (device, action, body) => api(device, '/dev/' + action, 'POST', body);
const status = async (device) => (await api(device, '/api/v1/sync/status')).json();
const note = async (device, paper) => (await api(device, notePath(paper))).json();
const write = (device, paper, edit) => dev(device, 'write', { paper, edit, field: FIELDS[0] });

function noteClient(device, paper) {
  return createNoteClient({
    path: notePath(paper), csrf: 'sandbox-gateway',
    fetch: (path, options) => fetch(device.gateway.origin + path, { ...options, headers: { ...options.headers,
      Origin: device.gateway.origin, 'Sec-Fetch-Site': 'same-origin' } }),
  });
}

async function until(check, label) {
  const deadline = Date.now() + 3500;
  while (Date.now() < deadline) {
    const found = await check();
    if (found) return found;
    await delay(20);
  }
  assert.fail(label);
}

test('U2-02 real timer, two fixture tuples, two-device conflict, stale resolve and convergence', { timeout: 15_000 }, async (t) => {
  const sandbox = await startSandbox({ syncIntervalMs: 120 });
  t.after(sandbox.close);
  const [a, b] = sandbox.devices;
  assert.equal(a.transportBaseUrl, sandbox.webdav.baseUrl);
  assert.equal(b.transportBaseUrl, sandbox.webdav.baseUrl);
  for (const paper of papers) assert.equal((await api(a, notePath(paper))).status, 200);
  const paper = papers[1];
  const creation = await write(a, paper, 'A');
  assert.equal(creation.status, 201);
  assert.equal(creation.json().syncState, 'saved-local');
  await until(async () => (await note(b, paper)).exists, 'real timer should publish and pull the created note');
  assert.equal((await note(a, paper)).syncState, 'synced');
  assert.equal((await note(b, paper)).fields[FIELDS[0]], 'Synthetic edit A');
  const timerCompleted = a.engine.logs().some((row) => row.event === 'cycle.start' && row.reason === 'timer');
  assert.ok(timerCompleted || a.engine.logs().some((row) => JSON.stringify(row).includes('"reason":"timer"')), 'real timer must trigger a sync');
  assert.equal((await write(a, papers[2], 'B')).status, 201);
  await until(async () => (await note(b, papers[2])).exists, 'second fixture tuple must synchronize');

  await Promise.all([dev(a, 'offline'), dev(b, 'offline')]);
  const writes = await Promise.all([write(a, paper, 'A'), write(b, paper, 'B')]);
  assert.deepEqual(writes.map((row) => row.status), [200, 200]);
  await Promise.all([dev(a, 'online'), dev(b, 'online')]);
  const viewA = await until(async () => { const view = await note(a, paper); return view.conflict && view; }, 'A conflict');
  const viewB = await until(async () => { const view = await note(b, paper); return view.conflict && view; }, 'B conflict');
  assert.deepEqual(viewA.summary.versions.map(({ revision }) => revision), viewB.summary.versions.map(({ revision }) => revision));
  const client = noteClient(b, paper);
  const model = createConflictModel(viewB);
  for (const revision of model.revisionToLoad()) {
    const generation = model.startVersion(revision);
    const result = await client.version(revision);
    assert.equal(result.ok, true);
    model.finishVersion(revision, generation, result);
  }
  model.keepWhole(viewB.versions[0].revision);
  const prepared = model.buildResolveRequest();
  const stale = await client.resolve({ ...prepared, basedOn: prepared.basedOn.slice(1) });
  assert.equal(stale.status, 412);
  assert.equal(stale.kind, 'conflict-changed');
  model.applyConflictChanged(stale.view);
  assert.equal(model.canResolve(), true);
  const resolved = await client.resolve(model.buildResolveRequest());
  assert.equal(resolved.ok, true);
  const finalA = await until(async () => {
    const view = await note(a, paper);
    return view.revision === resolved.value.revision && view;
  }, 'resolution must converge');
  assert.deepEqual(finalA.fields, (await note(b, paper)).fields);
  const peers = sandbox.webdav.connections();
  assert.ok(peers.length > 0);
  assert.ok(peers.every(({ local, remote }) => local === '127.0.0.1' && remote === '127.0.0.1'));
  assert.equal(sandbox.webdav.refusedDeletes(), 0);
});

test('U2-03 dev delete, unreadable, offline/online and revoke/restore', { timeout: 15_000 }, async (t) => {
  const sandbox = await startSandbox({ syncIntervalMs: 100 });
  t.after(sandbox.close);
  const [a, b] = sandbox.devices;
  const paper = papers[0];
  assert.equal((await dev(a, 'offline')).status, 200);
  assert.equal((await status(a)).state, 'offline');
  assert.equal((await write(a, paper, 'A')).status, 201);
  await delay(250);
  assert.equal((await note(b, paper)).exists, false);
  assert.equal((await dev(a, 'online')).status, 200);
  await until(async () => (await note(b, paper)).exists, 'online resumes sync');
  assert.equal((await dev(a, 'revoke')).status, 200);
  assert.equal((await status(a)).state, 'auth-required');
  assert.equal((await dev(a, 'restore')).status, 200);
  await until(async () => (await status(a)).state === 'idle-synced', 'restoring resumes sync');
  assert.equal((await dev(a, 'unreadable', { paper })).status, 200);
  assert.equal((await note(a, paper)).readable, false);
  await until(async () => (await note(b, paper)).readable === false, 'unreadable version reaches B');
  assert.equal((await dev(a, 'delete', { paper })).status, 200);
  await until(async () => (await note(b, paper)).exists === false, 'delete reaches B');
  assert.equal(sandbox.webdav.refusedDeletes(), 0);
});

test('U2-04 SIGINT closes the three-device listeners and stops timers', { timeout: 7000 }, async (t) => {
  const sandbox = await startSandbox({ devices: 3, syncIntervalMs: 75 });
  t.after(sandbox.close);
  const addresses = [sandbox.webdav.baseUrl, ...sandbox.devices.flatMap(({ gateway, server }) =>
    [gateway.origin, 'http://127.0.0.1:' + server.address().port])];
  assert.equal(new Set(addresses.map((url) => new URL(url).port)).size, 7);
  process.emit('SIGINT');
  await sandbox.close();
  assert.ok(sandbox.devices.every(({ server, engine }) => server.address() === null && engine.status().state === 'STOPPED'));
  for (const address of addresses) await assert.rejects(call(new URL(address).origin, '/'), { code: 'ECONNREFUSED' });
  const resources = process.getActiveResourcesInfo();
  assert.equal(resources.includes('TCPServerWrap'), false);
  assert.ok(sandbox.devices.every(({ engine }) => !engine.startTimer()));
});
