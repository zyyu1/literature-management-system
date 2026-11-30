// S3-06 — resolve a conflict from any device (DESIGN §4, model §8).
//
// A conflict can be resolved on a device that did not produce either version, by keeping one head or
// by a whole-note merge. One resolve op is written, every device converges to a single head, and two
// concurrent resolves simply form a new conflict that is still resolvable. Refusals (no conflict, no
// note, an unreadable or delete head, an invalid merge) create no op.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeWorld, DEVICE_A, DEVICE_B, DEVICE_C, tupleFor, fieldsFor, servicesFor, syncAll,
  createConflict, assertCode, opCounts,
} from '../support/notes.mjs';
import { NOTE_SCHEMA } from '../src/note-body.mjs';
import { noteIdFor } from '../src/note-id.mjs';

const TUPLE = Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XRESOLVE01']);

function threeDevices(seed) {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B, DEVICE_C], seed });
  const services = servicesFor(world);
  return { world, services, a: services[0], b: services[1], c: services[2] };
}

test('S3-06 device C resolves by keep and every device ends with one head', async () => {
  const { world, services, a, b, c } = threeDevices(61);
  await createConflict(world, [a, b], TUPLE, { left: 'a-edit', right: 'b-edit' });
  for (const service of services) assert.equal(service.read(TUPLE).conflict, true);

  const conflictRead = c.read(TUPLE);
  const keep = conflictRead.versions.find((version) => version.deviceId === DEVICE_B);
  assert.ok(keep);
  const resolved = c.resolve(TUPLE, { keep: keep.versionId });
  assert.deepEqual(Object.keys(resolved), ['revision']);
  const resolveOp = world.devices[2].store.ownOps().at(-1);
  assert.equal(resolveOp.kind, 'resolve');
  assert.equal(resolveOp.choice, `keep:${keep.versionId}`);
  assert.deepEqual([...resolveOp.parents].sort(), conflictRead.versions.map((version) => version.versionId).sort());

  await syncAll(world);
  for (const service of services) {
    assert.deepEqual(service.read(TUPLE), {
      exists: true, fields: fieldsFor('b-edit'), revision: resolved.revision,
    });
    assert.deepEqual(service.conflicts(), []);
    assert.deepEqual(service.list(), [{ tuple: TUPLE, revision: resolved.revision }]);
  }
  // Exactly one op was written by the resolver and none by the other devices.
  assert.equal(world.devices[2].store.ownOps().length, 1);
  assert.equal(world.devices[1].store.ownOps().length, 1);
});

test('S3-06 device C resolves by fields (whole-note merge) and every device converges', async () => {
  const { world, services, a, b, c } = threeDevices(62);
  await createConflict(world, [a, b], TUPLE, { left: 'a-edit', right: 'b-edit' });
  const merged = fieldsFor('merged');
  const resolved = c.resolve(TUPLE, { fields: merged });
  const resolveOp = world.devices[2].store.ownOps().at(-1);
  assert.equal(resolveOp.kind, 'resolve');
  assert.equal(resolveOp.choice, 'merge');
  assert.equal(resolveOp.parents.length, 2);
  await syncAll(world);
  for (const service of services) {
    assert.deepEqual(service.read(TUPLE), { exists: true, fields: merged, revision: resolved.revision });
    assert.deepEqual(service.conflicts(), []);
  }
});

test('S3-06 two concurrent resolves create a new conflict that stays resolvable', async () => {
  const { world, services, a, b, c } = threeDevices(63);
  await createConflict(world, [a, b], TUPLE, { left: 'a-edit', right: 'b-edit' });
  const firstConflict = c.read(TUPLE);
  const keepTarget = firstConflict.versions.find((version) => version.deviceId === DEVICE_A);
  const keepResolve = a.resolve(TUPLE, { keep: keepTarget.versionId });
  const mergeResolve = b.resolve(TUPLE, { fields: fieldsFor('b-merged') });
  await syncAll(world);

  for (const service of services) {
    const read = service.read(TUPLE);
    assert.equal(read.conflict, true);
    assert.equal(read.versions.length, 2);
    assert.deepEqual(read.versions.map((version) => version.kind), ['resolve', 'resolve']);
    assert.deepEqual(
      [...new Set(read.versions.map((version) => version.versionId))].sort(),
      [keepResolve.revision, mergeResolve.revision].sort(),
    );
    assert.equal(read.revision, null);
    // The default is still the last head in the deterministic order.
    assert.deepEqual(read.fields, read.versions.at(-1).fields);
    assert.equal(service.conflicts().length, 1);
  }

  // The new conflict is resolvable again, on a third device, with one head as the result.
  const final = c.resolve(TUPLE, { fields: fieldsFor('final-merge') });
  await syncAll(world);
  for (const service of services) {
    assert.deepEqual(service.read(TUPLE), { exists: true, fields: fieldsFor('final-merge'), revision: final.revision });
    assert.deepEqual(service.conflicts(), []);
  }
});

