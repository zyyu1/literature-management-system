// WP-SYNC-2 sync engine (DESIGN §4).
//
// One engine owns exactly one WP-SYNC-1 Replica, one device-local store and the transport. It
// bootstraps the vault layout, pushes this device's own ops (segment -> GET-back verify -> HEAD ->
// listed), pulls the other devices' HEADs and listed segments, and drives the trigger front-end
// (save debounce, timer, manual) with single-flight, coalescing, capped backoff and an AUTH_REQUIRED
// stop on 401.
//
// Crash behaviour: every durable step is written to the LocalStore before the matching remote effect
// is considered settled. A new engine constructed with the same store replays the own op log and the
// persisted remote segments, restores `lastSeq` (no seq reuse) and re-checks every unlisted segment
// from the start of the push pipeline. Crash points are exposed as injectable hooks so tests throw
// exactly there.
//
// No network, no real disk, no UI, no credential is stored or logged.
import { Replica } from '../../wp-sync-1-oplog-core/src/replica.mjs';
import { appendSegment, createHead, validateHead, verifySegment } from '../../wp-sync-1-oplog-core/src/head.mjs';
import { segmentName, segmentSha256 } from '../../wp-sync-1-oplog-core/src/segment.mjs';
import { canonicalJson, sha256Hex } from '../../wp-sync-1-oplog-core/src/canonical.mjs';
import { IdSource, isId128 } from '../../wp-sync-1-oplog-core/src/ids.mjs';
import { AuthRequiredError, TransportError, assertTransport } from './transport.mjs';

export const ENGINE_STATE = Object.freeze({
  IDLE: 'IDLE',
  SYNCING: 'SYNCING',
  AUTH_REQUIRED: 'AUTH_REQUIRED',
  STOPPED: 'STOPPED',
});

/** Crash / observation points exposed through the injectable hooks. */
export const ENGINE_STEPS = Object.freeze([
  'before-cycle',
  'before-push',
  'before-pull',
  'before-bootstrap',
  'before-segment-put',
  'after-segment-put',
  'after-getback-verify',
  'after-head-read',
  'before-head-put',
  'after-head-put',
  'after-pull-ingest',
  'after-bootstrap',
]);

export class SyncEngineError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'SyncEngineError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new SyncEngineError(code, message, details);
}

const DEFAULT_SCHEDULER = Object.freeze({
  setTimeout: (callback, delay) => setTimeout(callback, delay),
  clearTimeout: (handle) => clearTimeout(handle),
  now: () => Date.now(),
});

const PATH_SEGMENT_RE = /^[A-Za-z0-9._-]{1,128}$/;

function parentPath(path) {
  const index = path.lastIndexOf('/');
  return index <= 0 ? null : path.slice(0, index);
}

function bytesOf(value) {
  if (typeof value === 'string') return Buffer.from(value, 'utf8');
  if (value instanceof Uint8Array) return Buffer.from(value);
  return null;
}

function jsonBytes(value) {
  return Buffer.from(canonicalJson(value), 'utf8');
}

function is409(error) {
  return error instanceof SyncEngineError && error.code === 'SYNC_HTTP_409';
}

export class SyncEngine {
  #deviceId;
  #vaultId;
  #displayName;
  #store;
  #transport;
  #credentials;
  #scheduler;
  #now;
  #replica;
  #ids;
  #segmentNameSuffix;
  #hooks;
  #logger;
  #debounceMs;
  #timerMs;
  #retryBaseMs;
  #retryMaxMs;
  #maxSegmentAttempts;
  #maxHeadAttempts;
  #root;

  #state = ENGINE_STATE.IDLE;
  #stopped = false;
  #authRequired = false;
  #bootstrapComplete = false;
  #bootstrapRuns = 0;
  #cycleCount = 0;
  #running = null;
  #queued = false;
  #lastTrigger = null;
  #debounceHandle = null;
  #timerHandle = null;
  #retryHandle = null;
  #retryAttempt = 0;
  #nextRetryAt = null;
  #backoffHistory = [];
  #seen = {};
  #lastError = null;
  #lastCycle = null;
  #stepHistory = [];
  #logs = [];

