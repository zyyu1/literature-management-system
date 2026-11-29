// S2-06 multi-device convergence: 3 devices over 200 fixed seeds with random edits, conflicts,
// resolves, delete-vs-edit, every trigger and every §3 fault (plus pushes/pulls and crashes). After
// quiescence every device must expose an identical state(), every op must be present, conflicts must
// be retained, and every write must stay in the writer's own subtree.
//
// Reproduce one seed: S2_06_SEED=<n> node --test test/s2-06-convergence.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { bodyHashFor } from '../../wp-sync-1-oplog-core/src/op.mjs';
import {
  makeWorld, DEVICE_A, DEVICE_B, DEVICE_C, CrashSignal, mulberry32, shuffle, stateJson,
  writeScopeViolations,
} from '../support/helpers.mjs';

export const S2_06_SEEDS = Object.freeze(Array.from({ length: 200 }, (_, index) => index + 1));

const CRASH_STEPS = Object.freeze([
  'after-segment-put',
  'after-getback-verify',
  'before-head-put',
  'after-head-put',
  'after-pull-ingest',
]);

function hashString(text) {
  return createHash('sha256').update(text).digest('hex');
}

/** Deterministic per-device/per-file visibility delay in mock ticks (0..2). */
function visibilityDelay(seed, writer, filePath) {
  return Number.parseInt(hashString(`${seed}|${writer}|${filePath}`).slice(0, 2), 16) % 3;
}

function noteBody(seed, label) {
  return { title: `seed-${seed}`, text: label, tags: ['s2-06'] };
}

function singleHeadNotes(engine) {
  return engine.state().notes.filter((note) => note.headIds.length === 1 && !note.deleted);
}

function conflictNotes(engine) {
  return engine.state().notes.filter((note) => note.conflict);
}

async function trySync(device, world, attempts = 15) {
  let lastError = null;
  for (let index = 0; index < attempts; index += 1) {
    try {
      await device.engine.syncNow();
      return true;
    } catch (error) {
      lastError = error;
      world.mock.tick(2);
    }
  }
  throw new Error(`device could not sync after ${attempts} attempts: ${lastError?.code ?? lastError}`);
}

async function syncUntilApplied(device, world, expected, label) {
  for (let index = 0; index < 10; index += 1) {
    await trySync(device, world);
    if (device.engine.state().appliedOps >= expected) return;
    world.mock.tick(4);
  }
  throw new Error(`${label} did not reach ${expected} applied ops (has ${device.engine.state().appliedOps})`);
}

async function fireTrigger(device, world, random) {
  const choice = random();
  try {
    if (choice < 0.4) {
      device.engine.notifySave();
      await device.scheduler.advance(250);
    } else if (choice < 0.65) {
      device.engine.startTimer(200);
      await device.scheduler.advance(200 + Math.floor(random() * 400));
      device.engine.stopTimer();
    } else {
      await device.engine.syncNow();
    }
  } catch {
    // A fault may fail this cycle; the next trigger retries.
  }
  await device.engine.settle();
}

async function maybeCrash(device, index, world, random) {
  if (random() >= 0.35) return false;
  const step = CRASH_STEPS[Math.floor(random() * CRASH_STEPS.length)];
  let armed = true;
  device.hooks[step] = () => {
    if (!armed) return;
    armed = false;
    throw new CrashSignal(step);
  };
  try {
    await device.engine.syncNow();
  } catch {
    // Fault or crash; handled below through `armed`.
  } finally {
    delete device.hooks[step];
  }
  await device.engine.settle();
  if (!armed) {
    // A crash was simulated: a new engine restores from the same local store.
    world.newEngine(index, { hooks: device.hooks });
    return true;
  }
  return false;
}

