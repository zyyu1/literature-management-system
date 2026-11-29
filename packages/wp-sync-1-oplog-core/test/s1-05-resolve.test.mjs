// S1-05 resolve semantics: keep:A, keep:B and merge from every replica, byte-identical keep bodies,
// concurrent resolves forming a new conflict, and incomplete resolves not closing the conflict.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalBytes, canonicalJson, stableClone } from '../src/canonical.mjs';
import { Replica } from '../src/replica.mjs';
import { NoteGraph, GraphError } from '../src/graph.mjs';
import {
  DEVICE_A, DEVICE_B, DEVICE_C, NOTE, hexId, makeOp, seededBytes, wallClock, deliver, noteState,
  stateJson, throwsCode,
} from '../support/helpers.mjs';

const ID = (n) => hexId(n);
const HLC = (wall, counter = 0) => ({ wall, counter });
let scenario = 0;

function freshReplicas() {
  scenario += 1;
  const base = 1_700_000_000_000 + scenario * 10_000;
  return [
    new Replica({ deviceId: DEVICE_A, randomBytes: seededBytes(scenario * 3 + 1), now: wallClock(base) }),
    new Replica({ deviceId: DEVICE_B, randomBytes: seededBytes(scenario * 3 + 2), now: wallClock(base) }),
    new Replica({ deviceId: DEVICE_C, randomBytes: seededBytes(scenario * 3 + 3), now: wallClock(base) }),
  ];
}

/** Build a two-way conflict on all three replicas. */
function setupConflict(replicas, noteId = `note-conflict-${scenario}`) {
  const [first, second, third] = replicas;
  const createOp = first.createNote({ noteId, body: { title: 'base', text: 'seed' } });
  const createSegment = first.buildSegment();
  deliver(second, createSegment);
  deliver(third, createSegment);
  const editA = second.editNote(noteId, { title: 'version A', text: 'A' });
  const editB = third.editNote(noteId, { title: 'version B', text: 'B' });
  const segmentA = second.buildSegment();
  const segmentB = third.buildSegment();
  deliver(first, segmentA);
  deliver(third, segmentA);
  deliver(first, segmentB);
  deliver(second, segmentB);
  for (const replica of replicas) {
    const state = noteState(replica, noteId);
    assert.equal(state.conflict, true);
    assert.deepEqual([...state.headIds].sort(), [editA.opId, editB.opId].sort());
  }
  return { noteId, createOp, editA, editB };
}

function assertClosed(replica, noteId, resolveOp, expectedBody, expectedChoice) {
  const state = noteState(replica, noteId);
  assert.equal(state.conflict, false, `conflict should be closed on ${replica.deviceId}`);
  assert.equal(state.deleted, false);
  assert.deepEqual(state.headIds, [resolveOp.opId]);
  assert.equal(state.heads[0].choice, expectedChoice);
  assert.equal(canonicalJson(state.displayBody), canonicalJson(expectedBody));
}

test('S1-05 keep:A, keep:B and merge each close the conflict on every replica', () => {
  const styles = ['keep:A', 'keep:B', 'merge'];
  for (const style of styles) {
    for (let resolverIndex = 0; resolverIndex < 3; resolverIndex += 1) {
      const replicas = freshReplicas();
      const { noteId, editA, editB } = setupConflict(replicas);
      const resolver = replicas[resolverIndex];
      const choice = style === 'merge' ? 'merge' : (style === 'keep:A' ? `keep:${editA.opId}` : `keep:${editB.opId}`);
      const resolutionBody = style === 'merge'
        ? { title: 'merged', text: 'A+B' }
        : undefined;
      const resolveOp = resolver.resolveNote(noteId, { choice, body: resolutionBody });
      const segment = resolver.buildSegment();
      for (const other of replicas) {
        if (other === resolver) continue;
        deliver(other, segment);
      }
      const expectedBody = style === 'keep:A' ? editA.body : style === 'keep:B' ? editB.body : resolutionBody;
      const expectedChoice = style === 'merge' ? 'merge' : `keep:${style === 'keep:A' ? editA.opId : editB.opId}`;
      for (const replica of replicas) assertClosed(replica, noteId, resolveOp, expectedBody, expectedChoice);
      const canonicalStates = replicas.map((replica) => stateJson(replica));
      assert.equal(new Set(canonicalStates).size, 1, 'all replicas must agree on the resolved state');
    }
  }
});

