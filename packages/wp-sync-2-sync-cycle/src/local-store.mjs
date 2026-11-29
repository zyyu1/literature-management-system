// Device-local durable store for WP-SYNC-2 (DESIGN §1).
//
// The "disk" is one in-memory object. It is handed unchanged to a new engine after a simulated crash,
// so every write here is durable for the lifetime of the process and every record is replaced
// atomically: a record is built completely and then stored with a single Map/array assignment. A
// crash can therefore leave an old record or a new record, never a half-written one.
//
// Records:
//   * every own op (validated by WP-SYNC-1 and created by this device only);
//   * built segments with a stable local id and state built -> uploaded -> verified -> listed;
//   * the last HEAD this device published (and the ETag it was read with, when known);
//   * per remote device the fetched immutable segment bytes (persisted BEFORE ingest, so a restart
//     can rebuild the replica graph without re-downloading history), their HEAD ETag cache and the
//     `seen` vector entry;
//   * the `seen` vector that goes into the next own HEAD.
//
// There is no file system, no serialization to disk and no credential. The store never holds a
// credential and never will: credentials live only in the injected provider used by the transport.
import { isId128 } from '../../wp-sync-1-oplog-core/src/ids.mjs';

export class LocalStoreError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'LocalStoreError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new LocalStoreError(code, message, details);
}

function copyBytes(bytes) {
  if (bytes === null || bytes === undefined) return null;
  if (typeof bytes === 'string') return Buffer.from(bytes, 'utf8');
  if (bytes instanceof Uint8Array) return Buffer.from(bytes);
  fail('LOCAL_BYTES_INVALID', 'segment bytes must be a string, Buffer or Uint8Array');
}

function validateEntry(entry) {
  if (entry === null || typeof entry !== 'object') fail('LOCAL_ENTRY_INVALID', 'a segment entry must be an object');
  const { name, sha256, firstSeq, lastSeq } = entry;
  if (typeof name !== 'string' || name.length === 0) fail('LOCAL_ENTRY_INVALID', 'entry.name must be a non-empty string');
  if (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
    fail('LOCAL_ENTRY_INVALID', 'entry.sha256 must be 64 lowercase hex characters');
  }
  if (!Number.isSafeInteger(firstSeq) || firstSeq < 1) fail('LOCAL_ENTRY_INVALID', 'entry.firstSeq must be >= 1');
  if (!Number.isSafeInteger(lastSeq) || lastSeq < firstSeq) fail('LOCAL_ENTRY_INVALID', 'entry.lastSeq must be >= firstSeq');
  return Object.freeze({ name, sha256, firstSeq, lastSeq });
}

export const SEGMENT_STATES = Object.freeze(['built', 'uploaded', 'verified', 'listed']);

export class LocalStore {
  #deviceId;
  #vaultId;
  #ownOps = [];
  #segments = new Map();
  #segmentSequence = 0;
  #ownHead = null;
  #remote = new Map();
  #seen = {};

  constructor({ deviceId, vaultId } = {}) {
    if (!isId128(deviceId)) fail('LOCAL_DEVICE_INVALID', 'deviceId must be a 128-bit lowercase hex id');
    if (typeof vaultId !== 'string' || vaultId.length === 0) fail('LOCAL_VAULT_INVALID', 'vaultId must be a non-empty string');
    this.#deviceId = deviceId;
    this.#vaultId = vaultId;
  }