test('S3-06 resolve refusals create no op and keep the conflict intact', async () => {
  const { world, services, a, b, c } = threeDevices(64);
  await createConflict(world, [a, b], TUPLE);
  const before = opCounts(world, 2);
  assertCode(() => c.resolve(TUPLE, {}), 'RESOLVE_CHOICE_INVALID');
  assertCode(() => c.resolve(TUPLE, { keep: 'a'.repeat(32), fields: fieldsFor('both') }), 'RESOLVE_CHOICE_INVALID');
  assertCode(() => c.resolve(TUPLE, { keep: 7 }), 'RESOLVE_CHOICE_INVALID');
  assertCode(() => c.resolve(TUPLE, { keep: 'a'.repeat(32) }), 'KEEP_TARGET_NOT_HEAD');
  assertCode(() => c.resolve(TUPLE, { fields: { ...fieldsFor('bad'), limitations: 'x\u0000' } }), 'NOTE_TEXT_NUL');
  assertCode(() => c.resolve(TUPLE, { fields: { ...fieldsFor('bad'), extra: 'x' } }), 'NOTE_UNKNOWN_FIELD');
  assertCode(() => c.resolve(tupleFor(6401), { fields: fieldsFor('absent') }), 'NO_SAVED_NOTE');
  assert.deepEqual(opCounts(world, 2), before);

  // A single-head note has nothing to resolve.
  const singleTuple = tupleFor(6402);
  const created = a.write(singleTuple, fieldsFor('single'), { create: true });
  await syncAll(world);
  assertCode(() => c.resolve(singleTuple, { fields: fieldsFor('nope') }), 'NO_CONFLICT');
  assert.equal(a.read(singleTuple).revision, created.revision);
  assert.equal(c.read(TUPLE).versions.length, 2);
});

test('S3-06 an unreadable head may not be kept', async () => {
  const { world, services, a, b, c } = threeDevices(65);
  const tuple = tupleFor(6501);
  const noteId = noteIdFor(tuple);
  const created = a.write(tuple, fieldsFor('base'), { create: true });
  await syncAll(world);
  world.devices[0].engine.editNote(noteId, {
    schema: NOTE_SCHEMA,
    paper: {
      ownerScope: tuple[0], libraryType: tuple[1], libraryId: tuple[2], itemKey: tuple[3],
    },
    fields: { ...fieldsFor('corrupt'), researchQuestion: 'LEAK\u0000' },
  });
  b.write(tuple, fieldsFor('b-edit'), { ifRevision: created.revision });
  await syncAll(world);

  const read = c.read(tuple);
  assert.equal(read.conflict, true);
  const unreadable = read.versions.find((version) => version.readable === false);
  assert.ok(unreadable, 'expected one unreadable head');
  const before = opCounts(world, 2);
  assertCode(() => c.resolve(tuple, { keep: unreadable.versionId }), 'KEEP_UNREADABLE_REFUSED');
  assert.deepEqual(opCounts(world, 2), before);
  // The readable head can still be kept.
  const readable = read.versions.find((version) => version.readable === true);
  const resolved = c.resolve(tuple, { keep: readable.versionId });
  await syncAll(world);
  assert.deepEqual(c.read(tuple), { exists: true, fields: readable.fields, revision: resolved.revision });
  assert.deepEqual(a.read(tuple), c.read(tuple));
});
