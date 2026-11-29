// In-memory WebDAV mock with the Nutstore profile and seeded fault injection (WP-SYNC-2, DESIGN §2/§3).
//
// The mock is a pure data structure plus a request dispatcher. It records EVERY request it sees
// (method, path, conditional headers, caller, status) so the tests can audit what the engine did, and
// it never stores a plaintext credential: registered secrets are kept as SHA-256 fingerprints.
//
// Nutstore profile implemented here (normative, matches the live runs A109/A113/A114/A118/A119):
//   * MKCOL needs an existing parent, otherwise 409; MKCOL on an existing collection -> 405;
//   * PUT returns NO ETag; GET returns an ETag;
//   * If-None-Match: * is IGNORED (a create may overwrite);
//   * If-Match is enforced for sequential requests (stale -> 412); a deliberately opened lost-update
//     window lets two concurrent conditional PUTs both succeed to model the live lost-update case;
//   * eventual visibility: a configurable delay (in mock ticks) during which PROPFIND/GET of another
//     device's new files returns the old view;
//   * 401 with a revoked or wrong credential;
//   * PROPFIND Depth 1 lists child names only;
//   * DELETE is always refused and counted as an audit failure.
//
// Fault hooks (§3), seeded and deterministic: lost response (write applied, client gets an error),
// corrupted upload (stored bytes differ), transient 5xx, timeout, and per-device/per-file visibility
// delay. Targeted faults can be queued for one specific request.
//
// No network, no real Nutstore, no real data, no real credentials, no disk. All requests are local
// synchronous calls.
import { createHash, randomBytes as nodeRandomBytes } from 'node:crypto';

export class MockError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'MockError';
    this.code = code;
    this.details = details;
  }
}

/** Error thrown by the mock for simulated transport failures (timeout / lost response). */
export class MockTransportError extends MockError {
  constructor(code, message = 'the synthetic transport failed') {
    super(code, message);
    this.name = 'MockTransportError';
  }
}

function sha256Hex(value) {
  return createHash('sha256').update(value).digest('hex');
}

function toBuffer(bytes) {
  if (typeof bytes === 'string') return Buffer.from(bytes, 'utf8');
  if (bytes instanceof Uint8Array) return Buffer.from(bytes);
  throw new MockError('MOCK_BODY_INVALID', 'a body must be a string, Buffer or Uint8Array');
}

/** mulberry32 PRNG: deterministic uint32 floats in [0, 1). */
function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export const FAULT_KINDS = Object.freeze(['lost-response', 'corrupt', 'transient', 'timeout', 'status']);

/** Canonical absolute WebDAV path: leading slash, no trailing slash, no `.`/`..` segments. */
export function normalisePath(input) {
  if (typeof input !== 'string' || !input.startsWith('/')) {
    throw new MockError('MOCK_PATH_INVALID', 'a WebDAV path must be an absolute string');
  }
  const parts = input.split('/').filter((part) => part.length > 0);
  if (parts.some((part) => part === '.' || part === '..')) {
    throw new MockError('MOCK_PATH_INVALID', 'relative path segments are refused');
  }
  return `/${parts.join('/')}`;
}

function parentPath(path) {
  if (path === '/') return null;
  const index = path.lastIndexOf('/');
  return index <= 0 ? '/' : path.slice(0, index);
}

const PROBABILITY_DEFAULTS = Object.freeze({
  lostResponse: 0, corrupt: 0, transient: 0, timeout: 0,
});

export class MockNutstore {
  #tick = 0;
  #entries = new Map();
  #requests = [];
  #deleteAttempts = 0;
  #credentials = new Map();
  #revoked = new Set();
  #authEnabled = false;
  #visibilityDelay = 0;
  #faultRandom = null;
  #probabilities = { ...PROBABILITY_DEFAULTS };
  #faultFilters = {};
  #targetedFaults = [];
  #lostUpdateBase = new Map();
  #etagCounter = 0;
  #faultCounter = 0;
  #vaultId;

  /**
   * @param {object} [options]
   * @param {string} [options.vaultId] vault id used only for diagnostics
   * @param {Record<string,string>} [options.devices] deviceId -> synthetic credential
   * @param {number|((writer: string|null, path: string) => number)} [options.visibilityDelay]
   * @param {{seed?: number, probability?: object}} [options.faults]
   */
  constructor({ vaultId = 'vault-synthetic', devices = {}, visibilityDelay = 0, faults = null } = {}) {
    this.#vaultId = vaultId;
    // WebDAV root always exists; the engine creates /LMS and below.
    this.#entries.set('/', { type: 'collection', versions: [] });
    for (const [deviceId, secret] of Object.entries(devices)) this.registerDevice(deviceId, secret);
    this.setVisibilityDelay(visibilityDelay);
    if (faults !== null) this.setFaults(faults);
  }

