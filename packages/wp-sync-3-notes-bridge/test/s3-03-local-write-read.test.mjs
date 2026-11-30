// S3-03 — local write/read semantics on one device (DESIGN §4).
//
// Create, update, NOTE_EXISTS, STALE_REVISION, delete, create-after-delete, exactly one WP-SYNC-1 op
// per successful write, engine.notifySave() on every success, and no op at all for a failed write.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeWorld, DEVICE_A, tupleFor, fieldsFor, serviceFor, assertCode,
} from '../support/notes.mjs';

const TUPLE = Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XLOCAL01']);

function spySave(engine) {
  const calls = [];
  const original = engine.notifySave.bind(engine);
  engine.notifySave = () => {
    calls.push(true);
    original();
  };
  return calls;
}

function operandCount(world) {
  const device = world.devices[0];
  return {
    own: device.store.ownOps().length,
    applied: device.engine.state().appliedOps,
  };
}

function newFixture(seed = 31) {
  const world = makeWorld({ deviceIds: [DEVICE_A], seed });
  const service = serviceFor(world, 0);
  const saves = spySave(world.devices[0].engine);
  return { world, service, saves };
}

test('S3-03 create then read returns the five fields and one opaque revision', () => {
  const { world, service, saves } = newFixture();
  assert.deepEqual(service.read(TUPLE), { exists: false });
  const created = service.write(TUPLE, fieldsFor('create'), { create: true });
  assert.deepEqual(Object.keys(created), ['revision']);
  assert.match(created.revision, /^[0-9a-f]{32}$/);
  const read = service.read(TUPLE);
  assert.deepEqual(read, { exists: true, fields: fieldsFor('create'), revision: created.revision });
  assert.deepEqual(operandCount(world), { own: 1, applied: 1 });
  assert.equal(saves.length, 1);
  assert.deepEqual(service.list(), [{ tuple: TUPLE, revision: created.revision }]);
  assert.deepEqual(service.conflicts(), []);
});

test('S3-03 a second create is refused with NOTE_EXISTS and creates no op', () => {
  const { world, service, saves } = newFixture(32);
  const created = service.write(TUPLE, fieldsFor('first'), { create: true });
  const before = operandCount(world);
  const error = assertCode(() => service.write(TUPLE, fieldsFor('second'), { create: true }), 'NOTE_EXISTS');
  assert.equal(error.details.currentRevision, created.revision);
  assert.deepEqual(operandCount(world), before);
  assert.equal(saves.length, 1);
  assert.deepEqual(service.read(TUPLE).fields, fieldsFor('first'));
});

test('S3-03 update with the current revision replaces all five fields in one op', () => {
  const { world, service, saves } = newFixture(33);
  const created = service.write(TUPLE, fieldsFor('v1'), { create: true });
  const updated = service.write(TUPLE, fieldsFor('v2'), { ifRevision: created.revision });
  assert.notEqual(updated.revision, created.revision);
  assert.deepEqual(service.read(TUPLE), { exists: true, fields: fieldsFor('v2'), revision: updated.revision });
  assert.deepEqual(operandCount(world), { own: 2, applied: 2 });
  assert.equal(saves.length, 2);
});

test('S3-03 a stale or missing precondition is refused with STALE_REVISION / PRECONDITION_*', () => {
  const { world, service, saves } = newFixture(34);
  const created = service.write(TUPLE, fieldsFor('v1'), { create: true });
  const before = operandCount(world);

  const stale = assertCode(
    () => service.write(TUPLE, fieldsFor('v2'), { ifRevision: 'f'.repeat(32) }),
    'STALE_REVISION',
  );
  assert.equal(stale.details.currentRevision, created.revision);

  // An update of an absent note: there is no visible revision.
  const absent = assertCode(
    () => service.write(tupleFor(3401), fieldsFor('v2'), { ifRevision: created.revision }),
    'STALE_REVISION',
  );
  assert.equal(absent.details.currentRevision, null);

  assertCode(() => service.write(TUPLE, fieldsFor('v2'), {}), 'PRECONDITION_REQUIRED');
  assertCode(() => service.write(TUPLE, fieldsFor('v2'), { create: true, ifRevision: created.revision }), 'PRECONDITION_CONFLICT');
  assertCode(() => service.write(TUPLE, fieldsFor('v2'), { create: false }), 'INVALID_OPTIONS');
  assertCode(() => service.write(TUPLE, fieldsFor('v2'), { ifRevision: 42 }), 'INVALID_OPTIONS');
  assertCode(() => service.write(TUPLE, fieldsFor('v2'), { ifRevision: created.revision, extra: true }), 'INVALID_OPTIONS');
  assert.deepEqual(operandCount(world), before);
  assert.equal(saves.length, 1);
  assert.deepEqual(service.read(TUPLE).fields, fieldsFor('v1'));
});