  constructor({
    deviceId,
    vaultId,
    displayName = 'Synthetic device',
    store,
    transport,
    credentials = null,
    scheduler = DEFAULT_SCHEDULER,
    now = () => Date.now(),
    randomBytes,
    segmentNameSuffix = null,
    hooks = {},
    logger = null,
    debounceMs = 250,
    timerMs = 60_000,
    retryBaseMs = 100,
    retryMaxMs = 2000,
    maxSegmentAttempts = 6,
    maxHeadAttempts = 5,
  } = {}) {
    if (!isId128(deviceId)) fail('SYNC_INVALID_DEVICE_ID', 'deviceId must be a 128-bit lowercase hex id');
    if (typeof vaultId !== 'string' || !PATH_SEGMENT_RE.test(vaultId)) {
      fail('SYNC_INVALID_VAULT_ID', 'vaultId must be 1..128 path-safe characters');
    }
    if (store === null || typeof store !== 'object' || store.deviceId !== deviceId || store.vaultId !== vaultId) {
      fail('SYNC_STORE_INVALID', 'the local store must belong to the same deviceId and vaultId');
    }
    if (typeof now !== 'function') fail('SYNC_CLOCK_INVALID', 'now must be a function');
    if (scheduler === null || typeof scheduler !== 'object'
      || typeof scheduler.setTimeout !== 'function'
      || typeof scheduler.clearTimeout !== 'function'
      || typeof scheduler.now !== 'function') {
      fail('SYNC_SCHEDULER_INVALID', 'the scheduler must implement setTimeout, clearTimeout and now');
    }
    if (credentials !== null && (typeof credentials !== 'object' || typeof credentials.get !== 'function')) {
      fail('SYNC_CREDENTIALS_INVALID', 'credentials must be a credential source or null');
    }
    if (segmentNameSuffix !== null && typeof segmentNameSuffix !== 'function') {
      fail('SYNC_NAME_SUFFIX_INVALID', 'segmentNameSuffix must be a function');
    }

    this.#deviceId = deviceId;
    this.#vaultId = vaultId;
    this.#displayName = String(displayName);
    this.#store = store;
    this.#transport = assertTransport(transport);
    this.#credentials = credentials;
    this.#scheduler = scheduler;
    this.#now = now;
    this.#segmentNameSuffix = segmentNameSuffix ?? (() => this.#ids.segmentSuffix());
    this.#hooks = hooks ?? {};
    this.#logger = logger;
    this.#debounceMs = debounceMs;
    this.#timerMs = timerMs;
    this.#retryBaseMs = retryBaseMs;
    this.#retryMaxMs = retryMaxMs;
    this.#maxSegmentAttempts = maxSegmentAttempts;
    this.#maxHeadAttempts = maxHeadAttempts;
    this.#root = `/LMS/${vaultId}`;

    this.#replica = new Replica({ deviceId, now, randomBytes });
    this.#ids = new IdSource({ randomBytes });
    this.#restoreFromStore();
  }

  // ---------------------------------------------------------------------------------------- getters

