// S3-08 — crash and restart (DESIGN §4).
//
// A crash in the middle of a WP-SYNC-2 sync cycle, followed by a new NoteService over the recovered
// engine (same in-memory local store), exposes the same read()/list()/conflicts(): nothing is lost,
// nothing is duplicated, and the note state is the one the persisted ops describe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeWorld, DEVICE_A, DEVICE_B, tupleFor, fieldsFor, servicesFor, syncAll, restartService,
  sharedSnapshot, CrashSignal, opCounts,
} from '../support/notes.mjs';
import { noteIdFor } from '../src/note-id.mjs';

const CRASH_STEPS = Object.freeze([
  'before-cycle',
  'before-push',
  'before-segment-put',
  'after-segment-put',
  'after-getback-verify',
  'before-head-put',
  'after-head-put',
  'before-pull',
  'after-pull-ingest',
]);

/** Push and settle one device so new remote data is visible to a later reader. */
async function publish(world, index) {
  await world.devices[index].engine.syncNow({ reason: 'publish' });
  await world.devices[index].engine.settle();
  world.mock.tick(2);
}

/** Crash one device exactly at `step` in its next sync cycle. Returns true when the hook fired. */
async function crashDuringSync(world, index, step) {
  const device = world.devices[index];
  let armed = true;
  let fired = false;
  device.hooks[step] = () => {
    if (!armed) return;
    armed = false;
    fired = true;
    throw new CrashSignal(step);
  };
  try {
    await device.engine.syncNow({ reason: 'crash' });
  } catch (error) {
    if (!(error instanceof CrashSignal)) throw error;
  } finally {
    delete device.hooks[step];
  }
  await device.engine.settle();
  return fired;
}

test('S3-08 a restart before any remote progress shows the same read/list/conflicts', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 81 });
  const [a, b] = servicesFor(world);
  const tuples = [tupleFor(801), tupleFor(802)];
  a.write(tuples[0], fieldsFor('n1'), { create: true });
  a.write(tuples[1], fieldsFor('n2'), { create: true });
  await syncAll(world);
  const before = sharedSnapshot(b, tuples);
  const beforeOps = opCounts(world, 1);

  assert.equal(await crashDuringSync(world, 1, 'before-push'), true);
  const b2 = restartService(world, 1);
  assert.equal(sharedSnapshot(b2, tuples), before);
  assert.deepEqual(opCounts(world, 1), beforeOps);
  assert.deepEqual(b2.list(), b.list());

  // The recovered engine can still sync and see a later write.
  const updated = a.write(tuples[0], fieldsFor('n1-after-restart'), { ifRevision: b2.read(tuples[0]).revision });
  await syncAll(world);
  assert.deepEqual(b2.read(tuples[0]), {
    exists: true, fields: fieldsFor('n1-after-restart'), revision: updated.revision,
  });
});

test('S3-08 a crash after pull-ingest keeps exactly one copy of the ingested versions', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 82 });
  const [a, b] = servicesFor(world);
  const tuple1 = tupleFor(803);
  const tuple2 = tupleFor(804);
  const t1 = a.write(tuple1, fieldsFor('t1-v1'), { create: true });
  await syncAll(world);
  assert.equal(b.read(tuple1).revision, t1.revision);

  // A produces two new versions in one segment; B crashes after persisting and ingesting them.
  const t2 = a.write(tuple2, fieldsFor('t2-v1'), { create: true });
  const t1v2 = a.write(tuple1, fieldsFor('t1-v2'), { ifRevision: t1.revision });
  await publish(world, 0);
  assert.equal(await crashDuringSync(world, 1, 'after-pull-ingest'), true);

  const b2 = restartService(world, 1);
  assert.deepEqual(b2.read(tuple2), { exists: true, fields: fieldsFor('t2-v1'), revision: t2.revision });
  assert.deepEqual(b2.read(tuple1), { exists: true, fields: fieldsFor('t1-v2'), revision: t1v2.revision });
  // The recovered graph holds every op exactly once.
  for (const [tuple, expected] of [[tuple1, [t1.revision, t1v2.revision]], [tuple2, [t2.revision]]]) {
    const graph = world.devices[1].engine.replica.graph.note(noteIdFor(tuple));
    const versionIds = graph.versionIds();
    assert.deepEqual([...versionIds].sort(), [...expected].sort());
  }
  const applied = world.devices[1].engine.state().appliedOps;
  assert.equal(applied, 3);

  // Finishing the cycle converges: B's state is A's state.
  await syncAll(world);
  assert.equal(sharedSnapshot(b2, [tuple1, tuple2]), sharedSnapshot(a, [tuple1, tuple2]));
  assert.equal(world.devices[1].engine.state().appliedOps, 3);
  assert.equal(world.devices[1].store.unlistedSegments().length, 0);
});

test('S3-08 every WP-SYNC-2 crash step recovers the same note state', async () => {
  for (const [index, step] of CRASH_STEPS.entries()) {
    const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 830 + index });
    const [a, b] = servicesFor(world);
    const tuple1 = tupleFor(810 + index);
    const tuple2 = tupleFor(850 + index);
    const tuple3 = tupleFor(870 + index);
    const created = a.write(tuple1, fieldsFor('base'), { create: true });
    await syncAll(world);
    // B has an own op to push (an independent new note), and A has new remote data to pull (a second
    // new note plus an update of tuple1), so every crash step is reachable and no conflict is created.
    const bWrite = b.write(tuple3, fieldsFor('b-new'), { create: true });
    a.write(tuple2, fieldsFor('a-new'), { create: true });
    const aUpdate = a.write(tuple1, fieldsFor('a-update'), { ifRevision: created.revision });
    await publish(world, 0);
    const fired = await crashDuringSync(world, 1, step);
    assert.equal(fired, true, `crash step ${step} was never reached`);
    const b2 = restartService(world, 1);

    // After recovery the device is usable: the next sync pushes its queued op and pulls the rest.
    await syncAll(world, 3);
    assert.equal(
      sharedSnapshot(b2, [tuple1, tuple2, tuple3]),
      sharedSnapshot(a, [tuple1, tuple2, tuple3]),
      `state diverged after a crash at ${step}`,
    );
    assert.equal(world.devices[1].engine.state().appliedOps, world.devices[0].engine.state().appliedOps);
    assert.equal(world.devices[1].store.unlistedSegments().length, 0);
    assert.deepEqual(world.devices[1].engine.state().pending, []);
    const versions = world.devices[1].engine.replica.graph.note(noteIdFor(tuple1)).versionIds();
    assert.equal(new Set(versions).size, versions.length);
    assert.ok(versions.includes(created.revision));
    assert.ok(versions.includes(aUpdate.revision));
    const versions3 = world.devices[1].engine.replica.graph.note(noteIdFor(tuple3)).versionIds();
    assert.ok(versions3.includes(bWrite.revision));
    // Every device ended with a single head: no write is lost and no duplicate version appears.
    assert.equal(b2.read(tuple1).conflict, undefined);
    assert.deepEqual(b2.read(tuple1), { exists: true, fields: fieldsFor('a-update'), revision: aUpdate.revision });
  }
});
