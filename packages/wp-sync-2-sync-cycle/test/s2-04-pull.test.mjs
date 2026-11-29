// S2-04 pull: ETag skip, ordered ingest, missing/corrupt segment waits, invalid HEADs, visibility
// delay, orphans and the ETag/seen update rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Replica } from '../../wp-sync-1-oplog-core/src/replica.mjs';
import { appendSegment, createHead } from '../../wp-sync-1-oplog-core/src/head.mjs';
import { seededBytes, wallClock } from '../../wp-sync-1-oplog-core/support/helpers.mjs';
import {
  makeWorld, DEVICE_A, DEVICE_B, DEVICE_D, hexId, stateJson,
} from '../support/helpers.mjs';

function remotePaths(vaultId, remoteId) {
  const base = `/LMS/${vaultId}/devices/${remoteId}`;
  return { base, head: `${base}/HEAD.json`, ops: `${base}/ops` };
}

/**
 * Build a synthetic remote device: a real WP-SYNC-1 replica packs its ops, then the segments and a
 * valid HEAD are seeded directly into the mock. `segments` selects which packed segments to publish.
 */
function craftRemote(mock, vaultId, remoteId, noteTitles, { publish = noteTitles.length } = {}) {
  const replica = new Replica({
    deviceId: remoteId,
    randomBytes: seededBytes(9001),
    now: wallClock(1_690_000_000_000),
  });
  const segments = [];
  let wall = 10;
  for (const title of noteTitles) {
    replica.createNote({ noteId: `note-${title}`, body: { title } });
    const segment = replica.buildSegment();
    segments.push(segment);
    wall += 1;
  }
  const { base, head, ops } = remotePaths(vaultId, remoteId);
  mock.seedCollection(ops);
  for (const segment of segments.slice(0, publish)) mock.seedFile(`${ops}/${segment.name}`, segment.bytes);

  let headValue = createHead(remoteId, { wall: 5, counter: 0 });
  for (const segment of segments) {
    wall += 1;
    headValue = appendSegment(headValue, segment.entry, { hlc: { wall, counter: 0 } });
  }
  mock.seedFile(head, Buffer.from(JSON.stringify(headValue), 'utf8'));
  mock.seedFile(
    `${base}/device.json`,
    Buffer.from(JSON.stringify({ deviceId: remoteId, displayName: 'crafted', createdHlc: { wall: 1, counter: 0 } })),
  );
  return { replica, segments, head, base, ops };
}

test('S2-04 an unchanged HEAD ETag skips the remote device on the next pull', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-etag', body: { title: 'etag' } });
  await a.engine.syncNow();
  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 1);
  const remoteHead = remotePaths(world.vaultId, DEVICE_A).head;
  assert.equal(b.store.remoteHeadEtag(DEVICE_A), world.mock.rawEtag(remoteHead));
  assert.equal(b.store.seen()[DEVICE_A], 1);

  const before = world.mock.requestCount();
  await b.engine.syncNow();
  const cycleRequests = world.mock.requests().slice(before);
  assert.equal(cycleRequests.filter((record) => record.method === 'GET' && record.path.includes('/ops/')).length, 0);
  assert.equal(b.engine.status().lastCycle.skippedDevices, 1);
  assert.equal(b.engine.state().appliedOps, 1);
});

test('S2-04 a missing listed segment stops the device without partial state and waits', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_B] });
  const b = world.device(0);
  const crafted = craftRemote(world.mock, world.vaultId, DEVICE_D, ['r1', 'r2'], { publish: 1 });
  // HEAD lists both segments but only the first one exists on the server.

  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 1);
  assert.equal(b.engine.state().notes.some((note) => note.noteId === 'note-r2'), false,
    'nothing from the waiting segment is applied');
  assert.equal(b.engine.status().lastCycle.incompleteDevices, 1);
  assert.deepEqual(b.store.fetchedSegmentNames(DEVICE_D), [crafted.segments[0].name]);
  assert.equal(b.store.remoteHeadEtag(DEVICE_D), null, 'the ETag cache moves only after full ingest');
  assert.equal(b.store.seen()[DEVICE_D] ?? 0, 0);

  // The missing segment appears later; the next pull catches up and only then caches the ETag.
  world.mock.seedFile(`${crafted.ops}/${crafted.segments[1].name}`, crafted.segments[1].bytes);
  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 2);
  assert.equal(stateJson(b.engine), stateJson(crafted.replica));
  assert.deepEqual(
    b.store.fetchedSegmentNames(DEVICE_D).sort(),
    crafted.segments.map((segment) => segment.name).sort(),
  );
  assert.equal(b.store.remoteHeadEtag(DEVICE_D), world.mock.rawEtag(crafted.head));
  assert.equal(b.store.seen()[DEVICE_D], 2);
});

