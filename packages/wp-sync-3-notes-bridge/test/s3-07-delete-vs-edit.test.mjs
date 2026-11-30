// S3-07 — delete versus edit (DESIGN §4).
//
// A delete and an edit of the same revision are a conflict: both versions are kept, the delete is
// listed with fields:null, and the edit is the default. A delete head may not be kept (LIM-SYNC1-1).
// A remote delete is a tombstone only: no DELETE request is ever made and no remote file disappears.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeWorld, DEVICE_A, DEVICE_B, tupleFor, fieldsFor, servicesFor, syncAll,
  assertCode, opCounts, hasNoDeleteRequests,
} from '../support/notes.mjs';

async function deleteVersusEdit(seed, tuple) {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed });
  const [a, b] = servicesFor(world);
  const created = a.write(tuple, fieldsFor('base'), { create: true });
  await syncAll(world);
  a.delete(tuple, { ifRevision: created.revision });
  b.write(tuple, fieldsFor('b-edit'), { ifRevision: created.revision });
  await syncAll(world);
  return { world, a, b, created };
}

test('S3-07 an edit beats a concurrent delete by default and both versions are kept', async () => {
  const tuple = tupleFor(701);
  const { a, b } = await deleteVersusEdit(71, tuple);
  for (const service of [a, b]) {
    const read = service.read(tuple);
    assert.equal(read.exists, true);
    assert.equal(read.conflict, true);
    assert.equal(read.revision, null);
    assert.equal(read.versions.length, 2);
    const deleteVersion = read.versions.find((version) => version.kind === 'delete');
    const editVersion = read.versions.find((version) => version.kind === 'edit');
    assert.ok(deleteVersion && editVersion);
    assert.equal(deleteVersion.fields, null);
    assert.equal(deleteVersion.readable, false);
    assert.deepEqual(editVersion.fields, fieldsFor('b-edit'));
    assert.equal(editVersion.readable, true);
    // The default head is the edit, exactly as the WP-SYNC-1 default-head rule says.
    assert.deepEqual(read.fields, fieldsFor('b-edit'));
    assert.deepEqual(read.fields, editVersion.fields);
    assert.deepEqual(service.conflicts()[0].versions, read.versions);
  }
  assert.deepEqual(a.read(tuple), b.read(tuple));
});

test('S3-07 keeping the delete head is refused (LIM-SYNC1-1) and writes no op', async () => {
  const tuple = tupleFor(702);
  const { world, a, b } = await deleteVersusEdit(72, tuple);
  const read = a.read(tuple);
  const deleteVersion = read.versions.find((version) => version.kind === 'delete');
  const before = opCounts(world, 0);
  const error = assertCode(() => a.resolve(tuple, { keep: deleteVersion.versionId }), 'KEEP_DELETE_REFUSED');
  assert.equal(error.details.limit, 'LIM-SYNC1-1');
  assert.deepEqual(opCounts(world, 0), before);
  // The conflict is unchanged after the refusal.
  assert.equal(b.read(tuple).conflict, true);
});

test('S3-07 keeping the edit closes the conflict on every device', async () => {
  const tuple = tupleFor(703);
  const { world, a, b } = await deleteVersusEdit(73, tuple);
  const editVersion = a.read(tuple).versions.find((version) => version.kind === 'edit');
  const resolved = b.resolve(tuple, { keep: editVersion.versionId });
  const resolveOp = world.devices[1].store.ownOps().at(-1);
  assert.equal(resolveOp.kind, 'resolve');
  assert.equal(resolveOp.choice, `keep:${editVersion.versionId}`);
  await syncAll(world);
  for (const service of [a, b]) {
    assert.deepEqual(service.read(tuple), {
      exists: true, fields: fieldsFor('b-edit'), revision: resolved.revision,
    });
    assert.deepEqual(service.conflicts(), []);
    assert.deepEqual(service.list(), [{ tuple, revision: resolved.revision }]);
  }
});

