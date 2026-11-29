// S1-04 version graph: fast-forward, two-device conflict retaining both bodies, delete vs edit,
// pending parents, refused cycles, duplicate/idempotent delivery and order independence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalJson } from '../src/canonical.mjs';
import { NoteGraph, VersionGraph, GraphError } from '../src/graph.mjs';
import { Replica } from '../src/replica.mjs';
import {
  DEVICE_A, DEVICE_B, NOTE, hexId, makeOp, seededBytes, wallClock, throwsCode,
} from '../support/helpers.mjs';

const ID = (n) => hexId(n);
const HLC = (wall, counter = 0) => ({ wall, counter });

function createNoteOp(overrides = {}) {
  return makeOp({
    opId: ID(1), deviceId: DEVICE_A, seq: 1, hlc: HLC(1), kind: 'create', body: { title: 'base' }, ...overrides,
  });
}

test('S1-04 an edit whose parent is the single head fast-forwards', () => {
  const graph = new NoteGraph(NOTE);
  const create = createNoteOp();
  assert.equal(graph.apply(create).status, 'applied');
  const edit = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'edited' },
  });
  const result = graph.apply(edit);
  assert.equal(result.status, 'applied');
  assert.equal(result.fastForward, true);
  assert.deepEqual(graph.headIds(), [edit.opId]);
  assert.equal(graph.snapshot().conflict, false);
  assert.deepEqual(graph.snapshot().displayBody, { title: 'edited' });
});

test('S1-04 two devices editing the same parent keep both head bodies', () => {
  const graph = new NoteGraph(NOTE);
  const create = createNoteOp();
  graph.apply(create);
  const editA = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'from A' },
  });
  const editB = makeOp({
    opId: ID(3), deviceId: DEVICE_B, seq: 1, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'from B' },
  });
  graph.apply(editA);
  graph.apply(editB);
  const snapshot = graph.snapshot();
  assert.equal(snapshot.conflict, true);
  assert.equal(snapshot.heads.length, 2);
  assert.deepEqual([...snapshot.headIds].sort(), [editA.opId, editB.opId].sort());
  const bodies = snapshot.heads.map((head) => head.body.title).sort();
  assert.deepEqual(bodies, ['from A', 'from B']);
  assert.ok(snapshot.heads.some((head) => head.versionId === editA.opId));
  assert.ok(snapshot.heads.some((head) => head.versionId === editB.opId));
  // The display head is deterministic: the greatest (hlc, deviceId, seq).
  assert.equal(snapshot.displayVersionId, editB.opId);
});

test('S1-04 delete versus edit is a conflict whose default display is the edit while both are retained', () => {
  const graph = new NoteGraph(NOTE);
  const create = createNoteOp();
  graph.apply(create);
  const edit = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'still here' },
  });
  const deletion = makeOp({
    opId: ID(3), deviceId: DEVICE_B, seq: 1, hlc: HLC(3), kind: 'delete',
    parents: [create.opId],
  });
  graph.apply(edit);
  graph.apply(deletion);
  const snapshot = graph.snapshot();
  assert.equal(snapshot.conflict, true);
  assert.equal(snapshot.deleted, false);
  assert.equal(snapshot.displayVersionId, edit.opId);
  assert.deepEqual(snapshot.displayBody, { title: 'still here' });
  assert.ok(snapshot.headIds.includes(deletion.opId));
  const deleteHead = snapshot.heads.find((head) => head.versionId === deletion.opId);
  assert.equal(deleteHead.kind, 'delete');
  assert.equal(deleteHead.body, null);
});

test('S1-04 a delete that fast-forwards leaves the note deleted with a null body', () => {
  const graph = new NoteGraph(NOTE);
  const create = createNoteOp();
  graph.apply(create);
  const deletion = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'delete',
    parents: [create.opId],
  });
  assert.equal(graph.apply(deletion).fastForward, true);
  const snapshot = graph.snapshot();
  assert.equal(snapshot.deleted, true);
  assert.equal(snapshot.displayVersionId, deletion.opId);
  assert.equal(snapshot.displayBody, null);
  assert.equal(snapshot.conflict, false);
});

test('S1-04 an op with an unknown parent is pending until the parent arrives', () => {
  const graph = new NoteGraph(NOTE);
  const create = createNoteOp({ opId: ID(1), hlc: HLC(1) });
  const edit = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    parents: [create.opId], body: { title: 'late parent' },
  });
  const pending = graph.apply(edit);
  assert.equal(pending.status, 'pending');
  assert.deepEqual(pending.unknownParents, [create.opId]);
  assert.equal(graph.versionCount, 0);
  assert.equal(graph.pendingOps().length, 1);
  assert.equal(graph.pendingOps()[0].opId, edit.opId);
  assert.deepEqual(graph.headIds(), []);

  const arrived = graph.apply(create);
  assert.equal(arrived.status, 'applied');
  assert.equal(graph.pendingOps().length, 0);
  assert.equal(graph.versionCount, 2);
  assert.deepEqual(graph.headIds(), [edit.opId]);
  assert.deepEqual(graph.snapshot().displayBody, { title: 'late parent' });
});

