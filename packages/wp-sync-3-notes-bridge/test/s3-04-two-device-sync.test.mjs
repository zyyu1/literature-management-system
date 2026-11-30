// S3-04 — two-device sync (DESIGN §4).
//
// Device A writes through the NoteService, the WP-SYNC-2 sync cycle runs, and device B reads the same
// five fields and the same revision. An update syncs the same way, and A sees a write made on B.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeWorld, DEVICE_A, DEVICE_B, tupleFor, fieldsFor, servicesFor, syncAll, assertCode,
} from '../support/notes.mjs';

function twoDevices(seed) {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed });
  const [a, b] = servicesFor(world);
  return { world, a, b };
}

test('S3-04 a note created on A syncs to B with identical fields and revision', async () => {
  const { world, a, b } = twoDevices(41);
  const tuple = tupleFor(401);
  const created = a.write(tuple, fieldsFor('a1'), { create: true });
  assert.deepEqual(b.read(tuple), { exists: false });
  await syncAll(world);
  const readB = b.read(tuple);
  assert.deepEqual(readB, { exists: true, fields: fieldsFor('a1'), revision: created.revision });
  assert.deepEqual(a.read(tuple), readB);
  assert.deepEqual(b.list(), [{ tuple, revision: created.revision }]);
  assert.equal(world.devices[0].store.ownOps().length, 1);
  assert.equal(world.devices[1].store.ownOps().length, 0);
  assert.equal(world.devices[1].engine.state().appliedOps, 1);
});

test('S3-04 an update on A syncs, and the previous revision is stale on B', async () => {
  const { world, a, b } = twoDevices(42);
  const tuple = tupleFor(402);
  const created = a.write(tuple, fieldsFor('v1'), { create: true });
  await syncAll(world);
  assert.equal(b.read(tuple).revision, created.revision);
  const updated = a.write(tuple, fieldsFor('v2'), { ifRevision: created.revision });
  await syncAll(world);
  assert.deepEqual(b.read(tuple), { exists: true, fields: fieldsFor('v2'), revision: updated.revision });
  const stale = assertCode(
    () => b.write(tuple, fieldsFor('v3'), { ifRevision: created.revision }),
    'STALE_REVISION',
  );
  assert.equal(stale.details.currentRevision, updated.revision);
  assert.equal(world.devices[0].store.ownOps().length, 2);
  assert.equal(world.devices[1].store.ownOps().length, 0);
});

test('S3-04 a write made on B syncs back to A with exactly one op on each side', async () => {
  const { world, a, b } = twoDevices(43);
  const tuple = tupleFor(403);
  const created = a.write(tuple, fieldsFor('a1'), { create: true });
  await syncAll(world);
  const written = b.write(tuple, fieldsFor('b1'), { ifRevision: created.revision });
  assert.match(written.revision, /^[0-9a-f]{32}$/);
  await syncAll(world);
  assert.deepEqual(a.read(tuple), { exists: true, fields: fieldsFor('b1'), revision: written.revision });
  assert.deepEqual(b.read(tuple), a.read(tuple));
  assert.equal(world.devices[0].store.ownOps().length, 1);
  assert.equal(world.devices[1].store.ownOps().length, 1);
  assert.equal(world.devices[0].engine.state().appliedOps, 2);
  assert.deepEqual(a.list(), [{ tuple, revision: written.revision }]);
});