  get deviceId() { return this.#deviceId; }
  get vaultId() { return this.#vaultId; }

  // ------------------------------------------------------------------------------------ own op log

  /** Durably append one validated own op. Re-recording the exact same opId is idempotent. */
  recordOwnOp(op) {
    if (op === null || typeof op !== 'object') fail('LOCAL_OP_INVALID', 'an op must be an object');
    if (op.deviceId !== this.#deviceId) {
      fail('LOCAL_FOREIGN_OP', 'the local store only holds ops of its own device', { deviceId: op.deviceId });
    }
    if (this.#ownOps.some((existing) => existing.opId === op.opId)) return this.ownOp(op.opId);
    const record = Object.freeze({ ...op });
    this.#ownOps = [...this.#ownOps, record];
    return record;
  }

  ownOps() {
    return [...this.#ownOps];
  }

  ownOp(opId) {
    return this.#ownOps.find((op) => op.opId === opId) ?? null;
  }

  /**
   * Own ops that are not covered by any built segment. Coverage is derived from the immutable
   * firstSeq..lastSeq interval, so no second cross-record write can be lost in a crash.
   */
  unpackedOwnOps() {
    const covered = [];
    for (const record of this.#segments.values()) covered.push([record.firstSeq, record.lastSeq]);
    return this.#ownOps.filter((op) => !covered.some(([first, last]) => op.seq >= first && op.seq <= last));
  }

  // -------------------------------------------------------------------------------------- segments

  putSegment({ name, bytes, sha256, firstSeq, lastSeq, state = 'built' }) {
    if (typeof name !== 'string' || name.length === 0) fail('LOCAL_SEGMENT_INVALID', 'segment name is required');
    if (!SEGMENT_STATES.includes(state)) fail('LOCAL_SEGMENT_STATE', `unknown segment state ${state}`);
    const payload = copyBytes(bytes);
    if (payload === null) fail('LOCAL_SEGMENT_INVALID', 'segment bytes are required');
    this.#segmentSequence += 1;
    const id = `seg-${this.#segmentSequence}-${firstSeq}-${lastSeq}`;
    const record = Object.freeze({
      id, name, bytes: payload, sha256, firstSeq, lastSeq, state,
    });
    this.#segments.set(id, record);
    return record;
  }

  segment(id) {
    return this.#segments.get(id) ?? null;
  }

  segments() {
    return [...this.#segments.values()].sort((left, right) => left.firstSeq - right.firstSeq);
  }

  unlistedSegments() {
    return this.segments().filter((record) => record.state !== 'listed');
  }

  setSegmentState(id, state) {
    if (!SEGMENT_STATES.includes(state)) fail('LOCAL_SEGMENT_STATE', `unknown segment state ${state}`);
    const current = this.#segments.get(id);
    if (!current) fail('LOCAL_SEGMENT_UNKNOWN', `no segment ${id}`);
    const next = Object.freeze({ ...current, state });
    this.#segments.set(id, next);
    return next;
  }

  /** Rename the remote segment (a collision, lost response or corruption forces a fresh name). */
  renameSegment(id, name, reason = null) {
    if (typeof name !== 'string' || name.length === 0) fail('LOCAL_SEGMENT_INVALID', 'segment name is required');
    const current = this.#segments.get(id);
    if (!current) fail('LOCAL_SEGMENT_UNKNOWN', `no segment ${id}`);
    if (current.name === name) fail('LOCAL_SEGMENT_SAME_NAME', 'a rename must choose a different name');
    const next = Object.freeze({ ...current, name, state: 'built', reason });
    this.#segments.set(id, next);
    return next;
  }

  // ---------------------------------------------------------------------------------------- own HEAD

  setOwnHead(head, etag = null) {
    if (head !== null && typeof head !== 'object') fail('LOCAL_HEAD_INVALID', 'own HEAD must be an object or null');
    this.#ownHead = Object.freeze({
      head: head === null ? null : Object.freeze({ ...head }),
      etag: etag === null ? null : String(etag),
    });
    return this.#ownHead;
  }

  ownHead() {
    return this.#ownHead;
  }

  // ------------------------------------------------------------------------------------ remote state

  #remoteRecord(deviceId, create = false) {
    if (!isId128(deviceId)) fail('LOCAL_REMOTE_DEVICE_INVALID', 'remote deviceId must be a 128-bit id');
    let record = this.#remote.get(deviceId);
    if (!record && create) {
      record = Object.freeze({ headEtag: null, segments: Object.freeze([]) });
      this.#remote.set(deviceId, record);
    }
    return record ?? null;
  }

  remoteDeviceIds() {
    return [...this.#remote.keys()].sort();
  }

  /** Persist fetched bytes + entry BEFORE applying them (crash-safe replay source). */
  recordRemoteSegment(deviceId, entry, bytes) {
    const normalEntry = validateEntry(entry);
    const payload = copyBytes(bytes);
    const existing = this.#remoteRecord(deviceId, true);
    const without = existing.segments.filter((segment) => segment.entry.name !== normalEntry.name);
    const segments = [...without, Object.freeze({ entry: normalEntry, bytes: payload })]
      .sort((left, right) => left.entry.firstSeq - right.entry.firstSeq);
    this.#remote.set(deviceId, Object.freeze({ headEtag: existing.headEtag, segments: Object.freeze(segments) }));
    return normalEntry;
  }

  remoteSegments(deviceId) {
    const record = this.#remoteRecord(deviceId);
    if (!record) return [];
    return record.segments.map((segment) => ({ entry: segment.entry, bytes: Buffer.from(segment.bytes) }));
  }

  fetchedSegmentNames(deviceId) {
    const record = this.#remoteRecord(deviceId);
    if (!record) return [];
    return record.segments.map((segment) => segment.entry.name);
  }

  setRemoteHeadEtag(deviceId, etag) {
    const existing = this.#remoteRecord(deviceId, true);
    this.#remote.set(deviceId, Object.freeze({
      headEtag: etag === null || etag === undefined ? null : String(etag),
      segments: existing.segments,
    }));
    return this.#remote.get(deviceId).headEtag;
  }

  remoteHeadEtag(deviceId) {
    return this.#remoteRecord(deviceId)?.headEtag ?? null;
  }

  // -------------------------------------------------------------------------------------------- seen

  /** Set one seen entry atomically; lower values never regress. */
  setSeen(deviceId, seq) {
    if (!isId128(deviceId)) fail('LOCAL_SEEN_INVALID', 'seen keys must be 128-bit device ids');
    if (!Number.isSafeInteger(seq) || seq < 0) fail('LOCAL_SEEN_INVALID', 'seen values must be non-negative integers');
    const current = this.#seen[deviceId] ?? 0;
    this.#seen = Object.freeze({ ...this.#seen, [deviceId]: Math.max(current, seq) });
    return this.#seen;
  }

  seen() {
    return { ...this.#seen };
  }

  // ------------------------------------------------------------------------------------ diagnostics

  /** A plain snapshot for tests and for credential-leak scans. Contains no bytes and no secrets. */
  toJSON() {
    return {
      deviceId: this.#deviceId,
      vaultId: this.#vaultId,
      ownOpIds: this.#ownOps.map((op) => op.opId),
      segmentCount: this.#segments.size,
      segments: this.segments().map(({ name, sha256, firstSeq, lastSeq, state }) => ({
        name, sha256, firstSeq, lastSeq, state,
      })),
      ownHead: this.#ownHead === null ? null : { etag: this.#ownHead.etag, lastSeq: this.#ownHead.head?.lastSeq ?? null },
      remoteDevices: this.remoteDeviceIds().map((deviceId) => ({
        deviceId,
        fetched: this.fetchedSegmentNames(deviceId),
        headEtag: this.remoteHeadEtag(deviceId),
      })),
      seen: this.seen(),
    };
  }
}