  get deviceId() { return this.#deviceId; }
  get vaultId() { return this.#vaultId; }
  get root() { return this.#root; }
  get replica() { return this.#replica; }
  get store() { return this.#store; }
  get bootstrapRuns() { return this.#bootstrapRuns; }

  /** Delegates to the WP-SYNC-1 replica; identical across devices after convergence. */
  state() {
    return this.#replica.state();
  }

  pendingOps() {
    return this.#replica.pendingOps();
  }

  logs() {
    return this.#logs.map((entry) => Object.freeze({ ...entry }));
  }

  steps() {
    return [...this.#stepHistory];
  }

  status() {
    return {
      state: this.#state,
      stopped: this.#stopped,
      authRequired: this.#authRequired,
      cycles: this.#cycleCount,
      running: this.#running !== null,
      queued: this.#queued,
      bootstrapRuns: this.#bootstrapRuns,
      retryAttempt: this.#retryAttempt,
      nextRetryAt: this.#nextRetryAt,
      backoffHistory: [...this.#backoffHistory],
      lastError: this.#lastError === null ? null : { ...this.#lastError },
      lastCycle: this.#lastCycle === null ? null : { ...this.#lastCycle },
    };
  }

  // ----------------------------------------------------------------------------------- local edits

  createNote({ noteId, body } = {}) {
    return this.#recordLocalOp(() => this.#replica.createNote({ noteId, body }));
  }

  editNote(noteId, body) {
    return this.#recordLocalOp(() => this.#replica.editNote(noteId, body));
  }

  deleteNote(noteId) {
    return this.#recordLocalOp(() => this.#replica.deleteNote(noteId));
  }

  resolveNote(noteId, options = {}) {
    return this.#recordLocalOp(() => this.#replica.resolveNote(noteId, options));
  }

  #recordLocalOp(create) {
    const before = this.#replica.lastSeq;
    const op = create();
    if (op.seq !== before + 1) {
      fail('SYNC_LOCAL_SEQ_INVALID', 'a local op did not advance the device seq by exactly one', {
        before, after: op.seq,
      });
    }
    this.#store.recordOwnOp(op);
    this.#log('local.op', { opId: op.opId, seq: op.seq, kind: op.kind });
    return op;
  }

  // ------------------------------------------------------------------------------------ bootstrap

  async bootstrap() {
    return this.#direct(async () => this.#with409Recovery(() => this.#doBootstrap({ force: true })));
  }

  async #doBootstrap({ force = false } = {}) {
    if (this.#bootstrapComplete && !force) return { alreadyBootstrapped: true };
    this.#bootstrapRuns += 1;
    await this.#hook('before-bootstrap');
    await this.#ensureCollection('/LMS');
    await this.#ensureCollection(this.#root);
    await this.#ensureCollection(`${this.#root}/devices`);
    await this.#ensureCollection(this.#deviceRoot(this.#deviceId));
    await this.#ensureCollection(`${this.#deviceRoot(this.#deviceId)}/ops`);

    const vaultPath = `${this.#root}/vault.json`;
    const vaultBody = jsonBytes({
      vaultId: this.#vaultId,
      formatVersion: 1,
      createdHlc: this.#replica.clock.tick(),
    });
    await this.#ensureRemoteFile(vaultPath, vaultBody, 'vault.json');

    const devicePath = `${this.#deviceRoot(this.#deviceId)}/device.json`;
    const deviceBody = jsonBytes({
      deviceId: this.#deviceId,
      displayName: this.#displayName,
      createdHlc: this.#replica.clock.tick(),
    });
    await this.#ensureRemoteFile(devicePath, deviceBody, 'device.json');

    this.#bootstrapComplete = true;
    await this.#hook('after-bootstrap');
    this.#log('bootstrap.ok', { bootstrapRuns: this.#bootstrapRuns });
    return { alreadyBootstrapped: false, bootstrapRuns: this.#bootstrapRuns };
  }

  async #ensureCollection(path) {
    const response = await this.#mkcol(path);
    if (response.status === 201 || response.status === 405) return response.status;
    if (response.status === 401) throw new AuthRequiredError();
    if (response.status === 409) {
      const parent = parentPath(path);
      if (parent === null) fail('SYNC_BOOTSTRAP_FAILED', `cannot create the WebDAV root ${path}`);
      await this.#ensureCollection(parent);
      const retry = await this.#mkcol(path);
      if (retry.status === 201 || retry.status === 405) return retry.status;
      if (retry.status === 401) throw new AuthRequiredError();
      fail('SYNC_BOOTSTRAP_FAILED', 'MKCOL still failed after creating the parent', {
        path, status: retry.status,
      });
    }
    if (response.status >= 500) throw new TransportError('TRANSPORT_HTTP_5XX', `MKCOL ${path} returned ${response.status}`);
    fail('SYNC_BOOTSTRAP_FAILED', `MKCOL ${path} returned ${response.status}`, { status: response.status });
  }

  async #ensureRemoteFile(path, bytes, label) {
    const response = await this.#get(path);
    if (response.status === 200) return { wrote: false };
    if (response.status === 401) throw new AuthRequiredError();
    if (response.status === 409) fail('SYNC_HTTP_409', `${label} GET returned 409`, { path });
    if (response.status !== 404) {
      if (response.status >= 500) throw new TransportError('TRANSPORT_HTTP_5XX', `GET ${path} returned ${response.status}`);
      fail('SYNC_BOOTSTRAP_FAILED', `GET ${path} returned ${response.status}`, { status: response.status });
    }
    const put = await this.#put(path, bytes);
    if (put.status === 201 || put.status === 204) return { wrote: true };
    if (put.status === 401) throw new AuthRequiredError();
    if (put.status === 409) fail('SYNC_HTTP_409', `${label} PUT returned 409`, { path });
    if (put.status >= 500) throw new TransportError('TRANSPORT_HTTP_5XX', `PUT ${path} returned ${put.status}`);
    fail('SYNC_BOOTSTRAP_FAILED', `PUT ${path} returned ${put.status}`, { status: put.status });
  }

  // ------------------------------------------------------------------------------------------ push

  async push() {
    return this.#direct(async () => {
      await this.#doBootstrap({ force: false });
      return this.#with409Recovery(() => this.#pushCore());
    });
  }

  async #pushCore() {
    await this.#hook('before-push');
    const report = { pushedSegments: 0, pushedBytes: 0 };
    for (const segment of this.#store.unlistedSegments()) {
      await this.#driveSegment(segment);
      report.pushedSegments += 1;
      report.pushedBytes += segment.bytes.length;
    }
    const pending = this.#replica.pendingOps();
    if (pending.length > 0) {
      const built = this.#replica.buildSegment();
      const name = this.#newSegmentName(built.firstSeq);
      let record = this.#store.putSegment({
        name,
        bytes: built.bytes,
        sha256: built.sha256,
        firstSeq: built.firstSeq,
        lastSeq: built.lastSeq,
        state: 'built',
      });
      this.#log('push.segment-built', {
        name, firstSeq: built.firstSeq, lastSeq: built.lastSeq, ops: pending.length,
      });
      record = await this.#driveSegment(record);
      report.pushedSegments += 1;
      report.pushedBytes += built.bytes.length;
    }
    return report;
  }

  #newSegmentName(firstSeq) {
    const suffix = this.#segmentNameSuffix();
    if (typeof suffix !== 'string' || !/^[0-9a-f]{32}$/.test(suffix)) {
      fail('SYNC_NAME_SUFFIX_INVALID', 'segmentNameSuffix must return a 128-bit lowercase hex id');
    }
    return segmentName(firstSeq, suffix);
  }

  #renameSegment(record, reason) {
    let name = record.name;
    // A restarted engine can replay the same deterministic suffix sequence; never propose the
    // current name, keep asking the injected suffix source until it differs.
    for (let attempt = 0; attempt < 16 && name === record.name; attempt += 1) {
      name = this.#newSegmentName(record.firstSeq);
    }
    if (name === record.name) {
      fail('SYNC_SEGMENT_NAME_REUSED', 'the suffix source kept returning the current segment name');
    }
    const renamed = this.#store.renameSegment(record.id, name, reason);
    this.#log('push.segment-renamed', { from: record.name, to: name, reason });
    return renamed;
  }

  /**
   * Remote deletion is disabled (LIM-P0S-4): a bad or orphaned segment is left in place and a new
   * name is used. This hook exists so the mutation driver can prove that no code path deletes.
   */
  async #discardOrphan(record) {
    void record;
  }

  async #driveSegment(initial) {
    let record = initial;
    let attempts = 0;
    let verifiedThisDrive = false;
    while (record.state !== 'listed') {
      attempts += 1;
      if (attempts > this.#maxSegmentAttempts) {
        fail('SYNC_PUSH_RETRY_EXHAUSTED', 'the segment could not be published under a verified name', {
          segment: record.name, attempts: attempts - 1,
        });
      }

      if (record.state === 'built') {
        // If-None-Match: * is ignored by Nutstore, so the name is checked with a GET first.
        const probe = await this.#get(this.#segmentPath(record.name));
        if (probe.status === 401) throw new AuthRequiredError();
        if (probe.status === 409) fail('SYNC_HTTP_409', 'segment name GET returned 409', { path: this.#segmentPath(record.name) });
        if (probe.status === 404) {
          await this.#hook('before-segment-put', { segment: record.name });
          let put;
          try {
            put = await this.#put(this.#segmentPath(record.name), record.bytes);
          } catch (error) {
            if (error instanceof AuthRequiredError) throw error;
            if (error instanceof TransportError) {
              // The write may have been applied. Never trust it: retry under a fresh name.
              this.#log('push.put-uncertain', { segment: record.name, code: error.code });
              await this.#discardOrphan(record);
              record = this.#renameSegment(record, 'lost-response');
              continue;
            }
            throw error;
          }
          if (put.status === 401) throw new AuthRequiredError();
          if (put.status === 409) fail('SYNC_HTTP_409', 'segment PUT returned 409', { path: this.#segmentPath(record.name) });
          if (put.status >= 500) {
            throw new TransportError('TRANSPORT_HTTP_5XX', `segment PUT returned ${put.status}`);
          }
          if (put.status >= 300) {
            fail('SYNC_PUT_REJECTED', 'the segment PUT was rejected', { status: put.status });
          }
          await this.#hook('after-segment-put', { segment: record.name });
          record = this.#store.setSegmentState(record.id, 'uploaded');
          continue;
        }
        if (probe.status !== 200) {
          if (probe.status >= 500) {
            throw new TransportError('TRANSPORT_HTTP_5XX', `segment name GET returned ${probe.status}`);
          }
          fail('SYNC_SEGMENT_PROBE_REJECTED', 'the segment name probe was rejected', { status: probe.status });
        }
        // A file already exists under this name (collision, or our own earlier write). Never rely on
        // If-None-Match: use a fresh name.
        this.#log('push.name-collision', { segment: record.name });
        record = this.#renameSegment(record, 'name-collision');
        continue;
      }

      if (record.state === 'uploaded' || (record.state === 'verified' && !verifiedThisDrive)) {
        const fetched = await this.#get(this.#segmentPath(record.name));
        if (fetched.status === 401) throw new AuthRequiredError();
        if (fetched.status === 409) fail('SYNC_HTTP_409', 'segment GET returned 409', { path: this.#segmentPath(record.name) });
        if (fetched.status === 404) {
          this.#log('push.segment-missing-after-put', { segment: record.name });
          record = this.#renameSegment(record, 'missing-after-put');
          continue;
        }
        if (fetched.status !== 200) {
          if (fetched.status >= 500) {
            throw new TransportError('TRANSPORT_HTTP_5XX', `segment GET-back returned ${fetched.status}`);
          }
          fail('SYNC_SEGMENT_GET_REJECTED', 'the segment GET-back was rejected', { status: fetched.status });
        }
        const actual = sha256Hex(fetched.bytes);
        await this.#hook('after-getback-verify', { segment: record.name, matches: actual === record.sha256 });
        if (actual !== record.sha256) {
          this.#log('push.verify-mismatch', { segment: record.name, expected: record.sha256, actual });
          await this.#discardOrphan(record);
          record = this.#renameSegment(record, 'corrupt');
          continue;
        }
        verifiedThisDrive = true;
        record = this.#store.setSegmentState(record.id, 'verified');
        continue;
      }

      if (record.state === 'verified') {
        await this.#hook('before-head-put', { segment: record.name });
        const published = await this.#publishSegment(record);
        if (!published.alreadyListed) await this.#hook('after-head-put', { segment: record.name });
        record = this.#store.setSegmentState(record.id, 'listed');
        this.#log('push.segment-listed', { segment: record.name, alreadyListed: published.alreadyListed });
        continue;
      }

      fail('SYNC_SEGMENT_STATE_INVALID', 'the local store holds an unknown segment state', {
        segment: record.name, state: record.state,
      });
    }
    return record;
  }

  async #publishSegment(record) {
    const entry = {
      name: record.name,
      sha256: record.sha256,
      firstSeq: record.firstSeq,
      lastSeq: record.lastSeq,
    };
    for (let attempt = 0; attempt < this.#maxHeadAttempts; attempt += 1) {
      const response = await this.#get(this.#headPath(this.#deviceId));
      if (response.status === 401) throw new AuthRequiredError();
      if (response.status === 409) fail('SYNC_HTTP_409', 'own HEAD GET returned 409', { path: this.#headPath(this.#deviceId) });
      let head;
      let etag = null;
      if (response.status === 200) {
        etag = response.etag ?? null;
        let raw;
        try {
          raw = JSON.parse(Buffer.from(response.bytes).toString('utf8'));
        } catch {
          fail('SYNC_OWN_HEAD_INVALID', 'this device\'s own HEAD is not valid JSON');
        }
        try {
          head = validateHead(raw);
        } catch (error) {
          fail('SYNC_OWN_HEAD_INVALID', 'this device\'s own HEAD failed validation', { cause: error.code ?? 'HEAD_INVALID' });
        }
      } else if (response.status === 404) {
        head = createHead(this.#deviceId, this.#replica.clock.tick());
      } else if (response.status >= 500) {
        throw new TransportError('TRANSPORT_HTTP_5XX', `own HEAD GET returned ${response.status}`);
      } else {
        fail('SYNC_HEAD_GET_REJECTED', 'the own HEAD GET was rejected', { status: response.status });
      }

      await this.#hook('after-head-read', { etag, listed: head.segments.some((item) => item.name === record.name) });

      if (head.segments.some((item) => item.name === record.name)) {
        // Crash after the HEAD PUT but before the local `listed` mark: the remote HEAD is the truth.
        this.#store.setOwnHead(head, etag);
        return { alreadyListed: true, head };
      }

      const next = appendSegment(head, entry, {
        seen: { ...this.#store.seen(), ...this.#seen },
        hlc: this.#replica.clock.tick(),
      });
      await this.#hook('before-head-put', { segment: record.name, attempt });
      const put = await this.#put(
        this.#headPath(this.#deviceId),
        jsonBytes(next),
        etag === null ? {} : { ifMatch: etag },
      );
      if (put.status === 401) throw new AuthRequiredError();
      if (put.status === 409) fail('SYNC_HTTP_409', 'own HEAD PUT returned 409', { path: this.#headPath(this.#deviceId) });
      if (put.status === 412) {
        // Only this device writes this HEAD, so 412 means this device raced itself: re-read, retry.
        this.#log('push.head-conflict', { attempt, segment: record.name });
        continue;
      }
      if (put.status >= 500) throw new TransportError('TRANSPORT_HTTP_5XX', `own HEAD PUT returned ${put.status}`);
      if (put.status >= 300) fail('SYNC_HEAD_PUT_REJECTED', 'the own HEAD PUT was rejected', { status: put.status });
      this.#store.setOwnHead(next, null);
      return { alreadyListed: false, head: next };
    }
    fail('SYNC_HEAD_CONFLICT', 'the own HEAD kept changing under If-Match; retry next cycle');
  }

  // ------------------------------------------------------------------------------------------ pull

  async pull() {
    return this.#direct(async () => {
      await this.#doBootstrap({ force: false });
      return this.#with409Recovery(() => this.#pullCore());
    });
  }

  async #pullCore() {
    await this.#hook('before-pull');
    const report = {
      pulledDevices: 0,
      pulledSegments: 0,
      skippedDevices: 0,
      invalidHeads: 0,
      incompleteDevices: 0,
      missingHeads: 0,
    };
    const listing = await this.#propfind(`${this.#root}/devices`, 1);
    if (listing.status === 401) throw new AuthRequiredError();
    if (listing.status === 409) fail('SYNC_HTTP_409', 'PROPFIND devices returned 409', { path: `${this.#root}/devices` });
    if (listing.status === 404) {
      this.#log('pull.devices-missing', {});
      return report;
    }
    if (listing.status !== 207) {
      if (listing.status >= 500) throw new TransportError('TRANSPORT_HTTP_5XX', `PROPFIND devices returned ${listing.status}`);
      fail('SYNC_PULL_PROPRIETARY', 'PROPFIND devices was rejected', { status: listing.status });
    }
    const remoteIds = (Array.isArray(listing.entries) ? listing.entries : [])
      .filter((name) => isId128(name) && name !== this.#deviceId)
      .sort();

    for (const remoteId of remoteIds) {
      const headResponse = await this.#get(this.#headPath(remoteId));
      if (headResponse.status === 401) throw new AuthRequiredError();
      if (headResponse.status === 409) fail('SYNC_HTTP_409', 'remote HEAD GET returned 409', { path: this.#headPath(remoteId) });
      if (headResponse.status === 404) {
        report.missingHeads += 1;
        continue;
      }
      if (headResponse.status >= 500) {
        throw new TransportError('TRANSPORT_HTTP_5XX', `remote HEAD GET returned ${headResponse.status}`);
      }
      if (headResponse.status !== 200) {
        fail('SYNC_HEAD_GET_REJECTED', 'a remote HEAD GET was rejected', { status: headResponse.status });
      }

      const etag = headResponse.etag ?? null;
      if (etag !== null && this.#store.remoteHeadEtag(remoteId) === etag) {
        report.skippedDevices += 1;
        continue;
      }

      let head;
      try {
        head = validateHead(JSON.parse(Buffer.from(headResponse.bytes).toString('utf8')));
        if (head.deviceId !== remoteId) {
          fail('SYNC_REMOTE_HEAD_MISMATCH', 'the HEAD deviceId does not match its directory', { remoteId });
        }
      } catch (error) {
        report.invalidHeads += 1;
        this.#log('pull.invalid-head', { remoteId, cause: error.code ?? 'INVALID' });
        continue;
      }

      const fetched = new Set(this.#store.fetchedSegmentNames(remoteId));
      let complete = true;
      let ingested = 0;
      for (const entry of head.segments) {
        if (fetched.has(entry.name)) continue;
        const segmentResponse = await this.#get(this.#remoteSegmentPath(remoteId, entry.name));
        if (segmentResponse.status === 401) throw new AuthRequiredError();
        if (segmentResponse.status === 409) fail('SYNC_HTTP_409', 'remote segment GET returned 409', { path: this.#remoteSegmentPath(remoteId, entry.name) });
        if (segmentResponse.status === 404) {
          // A missing listed segment stops this device for this cycle; later segments wait.
          complete = false;
          this.#log('pull.segment-missing', { remoteId, segment: entry.name });
          break;
        }
        if (segmentResponse.status >= 500) {
          throw new TransportError('TRANSPORT_HTTP_5XX', `remote segment GET returned ${segmentResponse.status}`);
        }
        if (segmentResponse.status !== 200) {
          fail('SYNC_SEGMENT_GET_REJECTED', 'a remote segment GET was rejected', { status: segmentResponse.status });
        }
        try {
          verifySegment(head, entry.name, segmentResponse.bytes);
        } catch (error) {
          complete = false;
          this.#log('pull.segment-invalid', {
            remoteId, segment: entry.name, cause: error.code ?? 'INVALID',
          });
          break;
        }
        // Persist before ingest: a crash right here replays the segment on the next engine.
        this.#store.recordRemoteSegment(remoteId, entry, segmentResponse.bytes);
        this.#replica.ingestSegment(remoteId, segmentResponse.bytes, entry);
        ingested += 1;
        await this.#hook('after-pull-ingest', { remoteId, segment: entry.name });
      }

      if (!complete) {
        report.incompleteDevices += 1;
        continue;
      }

      // Only after every listed segment of this device was ingested do the ETag cache and seen
      // vector move. A missing or mismatching segment leaves both untouched.
      if (etag !== null) this.#store.setRemoteHeadEtag(remoteId, etag);
      this.#store.setSeen(remoteId, head.lastSeq);
      this.#seen = { ...this.#seen, [remoteId]: Math.max(this.#seen[remoteId] ?? 0, head.lastSeq) };
      report.pulledDevices += 1;
      report.pulledSegments += ingested;
      this.#log('pull.device-complete', { remoteId, lastSeq: head.lastSeq, ingested });
    }
    return report;
  }

  // ------------------------------------------------------------------------------------ sync cycle

  /** Manual trigger: one cycle per device at a time; concurrent calls coalesce into one follow-up. */
  syncNow(options = {}) {
    return this.#enqueue(options.reason ?? 'manual', { force: true });
  }

  #enqueue(reason, { force = false } = {}) {
    if (this.#state === ENGINE_STATE.AUTH_REQUIRED) return Promise.reject(new AuthRequiredError());
    if (this.#stopped || this.#state === ENGINE_STATE.STOPPED) {
      return Promise.resolve({ status: 'STOPPED', skipped: true });
    }
    if (force) this.#cancelRetry();
    if (this.#running !== null) {
      this.#queued = true;
      return this.#running;
    }
    this.#queued = false;
    const running = this.#drain(reason);
    this.#running = running;
    running.then(
      () => { if (this.#running === running) this.#running = null; },
      () => { if (this.#running === running) this.#running = null; },
    );
    return running;
  }

  async #drain(reason) {
    let result;
    do {
      this.#queued = false;
      result = await this.#runCycle(reason);
    } while (
      this.#queued
      && !this.#stopped
      && this.#state !== ENGINE_STATE.AUTH_REQUIRED
      && this.#state !== ENGINE_STATE.STOPPED
    );
    return result;
  }

  async #runCycle(reason) {
    if (this.#state === ENGINE_STATE.AUTH_REQUIRED) throw new AuthRequiredError();
    if (this.#stopped) return { status: 'STOPPED', skipped: true };
    this.#state = ENGINE_STATE.SYNCING;
    this.#cycleCount += 1;
    const cycle = this.#cycleCount;
    const report = { reason, cycle, pushedSegments: 0, pulledSegments: 0 };
    try {
      await this.#hook('before-cycle', { reason, cycle });
      await this.#doBootstrap({ force: false });
      Object.assign(report, await this.#with409Recovery(() => this.#pushCore()));
      Object.assign(report, await this.#with409Recovery(() => this.#pullCore()));
      this.#retryAttempt = 0;
      this.#lastError = null;
      this.#lastCycle = report;
      if (!this.#stopped) this.#state = ENGINE_STATE.IDLE;
      this.#log('cycle.ok', report);
      return { status: this.#state, ...report };
    } catch (error) {
      this.#lastError = {
        code: typeof error.code === 'string' ? error.code : 'SYNC_ERROR',
        message: typeof error.message === 'string' ? error.message : String(error),
      };
      this.#log('cycle.error', this.#lastError);
      if (error instanceof AuthRequiredError) {
        this.#enterAuthRequired();
      } else if (this.#isTransportFailure(error)) {
        if (!this.#stopped) this.#state = ENGINE_STATE.IDLE;
        this.#scheduleRetry();
      } else if (!this.#stopped) {
        this.#state = ENGINE_STATE.IDLE;
      }
      throw error;
    }
  }

  #isTransportFailure(error) {
    if (error instanceof TransportError) return true;
    return typeof error.code === 'string'
      && ['SYNC_PUSH_RETRY_EXHAUSTED', 'SYNC_HEAD_CONFLICT', 'SYNC_HTTP_409'].includes(error.code);
  }

  async #with409Recovery(operation) {
    try {
      return await operation();
    } catch (error) {
      if (!is409(error)) throw error;
      this.#log('recovery.409', {});
      await this.#doBootstrap({ force: true });
      return operation();
    }
  }

  async #direct(operation) {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof AuthRequiredError) this.#enterAuthRequired();
      throw error;
    }
  }

  #enterAuthRequired() {
    this.#authRequired = true;
    this.#state = ENGINE_STATE.AUTH_REQUIRED;
    this.#queued = false;
    this.#cancelScheduled();
    this.#log('auth.required', {});
  }

  // --------------------------------------------------------------------------------- trigger layer

  /** Save trigger: debounced through the injectable scheduler. */
  notifySave() {
    if (this.#stopped || this.#state === ENGINE_STATE.AUTH_REQUIRED) return;
    if (this.#debounceHandle !== null) {
      this.#scheduler.clearTimeout(this.#debounceHandle);
      this.#debounceHandle = null;
    }
    this.#debounceHandle = this.#scheduler.setTimeout(() => {
      this.#debounceHandle = null;
      this.#trigger('save');
    }, this.#debounceMs);
    this.#log('trigger.save', { delayMs: this.#debounceMs });
  }

  /** Timer trigger: a recurring injectable-scheduler timer. */
  startTimer(intervalMs = this.#timerMs) {
    if (this.#stopped || this.#state === ENGINE_STATE.AUTH_REQUIRED) return false;
    if (!Number.isSafeInteger(intervalMs) || intervalMs < 1) {
      fail('SYNC_TIMER_INVALID', 'the timer interval must be a positive integer');
    }
    this.stopTimer();
    this.#timerMs = intervalMs;
    const schedule = () => {
      this.#timerHandle = this.#scheduler.setTimeout(() => {
        this.#timerHandle = null;
        if (this.#stopped || this.#state === ENGINE_STATE.AUTH_REQUIRED) return;
        this.#trigger('timer');
        schedule();
      }, intervalMs);
    };
    schedule();
    this.#log('timer.started', { intervalMs });
    return true;
  }

  stopTimer() {
    if (this.#timerHandle !== null) {
      this.#scheduler.clearTimeout(this.#timerHandle);
      this.#timerHandle = null;
    }
  }

  /** Stop every trigger and retry; nothing runs after this. An in-flight cycle finishes its step. */
  stop() {
    this.#stopped = true;
    this.#state = ENGINE_STATE.STOPPED;
    this.#queued = false;
    this.#cancelScheduled();
    this.#log('engine.stopped', {});
  }

  #trigger(reason) {
    if (this.#stopped || this.#state === ENGINE_STATE.AUTH_REQUIRED) return;
    if (this.#retryHandle !== null) return; // capped backoff governs retries; do not bypass it
    let promise;
    try {
      promise = this.#enqueue(reason);
    } catch {
      return;
    }
    this.#lastTrigger = promise;
    promise.then(
      () => { if (this.#lastTrigger === promise) this.#lastTrigger = null; },
      () => { if (this.#lastTrigger === promise) this.#lastTrigger = null; },
    );
  }

  /** New credential provider: leaves AUTH_REQUIRED and allows the next trigger to sync again. */
  setCredentialProvider(provider) {
    if (this.#credentials === null) {
      fail('SYNC_NO_CREDENTIAL_SOURCE', 'this engine has no credential source to update');
    }
    this.#credentials.set(provider);
    if (this.#state === ENGINE_STATE.AUTH_REQUIRED) {
      this.#state = ENGINE_STATE.IDLE;
      this.#authRequired = false;
      this.#retryAttempt = 0;
      this.#lastError = null;
      this.#log('auth.credentials-set', {});
    }
    return this.status();
  }

  #scheduleRetry() {
    if (this.#stopped || this.#state === ENGINE_STATE.AUTH_REQUIRED) return;
    if (this.#retryHandle !== null) {
      this.#scheduler.clearTimeout(this.#retryHandle);
      this.#retryHandle = null;
    }
    const delay = Math.min(this.#retryBaseMs * 2 ** this.#retryAttempt, this.#retryMaxMs);
    this.#retryAttempt += 1;
    this.#backoffHistory.push(delay);
    this.#nextRetryAt = this.#scheduler.now() + delay;
    this.#retryHandle = this.#scheduler.setTimeout(() => {
      this.#retryHandle = null;
      this.#nextRetryAt = null;
      this.#trigger('retry');
    }, delay);
    this.#log('retry.scheduled', { attempt: this.#retryAttempt, delay });
  }

  #cancelRetry() {
    if (this.#retryHandle !== null) {
      this.#scheduler.clearTimeout(this.#retryHandle);
      this.#retryHandle = null;
    }
    this.#nextRetryAt = null;
  }

  #cancelScheduled() {
    this.#cancelRetry();
    if (this.#debounceHandle !== null) {
      this.#scheduler.clearTimeout(this.#debounceHandle);
      this.#debounceHandle = null;
    }
    this.stopTimer();
  }

  /**
   * Await the running cycle and any trigger started through the scheduler. Deterministic because the
   * engine never uses real timers when the tests inject a manual scheduler.
   */
  async settle() {
    for (let index = 0; index < 1000; index += 1) {
      const running = this.#running;
      const trigger = this.#lastTrigger;
      if (running === null && trigger === null) {
        await Promise.resolve();
        if (this.#running === null && this.#lastTrigger === null) return;
        continue;
      }
      await Promise.allSettled([running, trigger].filter((item) => item !== null));
    }
    fail('SYNC_SETTLE_TIMEOUT', 'the engine did not come to rest');
  }

  // ------------------------------------------------------------------------------------------ paths

  #deviceRoot(deviceId) {
    return `${this.#root}/devices/${deviceId}`;
  }

  #ownDeviceRoot() {
    return this.#deviceRoot(this.#deviceId);
  }

  #headPath(deviceId) {
    return `${this.#deviceRoot(deviceId)}/HEAD.json`;
  }

  #segmentPath(name) {
    return `${this.#ownDeviceRoot()}/ops/${name}`;
  }

  #remoteSegmentPath(deviceId, name) {
    return `${this.#deviceRoot(deviceId)}/ops/${name}`;
  }

  #assertRequestPath(path) {
    if (path === '/LMS' || path === this.#root || path.startsWith(`${this.#root}/`)) return;
    fail('SYNC_PATH_OUT_OF_SCOPE', 'a request tried to leave the LMS vault root', { path });
  }

  // --------------------------------------------------------------------------------------- requests

  async #propfind(path, depth) {
    this.#assertRequestPath(path);
    const response = await this.#transport.propfind(path, depth);
    this.#log('request', { method: 'PROPFIND', path, status: response.status });
    return response;
  }

  async #get(path) {
    this.#assertRequestPath(path);
    const response = await this.#transport.get(path);
    this.#log('request', { method: 'GET', path, status: response.status });
    return response;
  }

  async #put(path, bytes, options = {}) {
    this.#assertRequestPath(path);
    const response = await this.#transport.put(path, bytes, options);
    this.#log('request', { method: 'PUT', path, status: response.status });
    return response;
  }

  async #mkcol(path) {
    this.#assertRequestPath(path);
    const response = await this.#transport.mkcol(path);
    this.#log('request', { method: 'MKCOL', path, status: response.status });
    return response;
  }

  // ----------------------------------------------------------------------------------- crash / logs

  async #hook(step, details = {}) {
    this.#stepHistory.push(step);
    const handler = typeof this.#hooks[step] === 'function' ? this.#hooks[step] : this.#hooks.onStep;
    if (typeof handler === 'function') await handler({ step, ...details });
  }

  #log(event, data = {}) {
    const entry = Object.freeze({ event, at: this.#now(), cycle: this.#cycleCount, ...data });
    this.#logs.push(entry);
    if (this.#logger !== null) {
      if (typeof this.#logger === 'function') this.#logger(entry);
      else if (typeof this.#logger.log === 'function') this.#logger.log(entry);
    }
  }

  // ------------------------------------------------------------------------------------ restoration

  #restoreFromStore() {
    const own = this.#store.ownOps();
    const unpacked = this.#store.unpackedOwnOps();
    try {
      // WP-SYNC-1 additive method: replay the own op log, restore lastSeq and re-queue only the ops
      // that are not already covered by a stored segment.
      this.#replica.restoreLocal(own, { pending: unpacked });
      for (const remoteId of this.#store.remoteDeviceIds()) {
        for (const segment of this.#store.remoteSegments(remoteId)) {
          this.#replica.ingestSegment(remoteId, segment.bytes, segment.entry);
        }
      }
    } catch (error) {
      const cause = typeof error.code === 'string' ? error.code : 'SYNC_ERROR';
      fail('SYNC_RESTORE_FAILED', `the local store could not be replayed into a replica (${cause})`, {
        cause,
      });
    }
    this.#seen = this.#store.seen();
    this.#log('engine.restored', {
      ownOps: own.length,
      unpacked: unpacked.length,
      remoteDevices: this.#store.remoteDeviceIds().length,
    });
  }
}
