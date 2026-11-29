// Shared deterministic helpers for the WP-SYNC-1 tests. Not a test file.
import assert from 'node:assert/strict';
import { canonicalJson } from '../src/canonical.mjs';
import { buildOp } from '../src/op.mjs';

export const DEVICE_A = 'a'.repeat(32);
export const DEVICE_B = 'b'.repeat(32);
export const DEVICE_C = 'c'.repeat(32);
export const NOTE = 'note-synthetic-1';

let opCounter = 0;

/** Deterministic 128-bit hex id. */
export function hexId(number) {
  return Number(number).toString(16).padStart(32, '0');
}

/** Fresh deterministic opId for graph-level tests. */
export function nextOpId() {
  opCounter += 1;
  return hexId(0x1000 + opCounter);
}

/** Build an op with graph-test defaults; body defaults to a small whole-note object. */
export function makeOp(overrides = {}) {
  const {
    opId = nextOpId(),
    deviceId = DEVICE_A,
    seq = 1,
    hlc = { wall: 1000, counter: 0 },
    kind = 'create',
    noteId = NOTE,
    parents = [],
    body,
    choice,
  } = overrides;
  const effectiveBody = body === undefined
    ? (kind === 'delete' ? null : { title: 'synthetic note', text: 'body' })
    : body;
  return buildOp({
    opId, deviceId, seq, hlc, kind, noteId, parents, body: effectiveBody, choice,
  });
}

/** Assert that a function throws an error carrying exactly `code`. */
export function throwsCode(fn, code, label = '') {
  return assert.throws(fn, (error) => {
    assert.equal(error.code, code, `${label} expected ${code}, got ${error.code}: ${error.message}`);
    return true;
  });
}

/** mulberry32 PRNG: deterministic uint32 floats in [0, 1). */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Injectable random byte source for IdSource/Replica. */
export function seededBytes(seed) {
  const random = mulberry32(seed);
  return (count) => {
    const out = Buffer.alloc(count);
    for (let index = 0; index < count; index += 1) out[index] = Math.floor(random() * 256);
    return out;
  };
}

/** Injectible wall clock that advances by `step` ms per read. */
export function wallClock(start = 1_700_000_000_000, step = 1) {
  let current = start;
  return () => {
    const value = current;
    current += step;
    return value;
  };
}

/** Seeded Fisher-Yates shuffle returning a new array. */
export function shuffle(items, random) {
  const out = [...items];
  for (let index = out.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [out[index], out[swap]] = [out[swap], out[index]];
  }
  return out;
}

/** Canonical state string for exact cross-replica comparison. */
export function stateJson(replica) {
  return canonicalJson(replica.state());
}

/** Deliver a built segment to a replica. */
export function deliver(target, segment) {
  return target.ingestSegment(segment.deviceId, segment.bytes, segment.entry);
}

/** Note snapshot from a replica state (or undefined). */
export function noteState(replica, noteId) {
  return replica.state().notes.find((note) => note.noteId === noteId);
}