  get vaultId() { return this.#vaultId; }
  get tick() { return this.#tick; }
  get deleteAttempts() { return this.#deleteAttempts; }

  // ---------------------------------------------------------------- credentials and configuration

  registerDevice(deviceId, secret) {
    if (typeof deviceId !== 'string' || deviceId.length === 0) {
      throw new MockError('MOCK_DEVICE_INVALID', 'deviceId must be a non-empty string');
    }
    if (typeof secret !== 'string' || secret.length === 0) {
      throw new MockError('MOCK_CREDENTIAL_INVALID', 'a synthetic credential must be a non-empty string');
    }
    this.#credentials.set(deviceId, sha256Hex(secret));
    this.#revoked.delete(deviceId);
    this.#authEnabled = true;
  }

  revokeDevice(deviceId) {
    if (!this.#credentials.has(deviceId)) {
      throw new MockError('MOCK_DEVICE_UNKNOWN', `no synthetic credential was registered for ${deviceId}`);
    }
    this.#revoked.add(deviceId);
  }

  unrevokeDevice(deviceId) {
    this.#revoked.delete(deviceId);
  }

  /** Turn authentication off entirely (only used by direct mock-fidelity tests). */
  disableAuth() {
    this.#authEnabled = false;
  }

  /** 0, a fixed number of ticks, or (writerDeviceId, path) => ticks. */
  setVisibilityDelay(delay) {
    if (typeof delay !== 'number' && typeof delay !== 'function') {
      throw new MockError('MOCK_VISIBILITY_INVALID', 'visibilityDelay must be a number or a function');
    }
    if (typeof delay === 'number' && (!Number.isSafeInteger(delay) || delay < 0)) {
      throw new MockError('MOCK_VISIBILITY_INVALID', 'a numeric visibilityDelay must be a non-negative integer');
    }
    this.#visibilityDelay = delay;
  }

  setFaults({ seed = 1, probability = {}, filters = {} } = {}) {
    this.#faultRandom = mulberry32(seed);
    this.#probabilities = { ...PROBABILITY_DEFAULTS, ...probability };
    this.#faultFilters = { ...filters };
    for (const [key, value] of Object.entries(this.#probabilities)) {
      if (typeof value !== 'number' || value < 0 || value > 1) {
        throw new MockError('MOCK_FAULT_INVALID', `fault probability ${key} must be in [0, 1]`);
      }
    }
    for (const [key, value] of Object.entries(this.#faultFilters)) {
      if (!FAULT_KINDS.includes(key) && key !== 'lostResponse') {
        throw new MockError('MOCK_FAULT_INVALID', `unknown fault filter ${key}`);
      }
      if (typeof value !== 'function') {
        throw new MockError('MOCK_FAULT_INVALID', `fault filter ${key} must be a function`);
      }
    }
  }

  clearFaults() {
    this.#faultRandom = null;
    this.#probabilities = { ...PROBABILITY_DEFAULTS };
    this.#faultFilters = {};
    this.#targetedFaults = [];
  }

  /**
   * Queue one targeted fault. `kind` is one of FAULT_KINDS; for `status`, `status` is the HTTP code.
   * `times` allows the same fault to fire repeatedly. Matching is by method and exact path.
   */
  injectFault({ kind, method = null, path = null, status = 503, times = 1, mode = null } = {}) {
    if (!FAULT_KINDS.includes(kind)) {
      throw new MockError('MOCK_FAULT_INVALID', `kind must be one of ${FAULT_KINDS.join(', ')}`);
    }
    if (!Number.isSafeInteger(times) || times < 1) {
      throw new MockError('MOCK_FAULT_INVALID', 'times must be a positive integer');
    }
    if (kind === 'status' && (!Number.isSafeInteger(status) || status < 400 || status > 599)) {
      throw new MockError('MOCK_FAULT_INVALID', 'status must be an HTTP error code');
    }
    this.#targetedFaults.push({
      kind, method: method ?? null, path: path === null ? null : normalisePath(path), status, times, mode,
    });
  }

  pendingFaults() {
    return this.#targetedFaults.filter((fault) => fault.times > 0).map((fault) => ({ ...fault }));
  }

  /** Advance the mock clock (used by the eventual-visibility rule and by the tests). */
  tick(count = 1) {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new MockError('MOCK_TICK_INVALID', 'tick count must be a non-negative integer');
    }
    this.#tick += count;
    return this.#tick;
  }

  now() {
    return this.#tick;
  }

  /**
   * Model the live lost-update case: conditional PUTs that carry the ETag observed when this window
   * was opened are accepted even after another write changed the file. The engine must never rely on
   * this (it only ever writes its own subtree), but the mock stays faithful to the observed storage.
   */
  openLostUpdateWindow(path) {
    const normal = normalisePath(path);
    const entry = this.#entries.get(normal);
    const version = entry ? entry.versions.at(-1) : null;
    if (!version) throw new MockError('MOCK_LOST_UPDATE_NO_FILE', `no file exists at ${normal}`);
    this.#lostUpdateBase.set(normal, version.etag);
    return version.etag;
  }

  closeLostUpdateWindow(path) {
    this.#lostUpdateBase.delete(normalisePath(path));
  }

  // --------------------------------------------------------------------------------- request audit

  requests() {
    return this.#requests.map((record) => Object.freeze({ ...record }));
  }

  requestCount() {
    return this.#requests.length;
  }

  clearRequests() {
    this.#requests = [];
    this.#deleteAttempts = 0;
  }

  // ------------------------------------------------------------------------------------- WebDAV API

  propfind(path, depth = 1, context = {}) {
    const target = normalisePath(path);
    const record = { method: 'PROPFIND', path: target, depth: Number(depth) };
    return this.#dispatch(record, context, () => {
      const entry = this.#entries.get(target);
      const version = entry ? this.#visibleVersion(entry, context.deviceId ?? null) : null;
      if (!version) return { status: 404 };
      if (entry.type !== 'collection') return { status: 405 };
      if (record.depth === 0) return { status: 207, entries: [] };
      const prefix = target === '/' ? '/' : `${target}/`;
      const names = [];
      for (const [childPath, childEntry] of this.#entries) {
        if (!childPath.startsWith(prefix)) continue;
        const rest = childPath.slice(prefix.length);
        if (rest.length === 0 || rest.includes('/')) continue;
        if (!this.#visibleVersion(childEntry, context.deviceId ?? null)) continue;
        names.push(rest);
      }
      names.sort();
      return { status: 207, entries: names };
    });
  }

  get(path, context = {}) {
    const target = normalisePath(path);
    const record = { method: 'GET', path: target };
    return this.#dispatch(record, context, () => {
      const entry = this.#entries.get(target);
      const version = entry ? this.#visibleVersion(entry, context.deviceId ?? null) : null;
      if (!version) return { status: 404 };
      if (entry.type !== 'file') return { status: 405 };
      return { status: 200, etag: version.etag, bytes: Buffer.from(version.bytes) };
    });
  }

  put(path, bytes, options = {}, context = {}) {
    const target = normalisePath(path);
    const record = { method: 'PUT', path: target };
    if (options.ifMatch !== undefined) record.ifMatch = options.ifMatch;
    if (options.ifNoneMatch !== undefined) record.ifNoneMatch = options.ifNoneMatch;
    return this.#dispatch(record, context, (fault) => {
      const parent = parentPath(target);
      if (parent === null || !this.#entries.has(parent) || this.#entries.get(parent).type !== 'collection') {
        return { status: 409 };
      }
      const existing = this.#entries.get(target);
      if (existing && existing.type !== 'file') return { status: 405 };

      if (record.ifMatch !== undefined) {
        const current = existing ? this.#visibleVersion(existing, context.deviceId ?? null) : null;
        const base = this.#lostUpdateBase.get(target);
        const matches = current !== null
          && (record.ifMatch === current.etag || (base !== undefined && record.ifMatch === base));
        if (!matches) return { status: 412 };
      }
      // If-None-Match: * is intentionally ignored (Nutstore creates may overwrite).

      let payload = toBuffer(bytes);
      if (fault && fault.kind === 'corrupt') payload = this.#corrupt(payload, fault);
      const writer = context.deviceId ?? null;
      const version = {
        bytes: payload,
        etag: this.#newEtag(payload),
        visibleFrom: this.#tick + this.#delayFor(writer, target),
        writer,
        tick: this.#tick,
      };
      if (existing) existing.versions.push(version);
      else this.#entries.set(target, { type: 'file', versions: [version] });
      return { status: existing ? 204 : 201 };
    });
  }

  mkcol(path, context = {}) {
    const target = normalisePath(path);
    const record = { method: 'MKCOL', path: target };
    return this.#dispatch(record, context, () => {
      const parent = parentPath(target);
      if (parent === null) return { status: 405 };
      if (!this.#entries.has(parent) || this.#entries.get(parent).type !== 'collection') {
        return { status: 409 };
      }
      if (this.#entries.has(target)) return { status: 405 };
      const writer = context.deviceId ?? null;
      this.#entries.set(target, {
        type: 'collection',
        versions: [{
          bytes: Buffer.alloc(0),
          etag: this.#newEtag(Buffer.alloc(0)),
          visibleFrom: this.#tick + this.#delayFor(writer, target),
          writer,
          tick: this.#tick,
        }],
      });
      return { status: 201 };
    });
  }

  /**
   * The mock refuses DELETE unconditionally: remote deletes stay disabled until the GC probe exists.
   * Every attempt is recorded and counted as an audit failure.
   */
  delete(path, context = {}) {
    const target = normalisePath(path);
    const record = {
      method: 'DELETE',
      path: target,
      caller: context.deviceId ?? null,
      tick: this.#tick,
      status: 405,
      deleteAttempt: true,
    };
    this.#deleteAttempts += 1;
    this.#requests.push(Object.freeze(record));
    return { status: 405 };
  }

  // --------------------------------------------------------------------------------- test introspection

  /** Raw existence, ignoring visibility and authentication (tests only). */
  rawExists(path) {
    return this.#entries.has(normalisePath(path));
  }

  rawType(path) {
    const entry = this.#entries.get(normalisePath(path));
    return entry ? entry.type : null;
  }

  rawBytes(path) {
    const entry = this.#entries.get(normalisePath(path));
    if (!entry || entry.type !== 'file') return null;
    return Buffer.from(entry.versions.at(-1).bytes);
  }

  rawEtag(path) {
    const entry = this.#entries.get(normalisePath(path));
    return entry ? entry.versions.at(-1).etag : null;
  }

  rawVersionCount(path) {
    const entry = this.#entries.get(normalisePath(path));
    return entry ? entry.versions.length : 0;
  }

  rawChildren(path) {
    const target = normalisePath(path);
    const prefix = target === '/' ? '/' : `${target}/`;
    const names = [];
    for (const childPath of this.#entries.keys()) {
      if (!childPath.startsWith(prefix)) continue;
      const rest = childPath.slice(prefix.length);
      if (rest.length === 0 || rest.includes('/')) continue;
      names.push(rest);
    }
    return names.sort();
  }

  rawPaths() {
    return [...this.#entries.keys()].sort();
  }

  dump() {
    return {
      vaultId: this.#vaultId,
      tick: this.#tick,
      paths: this.rawPaths(),
      deleteAttempts: this.#deleteAttempts,
      requests: this.#requests.length,
    };
  }

  /** Test setup helper: create a file directly, bypassing auth/visibility and the request log. */
  seedFile(path, bytes) {
    const target = normalisePath(path);
    this.seedCollection(parentPath(target));
    const payload = toBuffer(bytes);
    const version = {
      bytes: payload, etag: this.#newEtag(payload), visibleFrom: 0, writer: null, tick: 0,
    };
    const existing = this.#entries.get(target);
    if (existing && existing.type === 'file') existing.versions.push(version);
    else this.#entries.set(target, { type: 'file', versions: [version] });
  }

  /** Test setup helper: create a collection (and its ancestors) directly. */
  seedCollection(path) {
    const target = normalisePath(path);
    if (target === '/') return;
    this.seedCollection(parentPath(target));
    if (!this.#entries.has(target)) {
      this.#entries.set(target, {
        type: 'collection',
        versions: [{ bytes: Buffer.alloc(0), etag: this.#newEtag(Buffer.alloc(0)), visibleFrom: 0, writer: null, tick: 0 }],
      });
    }
  }

  /** Test setup helper: replace a file's bytes directly (the server is "tampered with"). */
  seedOverwrite(path, bytes) {
    const target = normalisePath(path);
    if (!this.#entries.has(target)) throw new MockError('MOCK_SEED_UNKNOWN', `no file at ${target}`);
    const payload = toBuffer(bytes);
    this.#entries.get(target).versions.push({
      bytes: payload, etag: this.#newEtag(payload), visibleFrom: 0, writer: null, tick: 0,
    });
    return this.#entries.get(target).versions.at(-1).etag;
  }

  // ---------------------------------------------------------------------------------------- internals

  #newEtag(bytes) {
    this.#etagCounter += 1;
    return `"${sha256Hex(bytes).slice(0, 24)}-${this.#etagCounter}"`;
  }

  #delayFor(writer, path) {
    if (typeof this.#visibilityDelay === 'function') {
      const value = Number(this.#visibilityDelay(writer, path));
      return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
    }
    return this.#visibilityDelay;
  }

  #visibleVersion(entry, viewer) {
    for (let index = entry.versions.length - 1; index >= 0; index -= 1) {
      const version = entry.versions[index];
      if (version.writer === viewer || this.#tick >= version.visibleFrom) return version;
    }
    return null;
  }

  #authenticate(context) {
    if (!this.#authEnabled) {
      return { ok: true, deviceId: context.deviceId ?? null };
    }
    const deviceId = context.deviceId ?? null;
    const credential = context.credential ?? null;
    if (typeof deviceId !== 'string' || typeof credential !== 'string') return { ok: false };
    if (this.#revoked.has(deviceId)) return { ok: false };
    const fingerprint = this.#credentials.get(deviceId);
    if (fingerprint === undefined) return { ok: false };
    return { ok: sha256Hex(credential) === fingerprint, deviceId };
  }

  #nextFault(record) {
    for (const fault of this.#targetedFaults) {
      if (fault.times <= 0) continue;
      if (fault.method !== null && fault.method !== record.method) continue;
      if (fault.path !== null && fault.path !== record.path) continue;
      fault.times -= 1;
      return { kind: fault.kind, status: fault.status, mode: fault.mode, targeted: true };
    }
    if (this.#faultRandom === null) return null;
    this.#faultCounter += 1;
    const draw = [this.#faultRandom(), this.#faultRandom(), this.#faultRandom(), this.#faultRandom(), this.#faultRandom()];
    const allowed = (kind) => {
      const filter = this.#faultFilters[kind];
      return filter === undefined ? true : filter(record.path, record.method) !== false;
    };
    if (draw[0] < this.#probabilities.transient && allowed('transient')) {
      return { kind: 'transient', status: 503 };
    }
    if (draw[1] < this.#probabilities.timeout && allowed('timeout')) return { kind: 'timeout' };
    if (record.method === 'PUT') {
      if (draw[2] < this.#probabilities.lostResponse && allowed('lostResponse')) return { kind: 'lost-response' };
      if (draw[3] < this.#probabilities.corrupt && allowed('corrupt')) {
        return { kind: 'corrupt', mode: draw[4] < 0.5 ? 'truncate' : 'flip' };
      }
    }
    return null;
  }

  #corrupt(bytes, fault) {
    const mode = fault.mode ?? (bytes.length % 2 === 0 ? 'truncate' : 'flip');
    if (mode === 'truncate') {
      const keep = Math.max(0, Math.floor(bytes.length / 2));
      return bytes.subarray(0, keep);
    }
    const copy = Buffer.from(bytes);
    if (copy.length === 0) return copy;
    copy[0] = copy[0] ^ 0xff;
    return copy;
  }

  #dispatch(record, context, handler) {
    const auth = this.#authenticate(context);
    record.caller = auth.deviceId;
    record.tick = this.#tick;
    if (!auth.ok) {
      record.status = 401;
      this.#requests.push(Object.freeze({ ...record }));
      return { status: 401 };
    }
    const fault = this.#nextFault(record);
    try {
      if (fault && fault.kind === 'transient') {
        record.status = 503;
        record.fault = 'transient';
        return { status: 503 };
      }
      if (fault && fault.kind === 'status') {
        record.status = fault.status;
        record.fault = 'status';
        return { status: fault.status };
      }
      if (fault && fault.kind === 'timeout') {
        record.status = 'timeout';
        record.fault = 'timeout';
        throw new MockTransportError('MOCK_TIMEOUT', 'the synthetic request timed out');
      }
      const result = handler(fault);
      record.status = result.status;
      if (fault && fault.kind === 'lost-response' && record.method === 'PUT') {
        record.status = 'lost-response';
        record.fault = 'lost-response';
        record.applied = true;
        throw new MockTransportError('MOCK_LOST_RESPONSE', 'the write was applied but the response was lost');
      }
      if (fault && fault.kind === 'corrupt' && record.method === 'PUT') {
        record.fault = 'corrupt';
        record.corrupted = true;
      }
      return result;
    } finally {
      this.#requests.push(Object.freeze({ ...record }));
    }
  }
}

/** Factory used by the tests and the engine bootstrap. */
export function createMockNutstore(options = {}) {
  return new MockNutstore(options);
}

/** Test helper: a fresh random synthetic credential (never a real one). */
export function syntheticCredential(prefix = 'synthetic') {
  return `${prefix}-${nodeRandomBytes(16).toString('hex')}`;
}
