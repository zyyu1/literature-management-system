// S2-02 bootstrap: empty vault layout, idempotency, and 409 recovery during push/pull.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, DEVICE_A, DEVICE_B, suffixSource } from '../support/helpers.mjs';

function root(world) {
  return `/LMS/${world.vaultId}`;
}

function putCounts(mock) {
  const counts = new Map();
  for (const record of mock.requests()) {
    if (record.method !== 'PUT') continue;
    counts.set(record.path, (counts.get(record.path) ?? 0) + 1);
  }
  return counts;
}

test('S2-02 an empty vault gets exactly the §2 layout once', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const device = world.device(0);
  const result = await device.engine.bootstrap();
  assert.equal(result.alreadyBootstrapped, false);
  assert.equal(device.engine.bootstrapRuns, 1);

  const base = root(world);
  const expectedPaths = [
    '/LMS',
    base,
    `${base}/devices`,
    `${base}/devices/${DEVICE_A}`,
    `${base}/devices/${DEVICE_A}/ops`,
    `${base}/vault.json`,
    `${base}/devices/${DEVICE_A}/device.json`,
  ];
  for (const path of expectedPaths) assert.equal(world.mock.rawExists(path), true, `missing ${path}`);
  assert.deepEqual(world.mock.rawChildren(base).sort(), ['devices', 'vault.json']);

  const vault = JSON.parse(world.mock.rawBytes(`${base}/vault.json`).toString());
  assert.equal(vault.vaultId, world.vaultId);
  assert.equal(vault.formatVersion, 1);
  assert.equal(typeof vault.createdHlc.wall, 'number');
  assert.equal(typeof vault.createdHlc.counter, 'number');
  const deviceJson = JSON.parse(world.mock.rawBytes(`${base}/devices/${DEVICE_A}/device.json`).toString());
  assert.equal(deviceJson.deviceId, DEVICE_A);
  assert.equal(deviceJson.displayName, 'Synthetic device 1');
  assert.equal(typeof deviceJson.createdHlc.wall, 'number');

  const counts = putCounts(world.mock);
  assert.equal(counts.get(`${base}/vault.json`), 1);
  assert.equal(counts.get(`${base}/devices/${DEVICE_A}/device.json`), 1);
});

test('S2-02 bootstrap is idempotent: a second run writes nothing and keeps every byte', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const device = world.device(0);
  await device.engine.bootstrap();
  const base = root(world);
  const vaultBefore = world.mock.rawBytes(`${base}/vault.json`).toString();
  const deviceBefore = world.mock.rawBytes(`${base}/devices/${DEVICE_A}/device.json`).toString();
  const writeCountBefore = world.mock.requests().filter((record) => record.method === 'PUT').length;
  const pathCountBefore = world.mock.rawPaths().length;

  const second = await device.engine.bootstrap();
  assert.equal(second.alreadyBootstrapped, false);
  assert.equal(device.engine.bootstrapRuns, 2);
  assert.equal(world.mock.requests().filter((record) => record.method === 'PUT').length, writeCountBefore);
  assert.equal(world.mock.rawBytes(`${base}/vault.json`).toString(), vaultBefore);
  assert.equal(world.mock.rawBytes(`${base}/devices/${DEVICE_A}/device.json`).toString(), deviceBefore);
  assert.equal(world.mock.rawPaths().length, pathCountBefore);
  // Every MKCOL after the first run was answered with 405 (already exists).
  const lastRun = world.mock.requests().slice(-10);
  assert.ok(lastRun.filter((record) => record.method === 'MKCOL').every((record) => record.status === 405));
});

test('S2-02 a fresh engine on the same store bootstraps the existing layout without rewriting files', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  await world.device(0).engine.bootstrap();
  const base = root(world);
  const before = putCounts(world.mock);
  const engine = world.newEngine(0);
  await engine.bootstrap();
  assert.equal(engine.bootstrapRuns, 1);
  const after = putCounts(world.mock);
  assert.equal(after.get(`${base}/vault.json`), before.get(`${base}/vault.json`));
  assert.equal(after.get(`${base}/devices/${DEVICE_A}/device.json`), before.get(`${base}/devices/${DEVICE_A}/device.json`));
});

