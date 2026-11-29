// S1-02 hybrid logical clock: monotonicity, receive ahead/behind/equal, skew clamping and the
// (hlc, deviceId, seq) total order.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HybridClock, compareHlc, compareByOrder, isHlc, HlcError,
} from '../src/hlc.mjs';
import { DEVICE_A, DEVICE_B, throwsCode } from '../support/helpers.mjs';

function fixedClock(wall = 1000) {
  return new HybridClock({ now: () => wall });
}

function stampOf(hlc) {
  return { wall: hlc.wall, counter: hlc.counter };
}

test('S1-02 tick is strictly monotonic when the wall clock does not advance', () => {
  const clock = fixedClock(1000);
  assert.deepEqual(clock.tick(), { wall: 1000, counter: 0 });
  assert.deepEqual(clock.tick(), { wall: 1000, counter: 1 });
  assert.deepEqual(clock.tick(), { wall: 1000, counter: 2 });
  assert.deepEqual(clock.peek(), { wall: 1000, counter: 2 });
  assert.equal(clock.tick().counter, 3);
});

test('S1-02 tick follows the wall clock forward and remains monotonic when it jumps backwards', () => {
  const times = [1000, 1005, 1004];
  let index = 0;
  const clock = new HybridClock({ now: () => times[Math.min(index++, times.length - 1)] });
  assert.deepEqual(clock.tick(), { wall: 1000, counter: 0 });
  assert.deepEqual(clock.tick(), { wall: 1005, counter: 0 });
  // The injected wall moved backwards (1004); the HLC must not.
  assert.deepEqual(clock.tick(), { wall: 1005, counter: 1 });
  assert.deepEqual(clock.tick(), { wall: 1005, counter: 2 });
});

test('S1-02 receive ahead jumps to the remote wall and stays above both stamps', () => {
  const clock = fixedClock(1000);
  const first = clock.tick();
  const merged = clock.receive({ wall: 2000, counter: 3 });
  assert.deepEqual(stampOf(merged), { wall: 2000, counter: 4 });
  assert.equal(clock.lastReceiveClamped, false);
  assert.ok(compareHlc(merged, first) > 0);
  assert.ok(compareHlc(merged, { wall: 2000, counter: 3 }) > 0);
});

test('S1-02 receive behind keeps the local wall and increments the local counter', () => {
  const clock = fixedClock(1000);
  clock.receive({ wall: 2000, counter: 3 });
  const behind = clock.receive({ wall: 1500, counter: 9 });
  assert.deepEqual(stampOf(behind), { wall: 2000, counter: 5 });
  assert.ok(compareHlc(behind, { wall: 2000, counter: 3 }) > 0);
});

test('S1-02 receive on an equal wall takes max(counter) + 1', () => {
  const clock = fixedClock(1000);
  clock.tick();
  clock.receive({ wall: 2000, counter: 3 });
  const equal = clock.receive({ wall: 2000, counter: 2 });
  assert.deepEqual(stampOf(equal), { wall: 2000, counter: 5 });
  const equalHigh = clock.receive({ wall: 2000, counter: 10 });
  assert.deepEqual(stampOf(equalHigh), { wall: 2000, counter: 11 });
});

test('S1-02 a remote clock far ahead is clamped to local wall + maxSkewMs and cannot poison the clock', () => {
  const clock = new HybridClock({ now: () => 1000, maxSkewMs: 500 });
  clock.tick();
  const merged = clock.receive({ wall: 10_000_000, counter: 7 });
  assert.equal(merged.wall, 1500);
  assert.equal(merged.counter, 8);
  assert.equal(clock.lastReceiveClamped, true);
  // The next local event is still on the clamped wall and strictly greater.
  assert.deepEqual(clock.tick(), { wall: 1500, counter: 9 });
  assert.deepEqual(clock.peek(), { wall: 1500, counter: 9 });
  const withinSkew = clock.receive({ wall: 1600, counter: 0 });
  assert.equal(withinSkew.wall, 1600);
  assert.equal(clock.lastReceiveClamped, false);
});

test('S1-02 receive on a fresh clock still produces a monotonic stamp', () => {
  const clock = fixedClock(1000);
  assert.deepEqual(clock.peek(), null);
  const behindWall = clock.receive({ wall: 900, counter: 4 });
  assert.deepEqual(stampOf(behindWall), { wall: 1000, counter: 0 });
  const fresh = fixedClock(1000);
  const sameWall = fresh.receive({ wall: 1000, counter: 4 });
  assert.deepEqual(stampOf(sameWall), { wall: 1000, counter: 5 });
});

test('S1-02 total order is (hlc, deviceId, seq) and deterministic', () => {
  const base = { hlc: { wall: 10, counter: 2 }, deviceId: DEVICE_A, seq: 1 };
  const laterHlc = { hlc: { wall: 11, counter: 0 }, deviceId: DEVICE_A, seq: 1 };
  const otherDevice = { hlc: { wall: 10, counter: 2 }, deviceId: DEVICE_B, seq: 1 };
  const laterSeq = { hlc: { wall: 10, counter: 2 }, deviceId: DEVICE_A, seq: 2 };
  assert.equal(compareByOrder(base, laterHlc), -1);
  assert.equal(compareByOrder(laterHlc, base), 1);
  assert.equal(compareByOrder(base, otherDevice), -1);
  assert.equal(compareByOrder(otherDevice, base), 1);
  assert.equal(compareByOrder(base, laterSeq), -1);
  assert.equal(compareByOrder(base, base), 0);
  // deviceId is compared before seq, so A/seq2 sorts before B/seq1.
  const ordered = [laterSeq, laterHlc, otherDevice, base].sort(compareByOrder);
  assert.deepEqual(ordered, [base, laterSeq, otherDevice, laterHlc]);
  assert.equal(compareHlc({ wall: 10, counter: 2 }, { wall: 10, counter: 2 }), 0);
  assert.equal(compareHlc({ wall: 10, counter: 2 }, { wall: 10, counter: 3 }), -1);
});

test('S1-02 invalid clocks, wall values and order arguments are refused', () => {
  throwsCode(() => compareHlc({ wall: -1, counter: 0 }, { wall: 0, counter: 0 }), 'HLC_INVALID');
  throwsCode(() => compareHlc({ wall: 0, counter: 0 }, null), 'HLC_INVALID');
  throwsCode(() => compareByOrder({ hlc: { wall: 0, counter: 0 } }, { hlc: { wall: 0, counter: 0 }, deviceId: DEVICE_A, seq: 1 }), 'HLC_ORDER_INVALID');
  throwsCode(() => new HybridClock({ maxSkewMs: -1 }), 'HLC_SKEW_INVALID');
  throwsCode(() => new HybridClock({ now: () => Number.NaN }).tick(), 'HLC_WALL_INVALID');
  throwsCode(() => fixedClock().receive({ wall: 1 }), 'HLC_INVALID');
  assert.equal(isHlc({ wall: 0, counter: 0 }), true);
  assert.equal(isHlc({ wall: 0 }), false);
  assert.ok(new HlcError('X', 'y') instanceof Error);
});
