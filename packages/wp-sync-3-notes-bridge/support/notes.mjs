// WP-SYNC-3 test support (not a test file).
//
// Everything here is pure in-memory plus the frozen WP-02 fixture (read-only): a deterministic world is
// the WP-SYNC-2 `makeWorld` helper (imported, never copied), note-domain tuple/field factories, the
// service wiring and two assertion helpers (dedicated error codes and a canonical service snapshot).
// The tests import WP-SYNC-2 test support read-only by relative path; nothing in this file adds state
// beyond the world it is given.
import assert from 'node:assert/strict';
import { canonicalJson } from '../../wp-sync-1-oplog-core/src/canonical.mjs';
import { NOTE_KEYS } from '../../wp-02-project-paper-read/src/catalog.mjs';
import { NoteService } from '../src/note-service.mjs';
import { loadFrozenCatalog, paperMetadataFor } from '../src/export.mjs';

export {
  DEVICE_A, DEVICE_B, DEVICE_C, DEVICE_D, VAULT_ID, NOTE_1, NOTE_2, NOTE_3,
  makeWorld, mulberry32, shuffle, stateJson, hexId, wallClock, seededBytes, suffixSource,
  CrashSignal, crashAt, ManualScheduler, rejection, writeScopeViolations, engineRequests,
  findCredentials,
} from '../../wp-sync-2-sync-cycle/support/helpers.mjs';

/** The one canonical paper of the frozen WP-02 fixture that carries an initial note. */
export const FIXTURE_TUPLE = Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XFAKE001']);

/** Every canonical paper of the frozen WP-02 fixture (the owner scope is the fixture ownerId). */
export const FIXTURE_PAPERS = Object.freeze([
  Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XFAKE001']),
  Object.freeze(['owner_synth_001', 'group', 'fakeLib02', 'XFAKE001']),
  Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XFAKE002']),
  Object.freeze(['owner_synth_foreign', 'user', 'fakeLibForeign', 'XFOREIGN1']),
]);

/** A deterministic synthetic paper tuple that is valid but not in the frozen fixture. */
export function tupleFor(index) {
  return ['owner_synth_001', 'user', 'fakeLib01', `X${String(index).padStart(6, '0')}`];
}

/** The five WP-04 fields with `marker` embedded in every one of them. */
export function fieldsFor(marker = 'v') {
  const fields = {};
  for (const key of NOTE_KEYS) fields[key] = `${marker}:${key}`;
  return fields;
}

/** The five WP-04 fields with a patch applied (the patch is not validated here). */
export function fieldsWith(marker, patch = {}) {
  return { ...fieldsFor(marker), ...patch };
}

/** A NoteService over one device of a world. */
export function serviceFor(world, index = 0, options = {}) {
  return new NoteService({ engine: world.devices[index].engine, ...options });
}

/** One service per device. */
export function servicesFor(world, options = {}) {
  return world.devices.map((device) => new NoteService({ engine: device.engine, ...options }));
}

/**
 * Replace the engine of a device (a simulated restart) and return a fresh service over it. The old
 * engine is stopped first: a crashed process loses its debounce/timer/retry callbacks, so nothing of
 * the abandoned engine may run on the shared scheduler afterwards.
 */
export function restartService(world, index, engineOptions = {}) {
  world.devices[index].engine.stop();
  world.newEngine(index, engineOptions);
  return new NoteService({ engine: world.devices[index].engine });
}

let fixtureCatalogCache = null;

/** The frozen WP-02 catalog (loaded once). Read-only. */
export function fixtureCatalog() {
  if (fixtureCatalogCache === null) fixtureCatalogCache = loadFrozenCatalog();
  return fixtureCatalogCache;
}

/** Immutable WP-02 metadata for one fixture tuple. */
export function fixtureMetadata(tuple) {
  return paperMetadataFor(fixtureCatalog(), tuple);
}

/** Run `fn`, expect it to throw, and return the dedicated code. */
export function codeOf(fn) {
  try {
    fn();
  } catch (error) {
    return typeof error.code === 'string' ? error.code : error.name;
  }
  assert.fail('expected the call to throw');
}