function randomMutation(device, seed, random, counter) {
  const engine = device.engine;
  const notes = engine.state().notes.filter((note) => !note.deleted);
  const singles = engine.state().notes.filter((note) => note.headIds.length === 1 && !note.deleted);
  const conflicts = conflictNotes(engine);
  const choice = random();
  try {
    if (notes.length === 0 || choice < 0.3) {
      counter.value += 1;
      engine.createNote({
        noteId: `note-s2-${seed}-${counter.value}`,
        body: noteBody(seed, `new-${counter.value}`),
      });
      return;
    }
    if (choice < 0.5 && singles.length > 0) {
      const note = singles[Math.floor(random() * singles.length)];
      engine.editNote(note.noteId, noteBody(seed, `edit-${counter.value}-${Math.floor(random() * 1e6)}`));
      return;
    }
    if (choice < 0.68 && singles.length > 0) {
      const note = singles[Math.floor(random() * singles.length)];
      engine.deleteNote(note.noteId);
      return;
    }
    if (conflicts.length > 0) {
      const note = conflicts[Math.floor(random() * conflicts.length)];
      const keepable = note.heads.filter((head) => head.kind !== 'delete');
      if (keepable.length > 0 && random() < 0.5) {
        const target = keepable[Math.floor(random() * keepable.length)];
        engine.resolveNote(note.noteId, { choice: `keep:${target.versionId}` });
      } else {
        engine.resolveNote(note.noteId, {
          choice: 'merge',
          body: noteBody(seed, `merge-${counter.value}-${Math.floor(random() * 1e6)}`),
        });
      }
      return;
    }
    if (singles.length > 0) {
      const note = singles[Math.floor(random() * singles.length)];
      engine.editNote(note.noteId, noteBody(seed, `fallback-${counter.value}`));
    }
  } catch {
    // The chosen note changed underneath the random pick: skip this mutation.
  }
}

function decodeHeads(world) {
  const heads = new Map();
  for (const device of world.devices) {
    const path = `/LMS/${world.vaultId}/devices/${device.deviceId}/HEAD.json`;
    heads.set(device.deviceId, JSON.parse(world.mock.rawBytes(path).toString()));
  }
  return heads;
}

function assertWriteAudit(world) {
  assert.deepEqual(writeScopeViolations(world), []);
  assert.equal(world.mock.deleteAttempts, 0);
  assert.equal(world.mock.requests().filter((record) => record.method === 'DELETE').length, 0);
}

function assertHeadsConsistent(world) {
  for (const [deviceId, head] of decodeHeads(world)) {
    const names = head.segments.map((entry) => entry.name);
    assert.equal(new Set(names).size, names.length, `${deviceId} lists a segment twice`);
    assert.equal(head.lastSeq, head.segments.at(-1)?.lastSeq ?? 0);
    for (const entry of head.segments) {
      const bytes = world.mock.rawBytes(`/LMS/${world.vaultId}/devices/${deviceId}/ops/${entry.name}`);
      assert.ok(bytes, `${deviceId} lists a missing segment ${entry.name}`);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256);
    }
  }
}