test('S1-04 a parent cycle is refused and never leaks a version', () => {
  const graph = new NoteGraph(NOTE);
  const selfParent = makeOp({
    opId: ID(9), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    parents: [ID(9)], body: { title: 'self' },
  });
  throwsCode(() => graph.apply(selfParent), 'GRAPH_CYCLE');
  assert.equal(graph.versionCount, 0);
  assert.equal(graph.pendingOps().length, 0);
  assert.equal(graph.refusedOps().length, 1);

  const indirect = new NoteGraph(NOTE);
  const p1 = makeOp({
    opId: ID(11), deviceId: DEVICE_A, seq: 1, hlc: HLC(1), kind: 'edit',
    parents: [ID(12)], body: { title: 'p1' },
  });
  const p2 = makeOp({
    opId: ID(12), deviceId: DEVICE_B, seq: 1, hlc: HLC(2), kind: 'edit',
    parents: [ID(11)], body: { title: 'p2' },
  });
  assert.equal(indirect.apply(p1).status, 'pending');
  throwsCode(() => indirect.apply(p2), 'GRAPH_CYCLE');
  assert.equal(indirect.versionCount, 0);
  assert.equal(indirect.pendingOps().length, 0);
  const refused = indirect.refusedOps();
  assert.equal(refused.length, 2);
  assert.deepEqual(refused.map((entry) => entry.opId).sort(), [p1.opId, p2.opId].sort());
  assert.ok(refused.every((entry) => entry.code === 'GRAPH_CYCLE'));
  // A refused op delivered again is an idempotent refused duplicate, not a resurrection.
  assert.equal(indirect.apply(p1).status, 'refused-duplicate');
  assert.equal(indirect.versionCount, 0);
});

test('S1-04 duplicate delivery is idempotent but reusing an opId with different content is refused', () => {
  const graph = new NoteGraph(NOTE);
  const create = createNoteOp();
  assert.equal(graph.apply(create).status, 'applied');
  assert.equal(graph.apply(create).status, 'duplicate');
  assert.equal(graph.versionCount, 1);
  const impostor = makeOp({
    opId: create.opId, deviceId: DEVICE_A, seq: 1, hlc: HLC(1), kind: 'create',
    body: { title: 'different content' },
  });
  throwsCode(() => graph.apply(impostor), 'GRAPH_OPID_CONFLICT');
  assert.equal(graph.versionCount, 1);
  assert.ok(new GraphError('X', 'y') instanceof Error);
});

test('S1-04 a device seq reused by a different op is refused without state change', () => {
  const graph = new NoteGraph(NOTE);
  const create = createNoteOp({ opId: ID(1), deviceId: DEVICE_A, seq: 1 });
  graph.apply(create);
  const rival = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 1, hlc: HLC(2), kind: 'create',
    body: { title: 'rival' },
  });
  throwsCode(() => graph.apply(rival), 'GRAPH_SEQ_CONFLICT');
  assert.equal(graph.versionCount, 1);
  assert.deepEqual(graph.headIds(), [create.opId]);
});

test('S1-04 graph state is independent of op arrival order', () => {
  const ops = [
    createNoteOp({ opId: ID(1), hlc: HLC(1) }),
    makeOp({
      opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
      parents: [ID(1)], body: { title: 'A' },
    }),
    makeOp({
      opId: ID(3), deviceId: DEVICE_B, seq: 1, hlc: HLC(2), kind: 'edit',
      parents: [ID(1)], body: { title: 'B' },
    }),
    makeOp({
      opId: ID(4), deviceId: DEVICE_B, seq: 2, hlc: HLC(3), kind: 'delete',
      parents: [ID(1)],
    }),
  ];
  const orders = [
    [0, 1, 2, 3],
    [3, 2, 1, 0],
    [2, 3, 0, 1],
    [1, 0, 3, 2],
  ];
  const snapshots = orders.map((order) => {
    const graph = new NoteGraph(NOTE);
    for (const index of order) graph.apply(ops[index]);
    return canonicalJson(graph.snapshot());
  });
  for (const snapshot of snapshots) assert.equal(snapshot, snapshots[0]);
  assert.equal(JSON.parse(snapshots[0]).conflict, true);
  assert.equal(JSON.parse(snapshots[0]).heads.length, 3);
});

test('S1-04 a replica holds a child segment pending until the parent segment arrives', () => {
  const producer = new Replica({
    deviceId: DEVICE_A, randomBytes: seededBytes(41), now: wallClock(1_700_000_000_000),
  });
  producer.createNote({ noteId: 'n-late-parent', body: { title: 'base' } });
  const createSegment = producer.buildSegment();
  producer.editNote('n-late-parent', { title: 'child' });
  const editSegment = producer.buildSegment();
  const consumer = new Replica({
    deviceId: DEVICE_B, randomBytes: seededBytes(42), now: wallClock(1_700_000_000_000),
  });
  const early = consumer.ingestSegment(DEVICE_A, editSegment.bytes, editSegment.entry);
  assert.equal(early.pending, 1);
  assert.equal(consumer.state().appliedOps, 0);
  assert.equal(consumer.state().pending.length, 1);
  assert.equal(consumer.pendingParentOps().length, 1);
  assert.deepEqual(consumer.state().notes[0].headIds, []);
  const late = consumer.ingestSegment(DEVICE_A, createSegment.bytes, createSegment.entry);
  assert.equal(late.applied, 1);
  assert.equal(consumer.state().appliedOps, 2);
  assert.deepEqual(consumer.state().pending, []);
  assert.equal(consumer.state().notes[0].conflict, false);
  assert.deepEqual(consumer.state().notes[0].displayBody, { title: 'child' });
});

test('S1-04 a parent owned by another note is refused', () => {
  const graph = new VersionGraph();
  const first = createNoteOp({ noteId: 'note-one' });
  graph.apply(first);
  const crossNote = makeOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    noteId: 'note-two', parents: [first.opId], body: { title: 'cross' },
  });
  throwsCode(() => graph.apply(crossNote), 'GRAPH_PARENT_NOTE_MISMATCH');
  assert.equal(graph.note('note-two'), null);
});
