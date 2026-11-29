// S2-07 trigger front-end: save debounce, timer, manual, single-flight, coalescing, offline queue
// with capped backoff, and nothing running after stop().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, DEVICE_A, rejection } from '../support/helpers.mjs';

async function bootstrapAndSync(world) {
  await world.device(0).engine.bootstrap();
  await world.device(0).engine.syncNow();
}

function headPath(world) {
  return `/LMS/${world.vaultId}/devices/${DEVICE_A}/HEAD.json`;
}

test('S2-07 save triggers are debounced and many rapid saves coalesce into one cycle', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A], engineOptions: () => ({ debounceMs: 120 }) });
  const device = world.device(0);
  await bootstrapAndSync(world);
  const engine = device.engine;
  const cyclesBefore = engine.status().cycles;
  engine.createNote({ noteId: 'note-save', body: { title: 'save' } });
  for (let index = 0; index < 6; index += 1) engine.notifySave();
  assert.deepEqual(device.scheduler.pendingDelays(), [120], 'one debounce timer, not six');

  await device.scheduler.advance(119);
  await engine.settle();
  assert.equal(engine.status().cycles, cyclesBefore, 'nothing runs before the debounce elapses');

  await device.scheduler.advance(1);
  await engine.settle();
  assert.equal(engine.status().cycles, cyclesBefore + 1);
  assert.equal(engine.store.unlistedSegments().length, 0);
  assert.equal(engine.state().appliedOps, 1);
  const head = JSON.parse(world.mock.rawBytes(headPath(world)).toString());
  assert.equal(head.lastSeq, 1);
});

test('S2-07 the timer fires on the injected scheduler and stops cleanly', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const device = world.device(0);
  await bootstrapAndSync(world);
  const engine = device.engine;
  const cyclesBefore = engine.status().cycles;

  engine.startTimer(1000);
  assert.deepEqual(device.scheduler.pendingDelays(), [1000]);
  await device.scheduler.advance(1000);
  await engine.settle();
  assert.equal(engine.status().cycles, cyclesBefore + 1);

  await device.scheduler.advance(2500);
  await engine.settle();
  assert.equal(engine.status().cycles, cyclesBefore + 3, 'timers fired at +2s and +3s');
  engine.stopTimer();
  await device.scheduler.advance(10_000);
  await engine.settle();
  assert.equal(engine.status().cycles, cyclesBefore + 3);
  assert.equal(device.scheduler.pendingCount(), 0);
});

test('S2-07 save and timer due together coalesce into one follow-up cycle', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A], engineOptions: () => ({ debounceMs: 100 }) });
  const device = world.device(0);
  await bootstrapAndSync(world);
  const engine = device.engine;
  const cyclesBefore = engine.status().cycles;
  engine.startTimer(100);
  engine.notifySave();
  await device.scheduler.advance(100);
  await engine.settle();
  assert.equal(engine.status().cycles, cyclesBefore + 2, 'one cycle plus exactly one coalesced follow-up');
});

test('S2-07 manual syncNow is single-flight and coalesces concurrent calls', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const device = world.device(0);
  await bootstrapAndSync(world);
  const engine = device.engine;
  const cyclesBefore = engine.status().cycles;

  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let entered = false;
  device.hooks['before-pull'] = async () => {
    if (entered) return;
    entered = true;
    await gate;
  };

  const first = engine.syncNow({ reason: 'manual' });
  for (let spin = 0; spin < 100 && !entered; spin += 1) await Promise.resolve();
  assert.equal(entered, true, 'the first cycle reached the gate');
  const concurrent = [];
  for (let index = 0; index < 5; index += 1) concurrent.push(engine.syncNow({ reason: 'manual' }));
  assert.ok(concurrent.every((promise) => promise === first), 'concurrent triggers share the running cycle');
  release();
  await Promise.all([first, ...concurrent]);
  await engine.settle();

  assert.equal(engine.status().cycles, cyclesBefore + 2, 'exactly one follow-up cycle');
});