test('S3-07 a remote delete is a tombstone only: no DELETE request, no remote file removed', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 74 });
  const [a, b] = servicesFor(world);
  const tuple = tupleFor(704);
  const created = a.write(tuple, fieldsFor('v1'), { create: true });
  await syncAll(world);
  const remoteBefore = world.mock.rawPaths();
  const deleted = a.delete(tuple, { ifRevision: created.revision });
  assert.deepEqual(a.read(tuple), { exists: false });
  await syncAll(world);
  assert.deepEqual(b.read(tuple), { exists: false });
  assert.deepEqual(a.list(), []);
  assert.deepEqual(b.list(), []);
  assert.deepEqual(a.conflicts(), []);
  // The delete op is a tombstone: body null, one parent, kept in the op log.
  const deleteOp = world.devices[0].store.ownOps().at(-1);
  assert.equal(deleteOp.kind, 'delete');
  assert.equal(deleteOp.body, null);
  assert.equal(deleteOp.parents[0], created.revision);
  // No remote DELETE request exists or was attempted, and no remote file disappeared.
  assert.equal(hasNoDeleteRequests(world), true);
  assert.equal(typeof world.devices[0].transport.delete, 'undefined');
  assert.equal(world.mock.requests().filter((record) => record.method === 'DELETE').length, 0);
  const remoteAfter = world.mock.rawPaths();
  for (const path of remoteBefore) assert.ok(remoteAfter.includes(path), `remote path disappeared: ${path}`);
  assert.equal(deleted.revision === created.revision, false);
});

test('S3-07 delete on a conflict is refused with NOTE_IN_CONFLICT', async () => {
  const tuple = tupleFor(705);
  const { world, a, b } = await deleteVersusEdit(75, tuple);
  const before = opCounts(world, 1);
  assertCode(() => b.delete(tuple, { ifRevision: 'a'.repeat(32) }), 'NOTE_IN_CONFLICT');
  assert.deepEqual(opCounts(world, 1), before);
  assert.equal(a.read(tuple).conflict, true);
});

test('S3-07 two concurrent deletes form a conflict that a merge can resolve', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 76 });
  const [a, b] = servicesFor(world);
  const tuple = tupleFor(706);
  const created = a.write(tuple, fieldsFor('base'), { create: true });
  await syncAll(world);
  a.delete(tuple, { ifRevision: created.revision });
  b.delete(tuple, { ifRevision: created.revision });
  await syncAll(world);
  for (const service of [a, b]) {
    const read = service.read(tuple);
    assert.equal(read.exists, true);
    assert.equal(read.conflict, true);
    assert.equal(read.revision, null);
    assert.equal(read.fields, null);
    assert.deepEqual(read.versions.map((version) => version.kind), ['delete', 'delete']);
    for (const version of read.versions) {
      assert.equal(version.fields, null);
      assert.equal(version.readable, false);
    }
    assert.deepEqual(service.list(), [{ tuple, revision: null }]);
    assert.equal(service.conflicts().length, 1);
    assertCode(() => service.delete(tuple, { ifRevision: 'a'.repeat(32) }), 'NOTE_IN_CONFLICT');
    assertCode(() => service.export(tuple), 'NOTE_IN_CONFLICT');
  }
  const keepAnyDelete = a.read(tuple).versions[0];
  assertCode(() => a.resolve(tuple, { keep: keepAnyDelete.versionId }), 'KEEP_DELETE_REFUSED');
  // Only a whole-note merge can revive a note whose every head is a tombstone.
  const resolved = a.resolve(tuple, { fields: fieldsFor('revived') });
  await syncAll(world);
  for (const service of [a, b]) {
    assert.deepEqual(service.read(tuple), { exists: true, fields: fieldsFor('revived'), revision: resolved.revision });
    assert.deepEqual(service.conflicts(), []);
  }
});
