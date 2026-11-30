// S3-10 — three-device convergence over 200 fixed seeds, with WP-SYNC-2 faults on (DESIGN §4).
//
// Each seed runs one deterministic scenario: random note writes, conflicts, resolves (keep and merge),
// deletes, trigger-driven syncs and simulated crashes, with the WP-SYNC-2 lost-response/corrupt/
// transient/timeout faults and per-file visibility delays enabled. After quiescence every device must
// return identical list(), conflicts() and read() for every tuple, the canonical WP-SYNC-1 state must
// be identical, and every revision the service accepted must still be in the version graph of every
// device.
//
// Reproduce one failing seed:
//   S3_10_SEED=<n> node --test test/s3-10-convergence.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { canonicalJson } from '../../wp-sync-1-oplog-core/src/canonical.mjs';
import { noteIdFor } from '../src/note-id.mjs';
import {
  makeWorld, DEVICE_A, DEVICE_B, DEVICE_C, mulberry32, shuffle, fieldsFor, servicesFor,
  restartService, quiesce, sharedSnapshot, hasNoDeleteRequests, CrashSignal,
} from '../support/notes.mjs';

export const S3_10_SEEDS = Object.freeze(Array.from({ length: 200 }, (_, index) => index + 1));
const DEVICE_IDS = Object.freeze([DEVICE_A, DEVICE_B, DEVICE_C]);
const TUPLE_COUNT = 4;
const ROUNDS = 3;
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

function tuplesForSeed(seed) {
  const tuples = [];
  for (let index = 0; index < TUPLE_COUNT; index += 1) {
    tuples.push(['owner_synth_001', 'user', 'fakeLib01', `S${String(seed).padStart(4, '0')}${index}`]);
  }
  return tuples;
}

function record(accepted, tuple, revision) {
  const key = tuple.join('\u0001');
  if (!accepted.has(key)) accepted.set(key, new Set());
  accepted.get(key).add(revision);
}

async function fireTrigger(world, index, random) {
  const device = world.devices[index];
  try {
    if (random() < 0.5) {
      device.engine.notifySave();
      await device.scheduler.advance(250);
    } else {
      await device.engine.syncNow({ reason: 'manual' });
    }
  } catch {
    // A fault failed this cycle; the next trigger retries.
  }
  await device.engine.settle();
}

async function maybeCrash(world, services, index, random) {
  if (random() >= 0.35) return false;
  const device = world.devices[index];
  const step = CRASH_STEPS[Math.floor(random() * CRASH_STEPS.length)];
  let armed = true;
  device.hooks[step] = () => {
    if (!armed) return;
    armed = false;
    throw new CrashSignal(step);
  };
  try {
    await device.engine.syncNow({ reason: 'crash' });
  } catch {
    // The crash (or a fault) ends this cycle.
  } finally {
    delete device.hooks[step];
  }
  await device.engine.settle();
  if (!armed) {
    // A crash was simulated: a new engine restores from the same local store.
    services[index] = restartService(world, index);
    return true;
  }
  return false;
}

function randomMutation(world, services, index, random, seed, tuples, accepted, counter) {
  const service = services[index];
  const tuple = tuples[Math.floor(random() * tuples.length)];
  let read;
  try {
    read = service.read(tuple);
  } catch {
    return;
  }
  try {
    if (read.exists && read.conflict === true) {
      const keepable = read.versions.filter((version) => version.readable === true && version.kind !== 'delete');
      if (keepable.length > 0 && random() < 0.5) {
        const target = keepable[Math.floor(random() * keepable.length)];
        const resolved = service.resolve(tuple, { keep: target.versionId });
        record(accepted, tuple, resolved.revision);
      } else {
        counter.value += 1;
        const resolved = service.resolve(tuple, { fields: fieldsFor(`merge-${seed}-${counter.value}`) });
        record(accepted, tuple, resolved.revision);
      }
      return;
    }
    if (!read.exists) {
      counter.value += 1;
      const created = service.write(tuple, fieldsFor(`create-${seed}-${counter.value}`), { create: true });
      record(accepted, tuple, created.revision);
      return;
    }
    const choice = random();
    if (choice < 0.6) {
      counter.value += 1;
      const updated = service.write(tuple, fieldsFor(`edit-${seed}-${counter.value}`), { ifRevision: read.revision });
      record(accepted, tuple, updated.revision);
    } else if (choice < 0.85) {
      const deleted = service.delete(tuple, { ifRevision: read.revision });
      record(accepted, tuple, deleted.revision);
    }
  } catch {
    // The note changed underneath the random pick: skip this mutation.
  }
}