test('S2-07 offline transport failure keeps the ops queued and retries with capped backoff', async () => {
  const world = makeWorld({
    deviceIds: [DEVICE_A],
    engineOptions: () => ({ retryBaseMs: 100, retryMaxMs: 500 }),
  });
  const device = world.device(0);
  await bootstrapAndSync(world);
  const engine = device.engine;
  engine.createNote({ noteId: 'note-offline', body: { title: 'offline' } });
  const cyclesBefore = engine.status().cycles;

  world.mock.setFaults({ seed: 7, probability: { transient: 1 } });
  const error = await rejection(engine.syncNow());
  assert.equal(error.code, 'TRANSPORT_HTTP_5XX');
  assert.equal(engine.store.unlistedSegments().length, 1, 'the op is durable in a built segment');
  assert.equal(engine.store.ownOps().length, 1);
  assert.deepEqual(engine.status().backoffHistory, [100]);
  assert.deepEqual(device.scheduler.pendingDelays(), [100]);

  for (const expected of [200, 400, 500, 500]) {
    await device.scheduler.advance(device.scheduler.pendingDelays()[0]);
    await engine.settle();
    assert.equal(engine.status().backoffHistory.at(-1), expected);
  }
  const delays = engine.status().backoffHistory;
  assert.deepEqual(delays, [100, 200, 400, 500, 500]);
  assert.equal(engine.status().cycles, cyclesBefore + 5);
  assert.equal(engine.state().appliedOps, 1, 'the local op is never lost');
  assert.equal(engine.store.unlistedSegments().length, 1, 'nothing is listed while offline');

  // Faults off: the next scheduled retry publishes the queued op and resets the backoff.
  world.mock.clearFaults();
  await device.scheduler.advance(device.scheduler.pendingDelays()[0]);
  await engine.settle();
  assert.equal(engine.store.unlistedSegments().length, 0);
  assert.equal(engine.status().retryAttempt, 0);
  assert.equal(engine.status().nextRetryAt, null);
  const head = JSON.parse(world.mock.rawBytes(headPath(world)).toString());
  assert.equal(head.lastSeq, 1);
  assert.equal(engine.state().appliedOps, 1);
});

test('S2-07 nothing runs after stop(), including scheduled debounce, timer and in-flight follow-ups', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const device = world.device(0);
  await bootstrapAndSync(world);
  const engine = device.engine;
  engine.notifySave();
  engine.startTimer(100);
  const requestsBefore = world.mock.requestCount();
  const cyclesBefore = engine.status().cycles;

  engine.stop();
  await device.scheduler.advance(60_000);
  await engine.settle();
  assert.equal(world.mock.requestCount(), requestsBefore);
  assert.equal(engine.status().cycles, cyclesBefore);
  assert.equal(device.scheduler.pendingCount(), 0);
  assert.equal(engine.status().state, 'STOPPED');
  const skipped = await engine.syncNow();
  assert.deepEqual(skipped, { status: 'STOPPED', skipped: true });
  assert.equal(world.mock.requestCount(), requestsBefore);

  // A cycle that was already running finishes, but it schedules nothing else.
  const world2 = makeWorld({ deviceIds: [DEVICE_A] });
  const device2 = world2.device(0);
  await bootstrapAndSync(world2);
  const engine2 = device2.engine;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  device2.hooks['before-pull'] = async () => { await gate; };
  const running = engine2.syncNow();
  for (let spin = 0; spin < 100; spin += 1) {
    if (device2.engine.status().running) break;
    await Promise.resolve();
  }
  engine2.stop();
  release();
  await running;
  await engine2.settle();
  const countAfterStop = world2.mock.requestCount();
  await device2.scheduler.advance(60_000);
  await engine2.settle();
  assert.equal(world2.mock.requestCount(), countAfterStop);
  assert.equal(engine2.status().state, 'STOPPED');
});