test('S2-04 a hash-mismatching segment stops the device and is retried later', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_B] });
  const b = world.device(0);
  const crafted = craftRemote(world.mock, world.vaultId, DEVICE_D, ['h1', 'h2'], { publish: 1 });
  world.mock.seedFile(`${crafted.ops}/${crafted.segments[0].name}`, crafted.segments[0].bytes);
  // Second segment bytes do not match the HEAD hash.
  world.mock.seedFile(`${crafted.ops}/${crafted.segments[1].name}`, Buffer.from('{"tampered":true}'));
  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 1);
  assert.equal(b.engine.status().lastCycle.incompleteDevices, 1);
  assert.equal(b.store.remoteHeadEtag(DEVICE_D), null);
  assert.equal(b.store.fetchedSegmentNames(DEVICE_D).includes(crafted.segments[1].name), false);

  world.mock.seedOverwrite(`${crafted.ops}/${crafted.segments[1].name}`, crafted.segments[1].bytes);
  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 2);
  assert.equal(stateJson(b.engine), stateJson(crafted.replica));
  assert.equal(b.store.remoteHeadEtag(DEVICE_D), world.mock.rawEtag(crafted.head));
});

test('S2-04 an invalid HEAD skips that device for the cycle but other devices still pull', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-valid', body: { title: 'valid' } });
  await a.engine.syncNow();
  const crafted = craftRemote(world.mock, world.vaultId, DEVICE_D, ['bad-head']);
  const head = JSON.parse(world.mock.rawBytes(crafted.head).toString());
  world.mock.seedOverwrite(crafted.head, Buffer.from(JSON.stringify({ ...head, lastSeq: 99 }), 'utf8'));

  await b.engine.syncNow();
  assert.equal(b.engine.status().lastCycle.invalidHeads, 1);
  assert.equal(b.engine.state().appliedOps, 1, 'the valid device was still pulled');
  assert.equal(b.store.remoteHeadEtag(DEVICE_D), null);
  assert.equal(b.engine.state().notes.some((note) => note.noteId === 'note-bad-head'), false);
});

test('S2-04 an invalid HEAD JSON is skipped without throwing', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_B] });
  const b = world.device(0);
  const crafted = craftRemote(world.mock, world.vaultId, DEVICE_D, ['bad-json']);
  world.mock.seedOverwrite(crafted.head, Buffer.from('{not json', 'utf8'));
  await b.engine.syncNow();
  assert.equal(b.engine.status().lastCycle.invalidHeads, 1);
  assert.equal(b.engine.state().appliedOps, 0);
});

test('S2-04 eventual visibility hides a new remote device until the mock ticks forward', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], visibilityDelay: 3 });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-visible', body: { title: 'visible' } });
  await a.engine.syncNow();
  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 0, 'the delayed view hides the new device');

  world.mock.tick(3);
  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 1);
  assert.equal(stateJson(b.engine), stateJson(a.engine));
});

test('S2-04 files not listed in any HEAD (orphans, conflict copies) are ignored', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-orphan', body: { title: 'orphan' } });
  await a.engine.syncNow();
  const orphanPath = `${remotePaths(world.vaultId, DEVICE_A).ops}/seg-99-${'f'.repeat(32)}.json`;
  world.mock.seedFile(orphanPath, Buffer.from('{"not":"listed"}'));
  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 1);
  assert.equal(b.engine.status().lastCycle.incompleteDevices, 0);
  const segmentGets = world.mock.requests().filter(
    (record) => record.method === 'GET' && record.path === orphanPath,
  );
  assert.equal(segmentGets.length, 0, 'the pull never fetches an unlisted file');
  assert.equal(stateJson(b.engine), stateJson(a.engine));
});

test('S2-04 listed segments are fetched in HEAD seq order', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-order-1', body: { title: 'first' } });
  await a.engine.syncNow();
  a.engine.createNote({ noteId: 'note-order-2', body: { title: 'second' } });
  await a.engine.syncNow();
  const before = world.mock.requestCount();
  await b.engine.syncNow();
  const head = JSON.parse(world.mock.rawBytes(remotePaths(world.vaultId, DEVICE_A).head).toString());
  const requested = world.mock.requests().slice(before)
    .filter((record) => record.method === 'GET' && record.path.includes('/ops/'))
    .map((record) => record.path.split('/').at(-1));
  assert.deepEqual(requested, head.segments.map((entry) => entry.name));
  assert.deepEqual(head.segments.map((entry) => entry.firstSeq), [1, 2]);
  assert.equal(b.engine.state().appliedOps, 2);
});

test('S2-04 a second device HEAD with a mismatched deviceId is treated as invalid', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_B] });
  const b = world.device(0);
  const crafted = craftRemote(world.mock, world.vaultId, DEVICE_D, ['wrong-device']);
  const head = JSON.parse(world.mock.rawBytes(crafted.head).toString());
  world.mock.seedOverwrite(
    crafted.head,
    Buffer.from(JSON.stringify({ ...head, deviceId: hexId(12345) }), 'utf8'),
  );
  await b.engine.syncNow();
  assert.equal(b.engine.status().lastCycle.invalidHeads, 1);
  assert.equal(b.engine.state().appliedOps, 0);
});