test('S2-02 a 409 from a missing parent during bootstrap recovers with one parent retry', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const base = root(world);
  world.mock.injectFault({ kind: 'status', status: 409, method: 'MKCOL', path: `${base}/devices` });
  const result = await world.device(0).engine.bootstrap();
  assert.equal(result.alreadyBootstrapped, false);
  assert.equal(world.mock.rawExists(`${base}/devices`), true);
  assert.equal(world.mock.rawExists(`${base}/devices/${DEVICE_A}/ops`), true);
  const attempts = world.mock.requests().filter((record) => record.method === 'MKCOL' && record.path === `${base}/devices`);
  assert.deepEqual(attempts.map((record) => record.status), [409, 201]);
});

test('S2-02 a 409 during push re-runs bootstrap once and then publishes the segment', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const device = world.device(0);
  await device.engine.bootstrap();
  device.engine.createNote({ noteId: 'note-push-409', body: { title: '409' } });
  const segmentName = `seg-1-${suffixSource(1, 0)()}.json`;
  const segmentPath = `/LMS/${world.vaultId}/devices/${DEVICE_A}/ops/${segmentName}`;
  world.mock.injectFault({ kind: 'status', status: 409, method: 'PUT', path: segmentPath });

  await device.engine.syncNow();
  assert.equal(device.engine.bootstrapRuns, 2, 'the 409 recovery re-ran bootstrap exactly once');
  assert.equal(world.mock.rawExists(segmentPath), true);
  const head = JSON.parse(world.mock.rawBytes(`/LMS/${world.vaultId}/devices/${DEVICE_A}/HEAD.json`).toString());
  assert.deepEqual(head.segments.map((entry) => entry.name), [segmentName]);
  assert.equal(device.engine.state().appliedOps, 1);
  assert.ok(world.mock.requests().some((record) => record.method === 'PUT' && record.status === 409));
});

test('S2-02 a 409 during pull re-runs bootstrap once and then ingests the segments', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-pull-409', body: { title: 'remote' } });
  await a.engine.syncNow();
  await b.engine.bootstrap();
  const base = root(world);
  world.mock.injectFault({ kind: 'status', status: 409, method: 'PROPFIND', path: `${base}/devices` });
  await b.engine.syncNow();
  assert.equal(b.engine.bootstrapRuns, 2);
  assert.equal(b.engine.state().appliedOps, 1);
  assert.equal(JSON.stringify(a.engine.state()), JSON.stringify(b.engine.state()));
});

test('S2-02 vault.json is only written when absent and device.json is written once', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const base = root(world);
  const customVault = Buffer.from('{"vaultId":"pre-existing","formatVersion":1,"createdHlc":{"wall":1,"counter":0}}');
  world.mock.seedFile(`${base}/vault.json`, customVault);
  world.mock.seedFile(`${base}/devices/${DEVICE_A}/device.json`, Buffer.from('{"deviceId":"pre-existing"}'));

  await world.device(0).engine.bootstrap();
  assert.equal(world.mock.rawBytes(`${base}/vault.json`).toString(), customVault.toString());
  assert.equal(world.mock.rawBytes(`${base}/devices/${DEVICE_A}/device.json`).toString(), '{"deviceId":"pre-existing"}');
  const counts = putCounts(world.mock);
  assert.equal(counts.get(`${base}/vault.json`), undefined);
  assert.equal(counts.get(`${base}/devices/${DEVICE_A}/device.json`), undefined);
});

test('S2-02 bootstrap and a full cycle never leave the vault scope', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const base = root(world);
  world.device(0).engine.createNote({ noteId: 'note-scope', body: { title: 'scope' } });
  await world.device(0).engine.syncNow();
  for (const record of world.mock.requests()) {
    assert.ok(
      record.path === '/LMS' || record.path === base || record.path.startsWith(`${base}/`),
      `request escaped the vault: ${record.method} ${record.path}`,
    );
  }
});
