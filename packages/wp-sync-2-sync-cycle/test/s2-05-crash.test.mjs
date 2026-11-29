// S2-05 crash recovery: every DESIGN §3 crash point, replayed through a new engine on the same
// in-memory local store. No op is lost, no seq is reused and nothing is listed twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  makeWorld, DEVICE_A, DEVICE_B, CrashSignal, crashAt, rejection, stateJson,
} from '../support/helpers.mjs';

function headPath(world, deviceId) {
  return `/LMS/${world.vaultId}/devices/${deviceId}/HEAD.json`;
}

function opsPath(world, deviceId) {
  return `/LMS/${world.vaultId}/devices/${deviceId}/ops`;
}

function decodeHead(world, deviceId) {
  return JSON.parse(world.mock.rawBytes(headPath(world, deviceId)).toString());
}

function sha(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function assertHeadConsistent(world, deviceId, expectedSegments) {
  const head = decodeHead(world, deviceId);
  const names = head.segments.map((entry) => entry.name);
  assert.equal(new Set(names).size, names.length, 'HEAD must not list the same segment twice');
  assert.equal(head.segments.length, expectedSegments);
  for (const entry of head.segments) {
    const bytes = world.mock.rawBytes(`${opsPath(world, deviceId)}/${entry.name}`);
    assert.ok(bytes, `listed segment ${entry.name} must exist`);
    assert.equal(sha(bytes), entry.sha256, `listed sha for ${entry.name} must match the bytes`);
  }
  assert.equal(head.lastSeq, head.segments.at(-1)?.lastSeq ?? 0);
  return head;
}

function assertEveryOpPresent(engine) {
  const versionIds = new Set(engine.state().notes.flatMap((note) => note.versionIds));
  for (const op of engine.store.ownOps()) assert.ok(versionIds.has(op.opId), `op ${op.opId} is missing`);
  assert.deepEqual(engine.state().pending, []);
}

async function recoverPushAfterCrash(step, { tamperSegment = false } = {}) {
  const world = makeWorld({
    deviceIds: [DEVICE_A, DEVICE_B],
    hooksFor: (deviceId, index) => (index === 0 ? crashAt(step) : {}),
  });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-crash', body: { title: 'v1' } });
  a.engine.editNote('note-crash', { title: 'v2' });
  const error = await rejection(a.engine.syncNow());
  assert.ok(error instanceof CrashSignal, `expected a simulated crash at ${step}, got ${error}`);
  assert.equal(error.step, step);

  const expectedStates = {
    'after-segment-put': 'built',
    'after-getback-verify': 'uploaded',
    'before-head-put': 'verified',
    'after-head-put': 'verified',
  };
  assert.equal(a.store.segments()[0].state, expectedStates[step]);

  if (tamperSegment) {
    for (const name of world.mock.rawChildren(opsPath(world, DEVICE_A))) {
      world.mock.seedOverwrite(`${opsPath(world, DEVICE_A)}/${name}`, Buffer.from('{"tampered":true}'));
    }
  }

  const recovered = world.newEngine(0);
  await recovered.syncNow();
  assert.equal(recovered.state().appliedOps, 2);
  assert.equal(recovered.pendingOps().length, 0);
  assert.deepEqual(recovered.store.unlistedSegments(), []);
  assertEveryOpPresent(recovered);
  const head = assertHeadConsistent(world, DEVICE_A, 1);
  if (tamperSegment) {
    const listed = head.segments[0].name;
    assert.ok(recovered.logs().some((entry) => entry.event === 'push.verify-mismatch'
      || entry.event === 'push.segment-renamed'));
  }

  // A new local op after the restart continues the device sequence: no seq is reused.
  const third = recovered.createNote({ noteId: 'note-crash-three', body: { title: 'v3' } });
  assert.equal(third.seq, 3);
  await recovered.syncNow();
  assert.equal(recovered.state().appliedOps, 3);
  assert.equal(recovered.store.unlistedSegments().length, 0);
  assertHeadConsistent(world, DEVICE_A, 2);

  // Both devices converge; every op is present everywhere.
  await b.engine.syncNow();
  await b.engine.syncNow();
  assert.equal(stateJson(recovered), stateJson(b.engine));
  assert.equal(b.engine.state().appliedOps, 3);
  return { world, a: recovered, b };
}

test('S2-05 crash after the segment PUT: the new engine re-checks the name and republishes', async () => {
  const { world, a } = await recoverPushAfterCrash('after-segment-put');
  const ops = world.mock.rawChildren(opsPath(world, DEVICE_A));
  assert.ok(ops.length >= 2, 'the orphan under the first name and the final segment both exist');
  assert.equal(world.mock.deleteAttempts, 0);
  assert.ok(a.logs().some((entry) => entry.event === 'push.name-collision'));
});

test('S2-05 crash after the GET-back verify: the new engine re-verifies before listing', async () => {
  const { world, a } = await recoverPushAfterCrash('after-getback-verify');
  assertHeadConsistent(world, DEVICE_A, 2);
  assert.equal(a.store.segments().filter((segment) => segment.state === 'listed').length, 2);
  assert.equal(a.state().appliedOps, 3);
});

test('S2-05 crash before the HEAD PUT: a server-side tamper is caught by the recovery re-check', async () => {
  const { world, a } = await recoverPushAfterCrash('before-head-put', { tamperSegment: true });
  const head = assertHeadConsistent(world, DEVICE_A, 2);
  for (const entry of head.segments) {
    const bytes = world.mock.rawBytes(`${opsPath(world, DEVICE_A)}/${entry.name}`);
    assert.equal(sha(bytes), entry.sha256);
    assert.equal(bytes.toString().includes('tampered'), false);
  }
  assert.equal(head.segments[0].sha256, a.store.segments()[0].sha256);
});

test('S2-05 crash after the HEAD PUT but before the local listed mark: no duplicate listing', async () => {
  const world = makeWorld({
    deviceIds: [DEVICE_A, DEVICE_B],
    hooksFor: (deviceId, index) => (index === 0 ? crashAt('after-head-put') : {}),
  });
  const a = world.device(0);
  a.engine.createNote({ noteId: 'note-head-crash', body: { title: 'head' } });
  const error = await rejection(a.engine.syncNow());
  assert.ok(error instanceof CrashSignal);
  const headPutsBefore = world.mock.requests().filter(
    (record) => record.method === 'PUT' && record.path === headPath(world, DEVICE_A),
  ).length;
  const segmentPutsBefore = world.mock.requests().filter(
    (record) => record.method === 'PUT' && record.path.includes('/ops/'),
  ).length;
  assert.equal(headPutsBefore, 1);

  const recovered = world.newEngine(0);
  await recovered.syncNow();
  assert.equal(world.mock.requests().filter(
    (record) => record.method === 'PUT' && record.path === headPath(world, DEVICE_A),
  ).length, headPutsBefore, 'the already-written HEAD is not written again');
  assert.equal(world.mock.requests().filter(
    (record) => record.method === 'PUT' && record.path.includes('/ops/'),
  ).length, segmentPutsBefore, 'the already-uploaded segment is not uploaded again');
  assertHeadConsistent(world, DEVICE_A, 1);
  assert.equal(recovered.state().appliedOps, 1);
  assert.deepEqual(recovered.store.unlistedSegments(), []);
  assert.ok(recovered.logs().some((entry) => entry.event === 'push.segment-listed' && entry.alreadyListed === true));
});

test('S2-05 repeated crashes during the same push never lose or duplicate a listing', async () => {
  const hooks = {};
  const world = makeWorld({
    deviceIds: [DEVICE_A, DEVICE_B],
    hooksFor: (deviceId, index) => (index === 0 ? hooks : {}),
  });
  const a = world.device(0);
  a.engine.createNote({ noteId: 'note-repeat', body: { title: 'v1' } });
  a.engine.editNote('note-repeat', { title: 'v2' });

  const arm = (step) => {
    let armed = true;
    hooks[step] = () => {
      if (!armed) return;
      armed = false;
      throw new CrashSignal(step);
    };
  };

  arm('after-segment-put');
  assert.ok((await rejection(a.engine.syncNow())) instanceof CrashSignal);
  const second = world.newEngine(0, { hooks });
  arm('after-getback-verify');
  assert.ok((await rejection(second.syncNow())) instanceof CrashSignal);
  const third = world.newEngine(0, { hooks });
  arm('before-head-put');
  assert.ok((await rejection(third.syncNow())) instanceof CrashSignal);
  const fourth = world.newEngine(0, { hooks });
  await fourth.syncNow();

  assert.equal(fourth.state().appliedOps, 2);
  assert.deepEqual(fourth.store.unlistedSegments(), []);
  assertHeadConsistent(world, DEVICE_A, 1);
  assertEveryOpPresent(fourth);
});

test('S2-05 a crash in the middle of a pull replays the persisted segment and catches up', async () => {
  const world = makeWorld({
    deviceIds: [DEVICE_A, DEVICE_B],
    hooksFor: (deviceId, index) => (index === 1 ? crashAt('after-pull-ingest') : {}),
  });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-pull-1', body: { title: 'first' } });
  await a.engine.syncNow();
  a.engine.createNote({ noteId: 'note-pull-2', body: { title: 'second' } });
  await a.engine.syncNow();
  assert.equal(a.engine.state().appliedOps, 2);

  const error = await rejection(b.engine.syncNow());
  assert.ok(error instanceof CrashSignal);
  assert.equal(b.engine.state().appliedOps, 1, 'only the segment ingested before the crash is applied');
  assert.equal(b.store.remoteSegments(DEVICE_A).length, 1);

  const recovered = world.newEngine(1);
  assert.equal(recovered.state().appliedOps, 1, 'the new engine replays the persisted remote segment');
  await recovered.syncNow();
  assert.equal(recovered.state().appliedOps, 2);
  assert.deepEqual(recovered.state().pending, []);
  assert.equal(recovered.store.fetchedSegmentNames(DEVICE_A).length, 2);
  assert.equal(stateJson(recovered), stateJson(a.engine));

  // A second cycle is a no-op thanks to the HEAD ETag cache.
  await recovered.syncNow();
  assert.equal(recovered.status().lastCycle.pulledSegments, 0);
});

test('S2-05 a crash after pull ingest with a later tampered segment converges after recovery', async () => {
  const world = makeWorld({
    deviceIds: [DEVICE_A, DEVICE_B],
    hooksFor: (deviceId, index) => (index === 1 ? crashAt('after-pull-ingest') : {}),
  });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-t1', body: { title: 'one' } });
  await a.engine.syncNow();
  a.engine.createNote({ noteId: 'note-t2', body: { title: 'two' } });
  await a.engine.syncNow();
  assert.ok((await rejection(b.engine.syncNow())) instanceof CrashSignal);

  // Tamper with the not-yet-fetched second segment before the restart.
  const head = decodeHead(world, DEVICE_A);
  const secondName = head.segments[1].name;
  world.mock.seedOverwrite(`${opsPath(world, DEVICE_A)}/${secondName}`, Buffer.from('{"tampered":true}'));
  const recovered = world.newEngine(1);
  await recovered.syncNow();
  assert.equal(recovered.state().appliedOps, 1, 'the tampered segment is not applied');
  assert.equal(recovered.status().lastCycle.incompleteDevices, 1);

  world.mock.seedOverwrite(`${opsPath(world, DEVICE_A)}/${secondName}`, a.store.segments()
    .find((segment) => segment.name === secondName).bytes);
  await recovered.syncNow();
  assert.equal(recovered.state().appliedOps, 2);
  assert.equal(stateJson(recovered), stateJson(a.engine));
});