test('S3-03 invalid fields are refused with the codec code and create no op', () => {
  const { world, service, saves } = newFixture(35);
  const created = service.write(TUPLE, fieldsFor('v1'), { create: true });
  const before = operandCount(world);
  const cases = [
    [{ ...fieldsFor('bad'), researchQuestion: 'a\u0000b' }, 'NOTE_TEXT_NUL'],
    [{ ...fieldsFor('bad'), researchQuestion: '\ud800' }, 'NOTE_TEXT_LONE_SURROGATE'],
    [{ ...fieldsFor('bad'), researchQuestion: 'a'.repeat(16 * 1024 + 1) }, 'NOTE_FIELD_TOO_LARGE'],
    [{ ...fieldsFor('bad'), limitations: 7 }, 'NOTE_FIELD_NOT_STRING'],
    [(() => { const copy = fieldsFor('bad'); delete copy.limitations; return copy; })(), 'NOTE_MISSING_FIELD'],
    [{ ...fieldsFor('bad'), extra: 'x' }, 'NOTE_UNKNOWN_FIELD'],
    [null, 'NOTE_FIELDS_NOT_OBJECT'],
  ];
  for (const [fields, code] of cases) {
    assertCode(() => service.write(TUPLE, fields, { ifRevision: created.revision }), code);
    assertCode(() => service.write(TUPLE, fields, { create: true }), code);
  }
  // An invalid tuple is refused before any op too.
  assertCode(() => service.write(['owner_synth_001', 'workspace', 'fakeLib01', 'X'], fieldsFor('bad'), { create: true }), 'TUPLE_LIBRARY_TYPE_INVALID');
  assertCode(() => service.read(['owner_synth_001']), 'TUPLE_ARITY');
  assert.deepEqual(operandCount(world), before);
  assert.equal(saves.length, 1);
});

test('S3-03 delete is a tombstone, and create after delete resurrects the note in one op', () => {
  const { world, service, saves } = newFixture(36);
  const created = service.write(TUPLE, fieldsFor('v1'), { create: true });
  const deleted = service.delete(TUPLE, { ifRevision: created.revision });
  assert.deepEqual(Object.keys(deleted), ['revision']);
  assert.deepEqual(service.read(TUPLE), { exists: false });
  assert.deepEqual(service.list(), []);
  assert.equal(service.conflicts().length, 0);
  const deleteOp = world.devices[0].store.ownOps().at(-1);
  assert.equal(deleteOp.kind, 'delete');
  assert.equal(deleteOp.body, null);
  assert.equal(deleteOp.parents.length, 1);
  assert.equal(deleteOp.parents[0], created.revision);
  assert.deepEqual(operandCount(world), { own: 2, applied: 2 });
  assert.equal(saves.length, 2);

  // Delete again / delete a stale revision / delete an absent note.
  const before = operandCount(world);
  assertCode(() => service.delete(TUPLE, { ifRevision: created.revision }), 'NO_SAVED_NOTE');
  assertCode(() => service.delete(TUPLE, {}), 'PRECONDITION_REQUIRED');
  assertCode(() => service.delete(TUPLE, { ifRevision: 1 }), 'INVALID_OPTIONS');
  const absent = assertCode(() => service.delete(tupleFor(3601), { ifRevision: deleted.revision }), 'NO_SAVED_NOTE');
  assert.equal(absent.code, 'NO_SAVED_NOTE');
  assert.deepEqual(operandCount(world), before);

  const resurrected = service.write(TUPLE, fieldsFor('v2'), { create: true });
  assert.deepEqual(service.read(TUPLE), { exists: true, fields: fieldsFor('v2'), revision: resurrected.revision });
  assert.equal(world.devices[0].store.ownOps().length, 3);
  const resurrectOp = world.devices[0].store.ownOps().at(-1);
  assert.equal(resurrectOp.parents[0], deleted.revision);
  assert.equal(resurrectOp.kind, 'edit');
});

test('S3-03 every successful write creates exactly one op and calls notifySave once', () => {
  const { world, service, saves } = newFixture(37);
  let own = 0;
  let saveCount = 0;
  const step = (operation) => {
    const result = operation();
    own += 1;
    saveCount += 1;
    assert.equal(world.devices[0].store.ownOps().length, own, 'expected exactly one op');
    assert.equal(world.devices[0].engine.state().appliedOps, own);
    assert.equal(saves.length, saveCount, 'expected exactly one notifySave');
    return result;
  };
  const created = step(() => service.write(TUPLE, fieldsFor('v1'), { create: true }));
  const updated = step(() => service.write(TUPLE, fieldsFor('v2'), { ifRevision: created.revision }));
  const deleted = step(() => service.delete(TUPLE, { ifRevision: updated.revision }));
  const again = step(() => service.write(TUPLE, fieldsFor('v3'), { create: true }));
  assert.equal(service.read(TUPLE).revision, again.revision);
  assert.equal(deleted.revision === updated.revision, false);
});

test('S3-03 failed writes never create an op and never trigger a save', () => {
  const { world, service, saves } = newFixture(38);
  const created = service.write(TUPLE, fieldsFor('v1'), { create: true });
  const before = operandCount(world);
  const saveCount = saves.length;
  const failures = [
    () => service.write(TUPLE, fieldsFor('v2'), { create: true }),
    () => service.write(TUPLE, fieldsFor('v2'), { ifRevision: 'e'.repeat(32) }),
    () => service.write(TUPLE, { ...fieldsFor('v2'), limitations: 'x\u0000' }, { ifRevision: created.revision }),
    () => service.delete(TUPLE, { ifRevision: 'e'.repeat(32) }),
    () => service.delete(tupleFor(3801), { ifRevision: created.revision }),
    () => service.write(['bad'], fieldsFor('v2'), { create: true }),
    () => service.resolve(TUPLE, { fields: fieldsFor('v2') }),
    () => service.export(TUPLE),
  ];
  for (const failure of failures) {
    assert.throws(failure);
    assert.deepEqual(operandCount(world), before);
    assert.equal(saves.length, saveCount);
  }
});