test('S1-05 keep:<versionId> copies that head body byte-for-byte and both head ids stay as parents', () => {
  const replicas = freshReplicas();
  const { noteId, editA, editB } = setupConflict(replicas);
  const resolver = replicas[0];
  const resolveOp = resolver.resolveNote(noteId, { choice: `keep:${editA.opId}` });
  assert.deepEqual(canonicalBytes(resolveOp.body), canonicalBytes(editA.body));
  assert.equal(resolveOp.bodyHash, editA.bodyHash);
  assert.deepEqual([...resolveOp.parents].sort(), [editA.opId, editB.opId].sort());
  assert.equal(resolveOp.choice, `keep:${editA.opId}`);
  const segment = resolver.buildSegment();
  deliver(replicas[1], segment);
  deliver(replicas[2], segment);
  for (const replica of replicas) {
    const state = noteState(replica, noteId);
    assert.deepEqual(canonicalBytes(state.displayBody), canonicalBytes(editA.body));
    assert.equal(state.headIds[0], resolveOp.opId);
  }
});

test('S1-05 concurrent resolves of the same conflict form a new conflict and both are kept', () => {
  const replicas = freshReplicas();
  const { noteId, createOp, editA, editB } = setupConflict(replicas);
  const [first, second, third] = replicas;
  const resolveA = second.resolveNote(noteId, { choice: `keep:${editA.opId}` });
  const segmentA = second.buildSegment();
  const resolveB = third.resolveNote(noteId, { choice: `keep:${editB.opId}` });
  const segmentB = third.buildSegment();
  for (const replica of [first, second, third]) {
    for (const segment of [segmentA, segmentB]) {
      if (segment.deviceId === replica.deviceId) continue;
      deliver(replica, segment);
    }
  }
  for (const replica of replicas) {
    const state = noteState(replica, noteId);
    assert.equal(state.conflict, true, 'concurrent resolutions are a new conflict');
    assert.deepEqual([...state.headIds].sort(), [resolveA.opId, resolveB.opId].sort());
    assert.equal(state.heads.length, 2);
    const byId = new Map(state.heads.map((head) => [head.versionId, head]));
    assert.deepEqual(canonicalBytes(byId.get(resolveA.opId).body), canonicalBytes(editA.body));
    assert.deepEqual(canonicalBytes(byId.get(resolveB.opId).body), canonicalBytes(editB.body));
    assert.equal(byId.get(resolveA.opId).choice, `keep:${editA.opId}`);
    assert.equal(byId.get(resolveB.opId).choice, `keep:${editB.opId}`);
  }
  // A merge covering both new heads closes the new conflict on every replica; nothing is dropped.
  const mergeOp = first.resolveNote(noteId, { choice: 'merge', body: { title: 'both kept' } });
  const mergeSegment = first.buildSegment();
  deliver(second, mergeSegment);
  deliver(third, mergeSegment);
  for (const replica of replicas) {
    const state = noteState(replica, noteId);
    assert.equal(state.conflict, false);
    assert.deepEqual(state.headIds, [mergeOp.opId]);
    assert.equal(state.versionCount, 6);
    for (const versionId of [createOp.opId, editA.opId, editB.opId, resolveA.opId, resolveB.opId, mergeOp.opId]) {
      assert.ok(state.versionIds.includes(versionId), `version ${versionId} must be retained`);
    }
  }
  const canonicalStates = replicas.map((replica) => stateJson(replica));
  assert.equal(new Set(canonicalStates).size, 1);
});