/** Run one full seeded scenario. Exported so a failing seed can be reproduced directly. */
export async function runSeed(seed) {
  const random = mulberry32(seed);
  const world = makeWorld({
    deviceIds: DEVICE_IDS,
    seed,
    faults: {
      seed,
      probability: {
        lostResponse: 0.03, corrupt: 0.03, transient: 0.04, timeout: 0.03,
      },
      filters: {
        corrupt: (requestPath) => requestPath.includes('/ops/'),
        lostResponse: (requestPath) => requestPath.includes('/ops/'),
      },
    },
    visibilityDelay: (writer, requestPath) => visibilityDelay(seed, writer, requestPath),
  });
  const tuples = tuplesForSeed(seed);
  const services = servicesFor(world);
  const accepted = new Map();
  const counter = { value: 0 };

  for (let round = 0; round < ROUNDS; round += 1) {
    const order = shuffle([0, 1, 2], random);
    for (const index of order) {
      const mutations = 1 + Math.floor(random() * 3);
      for (let step = 0; step < mutations; step += 1) {
        randomMutation(world, services, index, random, seed, tuples, accepted, counter);
      }
      await fireTrigger(world, index, random);
      await maybeCrash(world, services, index, random);
    }
    world.mock.tick(1 + Math.floor(random() * 3));
  }

  // Quiescence: faults off, immediate visibility, tick past every delayed write, every device syncs.
  await quiesce(world, 3);

  // 1. The note service exposes exactly the same state on every device.
  const referenceServiceSnapshot = sharedSnapshot(services[0], tuples);
  const referenceEngineState = canonicalJson(world.devices[0].engine.state());
  for (const [index, service] of services.entries()) {
    assert.equal(
      sharedSnapshot(service, tuples),
      referenceServiceSnapshot,
      `seed ${seed}: device ${index} diverged in read/list/conflicts`,
    );
    assert.equal(
      canonicalJson(world.devices[index].engine.state()),
      referenceEngineState,
      `seed ${seed}: device ${index} diverged in the canonical WP-SYNC-1 state`,
    );
    assert.deepEqual(world.devices[index].engine.state().pending, [], `seed ${seed}: device ${index} has pending ops`);
    assert.equal(world.devices[index].store.unlistedSegments().length, 0, `seed ${seed}: device ${index} has unlisted segments`);
  }
  for (const tuple of tuples) {
    for (let index = 1; index < services.length; index += 1) {
      assert.deepEqual(services[index].read(tuple), services[0].read(tuple), `seed ${seed}: read diverged for ${tuple.join('/')}`);
    }
  }
  assert.deepEqual(services[1].list(), services[0].list());
  assert.deepEqual(services[2].list(), services[0].list());
  assert.deepEqual(services[1].conflicts(), services[0].conflicts());
  assert.deepEqual(services[2].conflicts(), services[0].conflicts());

  // 2. No accepted write is lost: every revision the service returned is in every device's graph.
  for (const [key, revisions] of accepted) {
    const tuple = key.split('\u0001');
    const noteId = noteIdFor(tuple);
    for (const device of world.devices) {
      const graph = device.engine.replica.graph.note(noteId);
      assert.ok(graph !== null, `seed ${seed}: the note for ${tuple.join('/')} is missing on ${device.deviceId}`);
      const versionIds = new Set(graph.versionIds());
      for (const revision of revisions) {
        assert.ok(versionIds.has(revision), `seed ${seed}: accepted revision ${revision} was lost on ${device.deviceId}`);
      }
    }
  }

  // 3. Every op was delivered once, per-device seq stays contiguous after every restart, and no
  //    remote DELETE was ever attempted.
  const union = new Set();
  for (const device of world.devices) {
    const ops = device.store.ownOps().slice().sort((left, right) => left.seq - right.seq);
    ops.forEach((op, index) => {
      assert.equal(op.seq, index + 1, `seed ${seed}: ${device.deviceId} seq is not contiguous`);
      assert.equal(union.has(op.opId), false, `seed ${seed}: duplicate opId ${op.opId}`);
      union.add(op.opId);
    });
  }
  assert.equal(world.devices[0].engine.state().appliedOps, union.size, `seed ${seed}: an op is missing`);
  assert.equal(hasNoDeleteRequests(world), true, `seed ${seed}: a DELETE request was attempted`);

  for (const device of world.devices) device.engine.stop();
  const list = services[0].list();
  const conflicts = services[0].conflicts();
  return {
    seed,
    ops: union.size,
    accepted: [...accepted.values()].reduce((sum, revisions) => sum + revisions.size, 0),
    notes: list.length,
    conflicts: conflicts.length,
    requests: world.mock.requestCount(),
  };
}

test('S3-10 3 devices converge over 200 fixed seeds with random notes, conflicts, resolves, deletes and faults', async () => {
  const only = process.env.S3_10_SEED === undefined ? null : Number(process.env.S3_10_SEED);
  if (only !== null) {
    assert.ok(Number.isSafeInteger(only) && only >= 1, 'S3_10_SEED must be a positive integer');
  }
  const seeds = only === null ? [...S3_10_SEEDS] : [only];
  const summaries = [];
  for (const seed of seeds) {
    try {
      summaries.push(await runSeed(seed));
    } catch (error) {
      throw new Error(`S3-10 seed ${seed} failed: ${error.message}`, { cause: error });
    }
  }
  const totalOps = summaries.reduce((sum, summary) => sum + summary.ops, 0);
  const totalAccepted = summaries.reduce((sum, summary) => sum + summary.accepted, 0);
  const totalRequests = summaries.reduce((sum, summary) => sum + summary.requests, 0);
  const conflictSeeds = summaries.filter((summary) => summary.conflicts > 0).length;
  console.log(`S3-10 SEEDS ${JSON.stringify(seeds)}`);
  console.log(`S3-10 seeds=${seeds[0]}..${seeds.at(-1)} count=${seeds.length} ops=${totalOps} accepted=${totalAccepted} requests=${totalRequests} conflictSeeds=${conflictSeeds}`);
  assert.equal(summaries.length, seeds.length);
  for (const summary of summaries) assert.ok(summary.accepted > 0, `seed ${summary.seed} accepted no write`);
});
