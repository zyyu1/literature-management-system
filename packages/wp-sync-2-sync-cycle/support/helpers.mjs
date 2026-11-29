// Shared deterministic helpers for the WP-SYNC-2 tests. Not a test file.
//
// Everything here is pure in-memory: a manual scheduler, seeded clocks/ids, a three-device world on
// one in-memory Nutstore mock, crash-hook helpers and a write-audit checker. No real timers, no
// network, no files.
import assert from 'node:assert/strict';
import { canonicalJson } from '../../wp-sync-1-oplog-core/src/canonical.mjs';
import { LocalStore } from '../src/local-store.mjs';
import { createMockNutstore } from '../src/mock-nutstore.mjs';
import { createCredentialSource, createTransport } from '../src/transport.mjs';
import { SyncEngine } from '../src/sync-engine.mjs';

export const DEVICE_A = 'a'.repeat(32);
export const DEVICE_B = 'b'.repeat(32);
export const DEVICE_C = 'c'.repeat(32);
export const DEVICE_D = 'd'.repeat(32);
export const VAULT_ID = 'vault-s2-synthetic';
export const NOTE_1 = 'note-synthetic-1';
export const NOTE_2 = 'note-synthetic-2';
export const NOTE_3 = 'note-synthetic-3';

/** Deterministic 128-bit hex id from a number. */
export function hexId(number) {
  return Number(number).toString(16).padStart(32, '0');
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

/** Injectable random byte source for Replica/IdSource. */
export function seededBytes(seed) {
  const random = mulberry32(seed);
  return (count) => {
    const out = Buffer.alloc(count);
    for (let index = 0; index < count; index += 1) out[index] = Math.floor(random() * 256);
    return out;
  };
}

/** Injectable wall clock advancing by `step` ms per read. */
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

/** Canonical state string for exact cross-engine comparison. */
export function stateJson(engineOrReplica) {
  return canonicalJson(engineOrReplica.state());
}

/** A deterministic segment-name suffix generator unique per (seed, deviceIndex). */
export function suffixSource(seed, deviceIndex) {
  let counter = 0;
  return () => {
    counter += 1;
    const value = (seed * 100_003 + deviceIndex * 1009 + counter) >>> 0;
    return value.toString(16).padStart(8, '0').repeat(4);
  };
}

export class CrashSignal extends Error {
  constructor(step) {
    super(`CRASH_AT_${step}`);
    this.name = 'CrashSignal';
    this.code = 'SIMULATED_CRASH';
    this.step = step;
  }
}

/** Hook object that throws exactly once at `step` (and then never again). */
export function crashAt(step) {
  let armed = true;
  const hooks = {
    [step]() {
      if (!armed) return;
      armed = false;
      throw new CrashSignal(step);
    },
  };
  Object.defineProperty(hooks, 'armed', { get: () => armed });
  return hooks;
}

/**
 * A tiny deterministic scheduler. `advance(ms)` runs every due callback in time order; callers then
 * await engine.settle() so the async cycle started by a callback finishes before the next step.
 */
export class ManualScheduler {
  #tasks = new Map();
  #nextId = 1;

  constructor(start = 0) {
    this.time = start;
  }

  now() {
    return this.time;
  }

  setTimeout(callback, delay) {
    if (typeof callback !== 'function') throw new TypeError('setTimeout needs a callback');
    if (!Number.isSafeInteger(delay) || delay < 0) throw new TypeError('setTimeout needs a non-negative integer delay');
    const id = this.#nextId;
    this.#nextId += 1;
    this.#tasks.set(id, { at: this.time + delay, callback });
    return id;
  }

  clearTimeout(id) {
    this.#tasks.delete(id);
  }

  pendingDelays() {
    return [...this.#tasks.values()].map((task) => task.at - this.time).sort((left, right) => left - right);
  }

  pendingCount() {
    return this.#tasks.size;
  }

  async advance(ms) {
    if (!Number.isSafeInteger(ms) || ms < 0) throw new TypeError('advance needs a non-negative integer');
    const target = this.time + ms;
    for (let guard = 0; guard < 10000; guard += 1) {
      const due = [...this.#tasks.entries()]
        .filter(([, task]) => task.at <= target)
        .sort((left, right) => left[1].at - right[1].at || left[0] - right[0]);
      if (due.length === 0) break;
      const [id, task] = due[0];
      this.#tasks.delete(id);
      this.time = task.at;
      await task.callback();
    }
    this.time = target;
  }
}

/**
 * Build one in-memory world: one Nutstore mock authenticated per device, and for each device a local
 * store, credential source, transport, manual scheduler, captured logger and a SyncEngine.
 *
 * @param {object} [options]
 * @param {string[]} [options.deviceIds]
 * @param {string} [options.vaultId]
 * @param {number|Function} [options.visibilityDelay]
 * @param {object|null} [options.faults]
 * @param {number} [options.seed]
 * @param {(deviceId: string, index: number) => object} [options.hooksFor]
 * @param {(deviceId: string, index: number) => object} [options.engineOptions]
 */
export function makeWorld({
  deviceIds = [DEVICE_A, DEVICE_B, DEVICE_C],
  vaultId = VAULT_ID,
  visibilityDelay = 0,
  faults = null,
  seed = 1,
  hooksFor = () => ({}),
  engineOptions = () => ({}),
} = {}) {
  const secrets = {};
  const mockDevices = {};
  deviceIds.forEach((deviceId, index) => {
    secrets[deviceId] = `synthetic-credential-${deviceId.slice(0, 4)}-${index}-${seed}`;
    mockDevices[deviceId] = secrets[deviceId];
  });
  const mock = createMockNutstore({ vaultId, devices: mockDevices, visibilityDelay, faults });
  const devices = deviceIds.map((deviceId, index) => {
    const store = new LocalStore({ deviceId, vaultId });
    const scheduler = new ManualScheduler(1_000 + index * 10);
    const credentials = createCredentialSource(() => secrets[deviceId]);
    const transport = createTransport({ webdav: mock, credentials, deviceId });
    const logs = [];
    const logger = (entry) => logs.push(entry);
    const hooks = hooksFor(deviceId, index) ?? {};
    const engine = new SyncEngine({
      deviceId,
      vaultId,
      displayName: `Synthetic device ${index + 1}`,
      store,
      transport,
      credentials,
      scheduler,
      now: wallClock(1_700_000_000_000 + index * 1_000),
      randomBytes: seededBytes(seed * 101 + index),
      segmentNameSuffix: suffixSource(seed, index),
      hooks,
      logger,
      ...engineOptions(deviceId, index),
    });
    return {
      deviceId, index, secret: secrets[deviceId], store, scheduler, credentials, transport, logger, logs, hooks, engine,
    };
  });
  return {
    vaultId,
    mock,
    devices,
    secrets,
    device(index) {
      return devices[index];
    },
    byId(deviceId) {
      return devices.find((device) => device.deviceId === deviceId);
    },
    async settle() {
      await Promise.all(devices.map((device) => device.engine.settle()));
    },
    async advance(ms) {
      await Promise.all(devices.map((device) => device.scheduler.advance(ms)));
      await this.settle();
    },
    async syncAll(reason = 'manual') {
      for (const device of devices) await device.engine.syncNow({ reason });
      await this.settle();
    },
    newEngine(index, extra = {}) {
      const device = devices[index];
      const engine = new SyncEngine({
        deviceId: device.deviceId,
        vaultId,
        displayName: `Synthetic device ${index + 1}`,
        store: device.store,
        transport: device.transport,
        credentials: device.credentials,
        scheduler: device.scheduler,
        now: wallClock(1_700_000_000_000 + index * 1_000),
        randomBytes: seededBytes(seed * 211 + index + 17),
        segmentNameSuffix: suffixSource(seed + 7, index),
        hooks: {},
        logger: (entry) => device.logs.push(entry),
        ...extra,
      });
      device.engine = engine;
      return engine;
    },
  };
}

/** Await a promise expected to reject, returning the error. */
export async function rejection(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  assert.fail('expected the operation to reject');
}

/** Every request record whose caller is one of the world's devices. */
export function engineRequests(mock, deviceIds) {
  const ids = new Set(deviceIds);
  return mock.requests().filter((record) => ids.has(record.caller));
}

/**
 * Check the single-writer rule on the recorded mock requests: a device may write only
 * `vault.json` (once, create-only), the `devices/` collection and its own subtree.
 * Returns a list of human-readable violations; empty means clean.
 */
export function writeScopeViolations(world) {
  const root = `/LMS/${world.vaultId}`;
  const own = new Map(world.devices.map((device) => [device.deviceId, device]));
  const violations = [];
  for (const record of world.mock.requests()) {
    if (record.method !== 'PUT' && record.method !== 'MKCOL') continue;
    if (!own.has(record.caller)) continue;
    const allowed = new Set([
      '/LMS',
      root,
      `${root}/devices`,
      `${root}/devices/${record.caller}`,
      `${root}/devices/${record.caller}/ops`,
      `${root}/vault.json`,
      `${root}/devices/${record.caller}/device.json`,
    ]);
    if (allowed.has(record.path)) continue;
    if (record.path.startsWith(`${root}/devices/${record.caller}/`)) continue;
    violations.push(`${record.method} ${record.path} by ${record.caller}`);
  }
  return violations;
}

/** Scan a JSON-serialisable artifact for any of the world's synthetic credentials. */
export function findCredentials(value, world) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, (key, item) => item);
  return Object.entries(world.secrets)
    .filter(([, secret]) => text.includes(secret))
    .map(([deviceId]) => deviceId);
}