test('S1-05 a resolve that covers only some heads leaves the uncovered head in the conflict', () => {
  const graph = new NoteGraph(NOTE);
  const create = makeOp({ opId: ID(1), deviceId: DEVICE_A, seq: 1, hlc: HLC(1) });
  graph.apply(create);
  const editA = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'A' },
  });
  const editB = makeOp({
    opId: ID(3), deviceId: DEVICE_B, seq: 1, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'B' },
  });
  const editC = makeOp({
    opId: ID(4), deviceId: DEVICE_C, seq: 1, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'C' },
  });
  graph.apply(editA);
  graph.apply(editB);
  graph.apply(editC);
  assert.equal(graph.snapshot().headIds.length, 3);
  const partial = makeOp({
    opId: ID(5), deviceId: DEVICE_A, seq: 3, hlc: HLC(3), kind: 'resolve',
    parents: [editA.opId, editB.opId], body: stableClone(editA.body), choice: `keep:${editA.opId}`,
  });
  assert.equal(graph.apply(partial).status, 'applied');
  const snapshot = graph.snapshot();
  assert.equal(snapshot.conflict, true);
  assert.deepEqual([...snapshot.headIds].sort(), [editC.opId, partial.opId].sort());
  const cHead = snapshot.heads.find((head) => head.versionId === editC.opId);
  assert.deepEqual(cHead.body, { title: 'C' });
});

test('S1-05 keep:<versionId> with a different body is refused and changes nothing', () => {
  const graph = new NoteGraph(NOTE);
  const create = makeOp({ opId: ID(1), deviceId: DEVICE_A, seq: 1, hlc: HLC(1) });
  graph.apply(create);
  const editA = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'A' },
  });
  const editB = makeOp({
    opId: ID(3), deviceId: DEVICE_B, seq: 1, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'B' },
  });
  graph.apply(editA);
  graph.apply(editB);
  const before = canonicalJson(graph.snapshot());
  const forged = makeOp({
    opId: ID(4), deviceId: DEVICE_B, seq: 2, hlc: HLC(3), kind: 'resolve',
    parents: [editA.opId, editB.opId], body: { title: 'forged' }, choice: `keep:${editA.opId}`,
  });
  throwsCode(() => graph.apply(forged), 'GRAPH_KEEP_BODY_MISMATCH');
  assert.equal(canonicalJson(graph.snapshot()), before);
  assert.ok(new GraphError('X', 'y') instanceof Error);
});

test('S1-05 a delete-vs-edit conflict is closed by keeping the edit while the delete stays in history', () => {
  const graph = new NoteGraph(NOTE);
  const create = makeOp({ opId: ID(1), deviceId: DEVICE_A, seq: 1, hlc: HLC(1) });
  graph.apply(create);
  const edit = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'kept edit' },
  });
  const deletion = makeOp({
    opId: ID(3), deviceId: DEVICE_B, seq: 1, hlc: HLC(3), kind: 'delete',
    parents: [create.opId],
  });
  graph.apply(edit);
  graph.apply(deletion);
  assert.equal(graph.snapshot().conflict, true);
  assert.equal(graph.snapshot().displayVersionId, edit.opId);
  const resolve = makeOp({
    opId: ID(4), deviceId: DEVICE_C, seq: 1, hlc: HLC(4), kind: 'resolve',
    parents: [edit.opId, deletion.opId], body: stableClone(edit.body), choice: `keep:${edit.opId}`,
  });
  assert.equal(graph.apply(resolve).status, 'applied');
  const snapshot = graph.snapshot();
  assert.equal(snapshot.conflict, false);
  assert.deepEqual(snapshot.headIds, [resolve.opId]);
  assert.deepEqual(snapshot.displayBody, { title: 'kept edit' });
  assert.equal(snapshot.deleted, false);
  assert.ok(snapshot.versionIds.includes(deletion.opId));
  assert.ok(snapshot.versionIds.includes(edit.opId));
});

test('S1-05 a replica refuses to resolve a note without a conflict or a non-head keep target', () => {
  const replicas = freshReplicas();
  const noteId = 'note-no-conflict';
  const createOp = replicas[0].createNote({ noteId, body: { title: 'base' } });
  throwsCode(() => replicas[0].resolveNote(noteId, { choice: 'merge', body: { title: 'x' } }), 'REPLICA_NO_CONFLICT');
  setupConflict(replicas, 'note-conflict-choice');
  throwsCode(
    () => replicas[0].resolveNote('note-conflict-choice', { choice: `keep:${createOp.opId}` }),
    'REPLICA_KEEP_TARGET_NOT_HEAD',
  );
  throwsCode(
    () => replicas[0].resolveNote('note-conflict-choice', { choice: 'other' }),
    'REPLICA_CHOICE_INVALID',
  );
  assert.ok(replicas[0].pendingOps().every((op) => op.kind !== 'resolve'));
});