/** Run one full seeded scenario. Exported so a failing seed can be reproduced directly. */
export async function runSeed(seed) {
  const random = mulberry32(seed);
  const world = makeWorld({
    deviceIds: [DEVICE_A, DEVICE_B, DEVICE_C],
    seed,
    faults: {
      seed,
      probability: { lostResponse: 0.03, corrupt: 0.03, transient: 0.04, timeout: 0.03 },
      filters: {
        corrupt: (requestPath) => requestPath.includes('/ops/'),
        lostResponse: (requestPath) => requestPath.includes('/ops/'),
      },
    },
    visibilityDelay: (writer, requestPath) => visibilityDelay(seed, writer, requestPath),
  });
  const [a, b, c] = world.devices;
  const noteId = `note-main-${seed}`;

  // 1. A creates the base note; every device pulls it.
  a.engine.createNote({ noteId, body: noteBody(seed, 'v0') });
  await syncUntilApplied(a, world, 1, 'A setup');
  world.mock.tick(4);
  await syncUntilApplied(b, world, 1, 'B setup');
  await syncUntilApplied(c, world, 1, 'C setup');
  world.mock.tick(4);

  // 2. A and B edit the same parent without syncing in between: a retained conflict.
  a.engine.editNote(noteId, noteBody(seed, 'A-edit'));
  b.engine.editNote(noteId, noteBody(seed, 'B-edit'));
  await trySync(a, world);
  await trySync(b, world);
  world.mock.tick(4);
  await trySync(c, world);
  world.mock.tick(4);

  // 3. A second note exercises delete-vs-edit.
  const deleteEditId = `note-dve-${seed}`;
  c.engine.createNote({ noteId: deleteEditId, body: noteBody(seed, 'delete-vs-edit') });
  await trySync(c, world);
  world.mock.tick(4);
  await trySync(a, world);
  await trySync(b, world);
  a.engine.deleteNote(deleteEditId);
  b.engine.editNote(deleteEditId, noteBody(seed, 'edited-after-delete'));
  await trySync(a, world);
  await trySync(b, world);
  world.mock.tick(4);
  await trySync(c, world);

  // 4. Two rounds of random edits, resolves, delete-vs-edit, triggers, visibility ticks and crashes.
  const counter = { value: 0 };
  for (let round = 0; round < 2; round += 1) {
    const order = shuffle(world.devices, random);
    for (const device of order) {
      const mutations = 1 + Math.floor(random() * 3);
      for (let index = 0; index < mutations; index += 1) randomMutation(device, seed, random, counter);
      await fireTrigger(device, world, random);
      await maybeCrash(device, device.index, world, random);
    }
    world.mock.tick(1 + Math.floor(random() * 3));
  }

  // 5. Quiescence: faults off, immediate visibility, tick past every delayed write, then each device
  //    syncs twice. Order is fixed A, B, C to keep seeds reproducible.
  world.mock.clearFaults();
  world.mock.setVisibilityDelay(0);
  world.mock.tick(10);
  for (let pass = 0; pass < 2; pass += 1) {
    for (const device of world.devices) {
      try {
        await device.engine.syncNow();
      } catch (error) {
        throw new Error(`final quiescence sync failed on ${device.deviceId}: ${error.code ?? error.message}`);
      }
      await device.engine.settle();
    }
  }

  // 6. Convergence and retention invariants.
  const reference = stateJson(world.devices[0].engine);
  for (const device of world.devices) {
    assert.equal(stateJson(device.engine), reference, `seed ${seed}: ${device.deviceId} diverged`);
    assert.deepEqual(device.engine.state().pending, [], `seed ${seed}: ${device.deviceId} has pending ops`);
    assert.equal(device.store.unlistedSegments().length, 0, `seed ${seed}: ${device.deviceId} has unlisted segments`);
  }

  const union = new Map();
  for (const device of world.devices) {
    const ops = device.store.ownOps().slice().sort((left, right) => left.seq - right.seq);
    ops.forEach((op, index) => {
      assert.equal(op.seq, index + 1, `seed ${seed}: ${device.deviceId} seq is not contiguous`);
      assert.equal(union.has(op.opId), false, `seed ${seed}: duplicate opId ${op.opId}`);
      union.set(op.opId, op);
    });
  }
  const state = world.devices[0].engine.state();
  assert.equal(state.appliedOps, union.size, `seed ${seed}: an op is missing (${state.appliedOps}/${union.size})`);
  const versionIds = new Set(state.notes.flatMap((note) => note.versionIds));
  for (const opId of union.keys()) {
    assert.ok(versionIds.has(opId), `seed ${seed}: op ${opId} is not in the converged version graph`);
  }

  const forced = state.notes.find((note) => note.noteId === noteId);
  assert.ok(forced, `seed ${seed}: the forced-conflict note disappeared`);
  const resolved = [...union.values()].some((op) => op.kind === 'resolve' && op.noteId === noteId);
  if (!resolved) {
    assert.equal(forced.conflict, true, `seed ${seed}: the unresolved forced conflict was dropped`);
    assert.ok(forced.headIds.length >= 2, `seed ${seed}: the forced conflict lost a head`);
    const bodies = forced.heads.map((head) => head.bodyHash);
    assert.equal(new Set(bodies).size, forced.heads.length, `seed ${seed}: conflict heads collapsed`);
  }
  for (const note of state.notes) {
    for (const head of note.heads) {
      assert.equal(bodyHashFor(head.body), head.bodyHash, `seed ${seed}: head body hash mismatch`);
    }
  }

  assertWriteAudit(world);
  assertHeadsConsistent(world);
  for (const device of world.devices) device.engine.stop();

  return {
    seed,
    ops: union.size,
    notes: state.notes.length,
    conflicts: state.notes.filter((note) => note.conflict).length,
    requests: world.mock.requestCount(),
  };
}

test('S2-06 3 devices converge over 200 fixed seeds with edits, conflicts, resolves, deletes and faults', async () => {
  const only = process.env.S2_06_SEED === undefined ? null : Number(process.env.S2_06_SEED);
  if (only !== null) {
    assert.ok(Number.isSafeInteger(only) && only >= 1, 'S2_06_SEED must be a positive integer');
  }
  const seeds = only === null ? S2_06_SEEDS : [only];
  const summaries = [];
  for (const seed of seeds) {
    try {
      summaries.push(await runSeed(seed));
    } catch (error) {
      throw new Error(`S2-06 seed ${seed} failed: ${error.message}`, { cause: error });
    }
  }
  const totalOps = summaries.reduce((sum, summary) => sum + summary.ops, 0);
  const totalRequests = summaries.reduce((sum, summary) => sum + summary.requests, 0);
  const conflictSeeds = summaries.filter((summary) => summary.conflicts > 0).length;
  console.log(`S2-06 seeds=${seeds[0]}..${seeds.at(-1)} count=${seeds.length} ops=${totalOps} requests=${totalRequests} conflictSeeds=${conflictSeeds}`);
  assert.equal(summaries.length, seeds.length);
});
