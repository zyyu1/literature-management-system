// S1-06 convergence: 3 replicas, 200 seeded reproducible segment-delivery interleavings including
// duplicates and delayed segments. Every replica must reach the exact same state(), the same heads
// and bodies per note, and no op may be lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalJson } from '../src/canonical.mjs';
import { Replica } from '../src/replica.mjs';
import {
  DEVICE_A, DEVICE_B, DEVICE_C, deliver, mulberry32, seededBytes, shuffle, stateJson, wallClock,
} from '../support/helpers.mjs';

const BASE_WALL = 1_700_000_000_000;
const DEVICES = [DEVICE_A, DEVICE_B, DEVICE_C];

/** Fixed seed list: exactly 200 reproducible schedules. */
export const S1_06_SEEDS = Object.freeze(Array.from({ length: 200 }, (_, index) => index + 1));

function makeReplica(index, seed) {
  return new Replica({
    deviceId: DEVICES[index],
    randomBytes: seededBytes(seed),
    now: wallClock(BASE_WALL, 1),
  });
}

/**
 * Build one synthetic workload with a fixed script, then keep only the immutable segments. The
 * producer replicas are used to generate ops and to validate the expected final semantics; the
 * schedules below replay the segments into fresh replicas in arbitrary order.
 */
function buildWorkload() {
  const replicas = [makeReplica(0, 101), makeReplica(1, 202), makeReplica(2, 303)];
  const [a, b, c] = replicas;
  const segments = [];
  const pack = (replica) => {
    const segment = replica.buildSegment();
    segments.push(segment);
    return segment;
  };
  const deliverAll = () => {
    for (const segment of segments) {
      for (const replica of replicas) {
        if (replica.deviceId !== segment.deviceId) deliver(replica, segment);
      }
    }
  };

  // Phase 1: three independent notes, one create per device.
  a.createNote({ noteId: 'n-alpha', body: { title: 'Alpha', text: 'a0' } });
  pack(a);
  b.createNote({ noteId: 'n-beta', body: { title: 'Beta', text: 'b0' } });
  pack(b);
  c.createNote({ noteId: 'n-gamma', body: { title: 'Gamma', text: 'g0' } });
  pack(c);
  deliverAll();

  // Phase 2: concurrent edits of alpha; concurrent delete vs edit on beta; delete on gamma.
  const editAlphaB = b.editNote('n-alpha', { title: 'Alpha', text: 'b1' });
  pack(b);
  const editAlphaC = c.editNote('n-alpha', { title: 'Alpha', text: 'c1' });
  pack(c);
  const deleteBetaA = a.deleteNote('n-beta');
  pack(a);
  const editBetaB = b.editNote('n-beta', { title: 'Beta', text: 'b-edit' });
  pack(b);
  const deleteGammaC = c.deleteNote('n-gamma');
  pack(c);
  deliverAll();

  // Phase 3: both sides of the alpha conflict are resolved concurrently (a new conflict).
  const keepAlphaB = b.resolveNote('n-alpha', { choice: `keep:${editAlphaB.opId}` });
  pack(b);
  const keepAlphaC = c.resolveNote('n-alpha', { choice: `keep:${editAlphaC.opId}` });
  pack(c);
  deliverAll();

  // Phase 4: a merge covering both resolutions closes the new conflict.
  const mergeAlpha = a.resolveNote('n-alpha', { choice: 'merge', body: { title: 'Alpha merged', text: 'm' } });
  pack(a);
  deliverAll();

  // Phase 5: a normal fast-forward edit after the merge.
  const finalAlpha = b.editNote('n-alpha', { title: 'Alpha final', text: 'f' });
  pack(b);
  deliverAll();

  const expectedOpIds = [];
  for (const segment of segments) {
    // Decode each one-op segment to collect the exact opIds without relying on graph order.
    expectedOpIds.push(...JSON.parse(segment.bytes.toString('utf8')).map((op) => op.opId));
  }
  const baselineStates = replicas.map((replica) => stateJson(replica));
  return {
    segments,
    replicas,
    baseline: baselineStates[0],
    expectedOpIds: expectedOpIds.sort(),
    ids: {
      editAlphaB: editAlphaB.opId,
      editAlphaC: editAlphaC.opId,
      deleteBetaA: deleteBetaA.opId,
      editBetaB: editBetaB.opId,
      deleteGammaC: deleteGammaC.opId,
      keepAlphaB: keepAlphaB.opId,
      keepAlphaC: keepAlphaC.opId,
      mergeAlpha: mergeAlpha.opId,
      finalAlpha: finalAlpha.opId,
    },
    canonicalStates: baselineStates,
  };
}

/** Build one seeded delivery schedule of [replicaIndex, segmentIndex] pairs. */
function scheduleFor(seed, segmentCount) {
  const random = mulberry32(seed);
  const pairs = [];
  for (let segment = 0; segment < segmentCount; segment += 1) {
    for (let replica = 0; replica < 3; replica += 1) pairs.push([replica, segment]);
  }
  const schedule = shuffle(pairs, random);
  const duplicateCount = 3 + (seed % 5);
  for (let extra = 0; extra < duplicateCount; extra += 1) {
    const pair = schedule[Math.floor(random() * schedule.length)];
    schedule.splice(Math.floor(random() * (schedule.length + 1)), 0, [pair[0], pair[1]]);
  }
  // Delayed segment: every delivery of one segment is moved to the very end of the schedule.
  const delayed = (seed * 7) % segmentCount;
  const delayedPairs = schedule.filter(([, segment]) => segment === delayed);
  const rest = schedule.filter(([, segment]) => segment !== delayed);
  return {
    schedule: [...rest, ...delayedPairs],
    duplicateCount,
    delayed,
    delayedDeliveries: delayedPairs.length,
  };
}

