// Hybrid logical clock for WP-SYNC-1.
//
// The wall clock is injected (`now`), so every test is deterministic. `tick()` stamps a local event
// and `receive(remote)` merges a remote stamp; both keep the local clock strictly monotonically
// increasing even when the wall clock jumps backwards. A remote clock that is ahead by more than
// `maxSkewMs` is clamped to local wall + maxSkewMs so one bad clock cannot poison every device
// forever.
//
// Total order for ops/versions is (hlc.wall, hlc.counter, deviceId, seq), implemented by
// compareByOrder().
export const DEFAULT_MAX_SKEW_MS = 5 * 60 * 1000;

export class HlcError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.name = 'HlcError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new HlcError(code, message);
}

function assertCounter(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    fail('HLC_INVALID', `${label} must be a non-negative safe integer`);
  }
  return value;
}

export function assertHlc(value, label = 'hlc') {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    fail('HLC_INVALID', `${label} must be an object {wall, counter}`);
  }
  const keys = Object.keys(value);
  if (keys.length !== 2 || !Object.hasOwn(value, 'wall') || !Object.hasOwn(value, 'counter')) {
    fail('HLC_INVALID', `${label} must contain exactly wall and counter`);
  }
  if (!Number.isSafeInteger(value.wall) || value.wall < 0) {
    fail('HLC_INVALID', `${label}.wall must be a non-negative safe integer`);
  }
  assertCounter(value.counter, `${label}.counter`);
  return value;
}

export function isHlc(value) {
  try {
    assertHlc(value);
    return true;
  } catch {
    return false;
  }
}

/** Compare two hybrid logical stamps. Returns -1, 0 or 1. */
export function compareHlc(left, right) {
  assertHlc(left, 'left hlc');
  assertHlc(right, 'right hlc');
  if (left.wall !== right.wall) return left.wall < right.wall ? -1 : 1;
  if (left.counter !== right.counter) return left.counter < right.counter ? -1 : 1;
  return 0;
}

function compareStrings(left, right) {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

/**
 * Total order for ops: (hlc, deviceId, seq). The argument may be an op itself or any object with
 * {hlc, deviceId, seq}. The result is a strict total order and independent of arrival order.
 */
export function compareByOrder(left, right) {
  if (left === null || typeof left !== 'object' || right === null || typeof right !== 'object') {
    fail('HLC_ORDER_INVALID', 'ordered values must be objects');
  }
  const byHlc = compareHlc(left.hlc, right.hlc);
  if (byHlc !== 0) return byHlc;
  if (typeof left.deviceId !== 'string' || typeof right.deviceId !== 'string') {
    fail('HLC_ORDER_INVALID', 'ordered values need a string deviceId');
  }
  const byDevice = compareStrings(left.deviceId, right.deviceId);
  if (byDevice !== 0) return byDevice;
  if (!Number.isSafeInteger(left.seq) || !Number.isSafeInteger(right.seq)) {
    fail('HLC_ORDER_INVALID', 'ordered values need an integer seq');
  }
  return left.seq === right.seq ? 0 : left.seq < right.seq ? -1 : 1;
}

function readWall(now) {
  const value = Number(now());
  if (!Number.isFinite(value)) fail('HLC_WALL_INVALID', 'injected wall clock did not return a finite number');
  return Math.max(0, Math.floor(value));
}

export class HybridClock {
  /**
   * @param {object} [options]
   * @param {() => number} [options.now] wall clock in milliseconds
   * @param {number} [options.maxSkewMs] maximum tolerated remote lead, default five minutes
   * @param {number|null} [options.wall] optional initial wall value
   * @param {number} [options.counter] optional initial counter value
   */
  constructor({ now = () => Date.now(), maxSkewMs = DEFAULT_MAX_SKEW_MS, wall = null, counter = 0 } = {}) {
    if (typeof now !== 'function') fail('HLC_WALL_INVALID', 'now must be a function');
    if (!Number.isSafeInteger(maxSkewMs) || maxSkewMs < 0) {
      fail('HLC_SKEW_INVALID', 'maxSkewMs must be a non-negative safe integer');
    }
    this.now = now;
    this.maxSkewMs = maxSkewMs;
    this.wall = wall === null ? null : assertCounter(wall, 'initial wall');
    this.counter = assertCounter(counter, 'initial counter');
    /** True when the most recent receive() had to clamp a remote wall beyond maxSkewMs. */
    this.lastReceiveClamped = false;
  }

  /** Current stamp without advancing the clock. */
  peek() {
    return this.wall === null ? null : { wall: this.wall, counter: this.counter };
  }

  /** Stamp a local event. Strictly greater than every previously returned stamp. */
  tick() {
    const physical = readWall(this.now);
    const wall = this.wall === null ? physical : Math.max(physical, this.wall);
    this.counter = wall === this.wall ? this.counter + 1 : 0;
    this.wall = wall;
    if (!Number.isSafeInteger(this.counter)) fail('HLC_OVERFLOW', 'counter overflow');
    return { wall, counter: this.counter };
  }

  /**
   * Merge a remote stamp. The result is strictly greater than both the previous local stamp and the
   * supplied remote stamp (after skew clamping) and becomes the new local stamp.
   */
  receive(remote) {
    assertHlc(remote, 'remote hlc');
    const physical = readWall(this.now);
    const localWall = this.wall === null ? physical : Math.max(physical, this.wall);
    let remoteWall = remote.wall;
    let clamped = false;
    const skewLimit = localWall + this.maxSkewMs;
    if (remoteWall > skewLimit) {
      remoteWall = skewLimit;
      clamped = true;
    }
    const wall = Math.max(localWall, remoteWall);
    let counter;
    if (this.wall === null) {
      counter = wall === remoteWall ? remote.counter + 1 : 0;
    } else if (wall === this.wall && wall === remoteWall) {
      counter = Math.max(this.counter, remote.counter) + 1;
    } else if (wall === this.wall) {
      counter = this.counter + 1;
    } else if (wall === remoteWall) {
      counter = remote.counter + 1;
    } else {
      counter = 0;
    }
    this.wall = wall;
    this.counter = counter;
    if (!Number.isSafeInteger(this.counter)) fail('HLC_OVERFLOW', 'counter overflow');
    this.lastReceiveClamped = clamped;
    return { wall, counter };
  }
}