/** Run `fn`, expect it to throw with exactly `code`, and return the error. */
export function assertCode(fn, code) {
  try {
    fn();
  } catch (error) {
    assert.equal(error.code, code, `expected ${code}, got ${error.code}: ${error.message}`);
    return error;
  }
  assert.fail(`expected ${code} but the call did not throw`);
}

/**
 * Canonical snapshot of everything the note service exposes for a set of tuples: list(), conflicts()
 * and read() for every tuple. Two services with the same snapshot are indistinguishable to callers.
 */
export function serviceSnapshot(service, tuples) {
  const reads = {};
  for (const tuple of tuples) reads[tuple.join('\u0001')] = service.read(tuple);
  return canonicalJson({
    deviceId: service.deviceId,
    list: service.list(),
    conflicts: service.conflicts(),
    reads,
  });
}

/** Canonical snapshot without the deviceId (for cross-device equality). */
export function sharedSnapshot(service, tuples) {
  const reads = {};
  for (const tuple of tuples) reads[tuple.join('\u0001')] = service.read(tuple);
  return canonicalJson({ list: service.list(), conflicts: service.conflicts(), reads });
}

/** Assert two services expose exactly the same read/list/conflicts state. */
export function assertSameState(left, right, tuples, message = 'services diverged') {
  assert.equal(sharedSnapshot(right, tuples), sharedSnapshot(left, tuples), message);
}

/** Sync one device, retrying the transient WP-SYNC-2 faults deterministically. */
export async function syncDevice(world, index, attempts = 12) {
  const device = world.devices[index];
  let lastError = null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await device.engine.syncNow({ reason: 'manual' });
      await device.engine.settle();
      return true;
    } catch (error) {
      lastError = error;
      world.mock.tick(2);
      await device.engine.settle();
    }
  }
  throw new Error(`device ${index} could not sync: ${lastError?.code ?? lastError}`);
}

/** Sync every device in a fixed order, `passes` times, with deterministic visibility ticks. */
export async function syncAll(world, passes = 2, attempts = 12) {
  for (let pass = 0; pass < passes; pass += 1) {
    for (let index = 0; index < world.devices.length; index += 1) {
      await syncDevice(world, index, attempts);
    }
    world.mock.tick(2);
  }
  await world.settle();
}

/** Turn every fault and visibility delay off, then sync each device until nothing changes. */
export async function quiesce(world, passes = 3) {
  world.mock.clearFaults();
  world.mock.setVisibilityDelay(0);
  world.mock.tick(10);
  for (let pass = 0; pass < passes; pass += 1) {
    for (let index = 0; index < world.devices.length; index += 1) {
      const device = world.devices[index];
      try {
        await device.engine.syncNow({ reason: 'quiesce' });
      } catch (error) {
        throw new Error(`quiesce sync failed on device ${index}: ${error.code ?? error.message}`);
      }
      await device.engine.settle();
    }
  }
}

/**
 * Seed a retained conflict on two devices: A creates and both devices sync, then A and B edit the
 * same revision without syncing in between, and both devices sync the two competing edits.
 */
export async function createConflict(world, services, tuple, { base = 'base', left = 'left', right = 'right' } = {}) {
  const created = services[0].write(tuple, fieldsFor(base), { create: true });
  await syncAll(world);
  services[0].write(tuple, fieldsFor(left), { ifRevision: created.revision });
  services[1].write(tuple, fieldsFor(right), { ifRevision: created.revision });
  await syncAll(world);
  return created;
}

/** Number of own ops and applied ops of one device. */
export function opCounts(world, index) {
  return {
    own: world.devices[index].store.ownOps().length,
    applied: world.devices[index].engine.state().appliedOps,
  };
}

/** Every request record whose caller is one of the world's devices. */
export function requestMethods(world) {
  return world.devices.flatMap((device) => device.logs
    .filter((entry) => entry.event === 'request')
    .map((entry) => entry.method));
}

/** True when no DELETE request was ever observed (remote deletion stays disabled, LIM-P0S-4). */
export function hasNoDeleteRequests(world) {
  const records = typeof world.mock.requests === 'function' ? world.mock.requests() : [];
  return records.every((record) => record.method !== 'DELETE') && world.mock.deleteAttempts === 0;
}