const WORKLOAD = buildWorkload();

test('S1-06 3 replicas converge under 200 seeded random segment-delivery interleavings with duplicates and delayed segments', () => {
  const { segments, baseline, expectedOpIds, canonicalStates } = WORKLOAD;
  const totalOps = expectedOpIds.length;
  assert.equal(S1_06_SEEDS.length, 200);
  for (const producerState of canonicalStates) {
    assert.equal(producerState, baseline, 'producer replicas must agree before replay');
  }
  let checked = 0;
  for (const seed of S1_06_SEEDS) {
    const replicas = [makeReplica(0, seed + 1000), makeReplica(1, seed + 2000), makeReplica(2, seed + 3000)];
    const { schedule, duplicateCount, delayedDeliveries } = scheduleFor(seed, segments.length);
    assert.ok(duplicateCount >= 3, `seed ${seed} must include duplicates`);
    assert.ok(delayedDeliveries >= 3, `seed ${seed} must delay one segment for all three replicas`);
    for (const [replicaIndex, segmentIndex] of schedule) {
      deliver(replicas[replicaIndex], segments[segmentIndex]);
    }
    const states = replicas.map((replica) => replica.state());
    const canonical = states.map((state) => canonicalJson(state));
    for (let index = 0; index < canonical.length; index += 1) {
      assert.equal(canonical[index], baseline, `seed ${seed} replica ${index} diverged`);
      assert.equal(states[index].appliedOps, totalOps, `seed ${seed} replica ${index} lost an op`);
      assert.deepEqual(states[index].pending, [], `seed ${seed} replica ${index} left a pending op`);
    }
    for (const noteId of ['n-alpha', 'n-beta', 'n-gamma']) {
      const expected = JSON.parse(baseline).notes.find((note) => note.noteId === noteId);
      for (const state of states) {
        const actual = state.notes.find((note) => note.noteId === noteId);
        assert.deepEqual(actual.headIds, expected.headIds, `seed ${seed} ${noteId} heads differ`);
        assert.deepEqual(actual.heads, expected.heads, `seed ${seed} ${noteId} head bodies differ`);
      }
    }
    const versionIds = new Set(states[0].notes.flatMap((note) => note.versionIds));
    assert.equal(versionIds.size, totalOps, `seed ${seed} must retain every version`);
    assert.deepEqual([...versionIds].sort(), expectedOpIds, `seed ${seed} version ids differ`);
    checked += 1;
  }
  assert.equal(checked, 200);
});

test('S1-06 convergence preserves the expected conflict, delete and resolve semantics', () => {
  const { baseline, ids, expectedOpIds } = WORKLOAD;
  const state = JSON.parse(baseline);
  assert.equal(state.appliedOps, expectedOpIds.length);
  assert.equal(state.appliedOps, 12);
  const alpha = state.notes.find((note) => note.noteId === 'n-alpha');
  assert.equal(alpha.conflict, false);
  assert.deepEqual(alpha.headIds, [ids.finalAlpha]);
  assert.deepEqual(alpha.displayBody, { title: 'Alpha final', text: 'f' });
  assert.equal(alpha.versionCount, 7);
  assert.ok(alpha.versionIds.includes(ids.keepAlphaB));
  assert.ok(alpha.versionIds.includes(ids.keepAlphaC));
  assert.ok(alpha.versionIds.includes(ids.mergeAlpha));

  const beta = state.notes.find((note) => note.noteId === 'n-beta');
  assert.equal(beta.conflict, true);
  assert.deepEqual([...beta.headIds].sort(), [ids.deleteBetaA, ids.editBetaB].sort());
  assert.equal(beta.displayVersionId, ids.editBetaB);
  assert.equal(beta.deleted, false);
  const deleteHead = beta.heads.find((head) => head.versionId === ids.deleteBetaA);
  assert.equal(deleteHead.kind, 'delete');
  assert.equal(deleteHead.body, null);

  const gamma = state.notes.find((note) => note.noteId === 'n-gamma');
  assert.equal(gamma.conflict, false);
  assert.equal(gamma.deleted, true);
  assert.deepEqual(gamma.headIds, [ids.deleteGammaC]);
  assert.equal(gamma.displayBody, null);
});

test('S1-06 the same seed reproduces the exact same schedule and state', () => {
  const { segments, baseline } = WORKLOAD;
  const run = (seed) => {
    const replicas = [makeReplica(0, seed + 1000), makeReplica(1, seed + 2000), makeReplica(2, seed + 3000)];
    const { schedule } = scheduleFor(seed, segments.length);
    for (const [replicaIndex, segmentIndex] of schedule) {
      deliver(replicas[replicaIndex], segments[segmentIndex]);
    }
    return replicas.map((replica) => canonicalJson(replica.state()));
  };
  const first = run(42);
  const second = run(42);
  assert.deepEqual(first, second);
  assert.equal(new Set([...first, baseline]).size, 1);
});
