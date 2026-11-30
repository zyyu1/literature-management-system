// S3-05 — a concurrent-edit conflict (DESIGN §4).
//
// A and B edit the same revision without syncing in between. After the sync both devices report
// conflict:true with both versions in one deterministic order, the same default fields, no revision;
// any write is refused with NOTE_IN_CONFLICT and no op; export is refused; further syncs change
// nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeWorld, DEVICE_A, DEVICE_B, tupleFor, fieldsFor, servicesFor, syncAll, createConflict,
  assertCode, opCounts,
} from '../support/notes.mjs';

const TUPLE = Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XCONF01']);

test('S3-05 both devices show both versions in the same deterministic order and default', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 51 });
  const [a, b] = servicesFor(world);
  await createConflict(world, [a, b], TUPLE, { left: 'a-edit', right: 'b-edit' });

  const readA = a.read(TUPLE);
  const readB = b.read(TUPLE);
  assert.deepEqual(readA, readB);
  assert.equal(readA.exists, true);
  assert.equal(readA.conflict, true);
  assert.equal(readA.revision, null);
  assert.equal(readA.versions.length, 2);
  assert.deepEqual(readA.versions.map((version) => version.kind), ['edit', 'edit']);
  assert.deepEqual(
    [...new Set(readA.versions.map((version) => version.deviceId))].sort(),
    [DEVICE_A, DEVICE_B].sort(),
  );
  for (const version of readA.versions) assert.equal(version.readable, true);

  // Version order is exactly the WP-SYNC-1 (hlc, deviceId, seq) order, not arrival order.
  const expected = [...readA.versions].sort((left, right) => (
    left.hlc.wall - right.hlc.wall
    || left.hlc.counter - right.hlc.counter
    || (left.deviceId < right.deviceId ? -1 : left.deviceId > right.deviceId ? 1 : 0)
  ));
  assert.deepEqual(readA.versions.map((version) => version.versionId), expected.map((version) => version.versionId));

  // The default head follows the WP-SYNC-1 rule: the last non-delete head in that order.
  assert.deepEqual(readA.fields, readA.versions.at(-1).fields);
  assert.deepEqual([...new Set(readA.versions.map((version) => JSON.stringify(version.fields)))].length, 2);
  assert.deepEqual(a.list(), [{ tuple: TUPLE, revision: null }]);
  assert.deepEqual(b.list(), a.list());
});

test('S3-05 conflicts() is deterministic on both devices and matches read()', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 52 });
  const [a, b] = servicesFor(world);
  await createConflict(world, [a, b], TUPLE);
  const conflicts = a.conflicts();
  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0].tuple, TUPLE);
  assert.deepEqual(conflicts[0].versions, a.read(TUPLE).versions);
  assert.deepEqual(conflicts[0].fields, a.read(TUPLE).fields);
  assert.equal(conflicts[0].revision, null);
  assert.deepEqual(b.conflicts(), conflicts);
});

test('S3-05 a write while the note is conflicted is refused with NOTE_IN_CONFLICT and creates no op', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 53 });
  const [a, b] = servicesFor(world);
  await createConflict(world, [a, b], TUPLE);
  const beforeA = opCounts(world, 0);
  const beforeB = opCounts(world, 1);
  const saved = [];
  for (const [index, service] of [a, b].entries()) {
    const engine = world.devices[index].engine;
    const original = engine.notifySave.bind(engine);
    engine.notifySave = () => {
      saved.push(index);
      original();
    };
    assertCode(() => service.write(TUPLE, fieldsFor('conflict-write'), { create: true }), 'NOTE_IN_CONFLICT');
    assertCode(() => service.write(TUPLE, fieldsFor('conflict-write'), { ifRevision: 'a'.repeat(32) }), 'NOTE_IN_CONFLICT');
    assertCode(() => service.delete(TUPLE, { ifRevision: 'a'.repeat(32) }), 'NOTE_IN_CONFLICT');
    assertCode(() => service.resolve(TUPLE, { keep: 'a'.repeat(32) }), 'KEEP_TARGET_NOT_HEAD');
  }
  assert.deepEqual(saved, []);
  assert.deepEqual(opCounts(world, 0), beforeA);
  assert.deepEqual(opCounts(world, 1), beforeB);
  // The conflicting versions are unchanged after every refused write.
  assert.equal(a.read(TUPLE).versions.length, 2);
});

test('S3-05 export is refused while the note is conflicted', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 54 });
  const [a, b] = servicesFor(world);
  await createConflict(world, [a, b], TUPLE);
  const before = opCounts(world, 0);
  assertCode(() => a.export(TUPLE), 'NOTE_IN_CONFLICT');
  assertCode(() => b.export(TUPLE), 'NOTE_IN_CONFLICT');
  assert.deepEqual(opCounts(world, 0), before);
});

test('S3-05 another sync cycle does not duplicate or drop a conflicting version', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 55 });
  const [a, b] = servicesFor(world);
  await createConflict(world, [a, b], TUPLE);
  const first = b.read(TUPLE);
  const applied = world.devices[1].engine.state().appliedOps;
  await syncAll(world, 3);
  assert.deepEqual(b.read(TUPLE), first);
  assert.deepEqual(a.read(TUPLE), first);
  assert.equal(world.devices[1].engine.state().appliedOps, applied);
  assert.equal(world.devices[0].store.ownOps().length, 2);
  assert.equal(world.devices[1].store.ownOps().length, 1);
});
