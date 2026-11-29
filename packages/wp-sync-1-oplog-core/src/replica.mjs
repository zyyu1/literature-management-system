// In-memory per-device replica for WP-SYNC-1.
//
// A replica owns exactly one deviceId. It generates local ops (create/edit/delete/resolve), keeps the
// ones not yet packed into a segment in `pendingOps()`, packs its own ops into immutable segments
// (never for another deviceId), ingests segments with all-or-nothing structural/hash validation, and
// exposes a deterministic `state()`.
//
// There is no network, no transport, no filesystem persistence and no real data. Everything lives in
// memory for the duration of the process.
import { randomBytes as nodeRandomBytes } from 'node:crypto';
import { stableClone } from './canonical.mjs';
import { IdSource, isId128 } from './ids.mjs';
import { HybridClock } from './hlc.mjs';
import { buildOp, OpError } from './op.mjs';
import { VersionGraph, GraphError } from './graph.mjs';
import {
  encodeSegment, decodeSegment, segmentName, segmentSha256, SEGMENT_MAX_BYTES,
} from './segment.mjs';
import { validateSegmentEntry } from './head.mjs';

export class ReplicaError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'ReplicaError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new ReplicaError(code, message, details);
}

function toBytes(bytes) {
  if (typeof bytes === 'string') return Buffer.from(bytes, 'utf8');
  if (bytes instanceof Uint8Array) return Buffer.from(bytes);
  fail('REPLICA_SEGMENT_INPUT_INVALID', 'segment bytes must be a string, Buffer or Uint8Array');
}

export class Replica {
  /**
   * @param {object} [options]
   * @param {string} [options.deviceId] 128-bit device id; random when omitted
   * @param {() => number} [options.now] injectable wall clock
   * @param {(count: number) => Uint8Array} [options.randomBytes] injectable RNG for deterministic tests
   * @param {number} [options.maxSkewMs] HLC skew tolerance
   */
  constructor({ deviceId, now, randomBytes, maxSkewMs } = {}) {
    this.ids = new IdSource({ randomBytes: randomBytes ?? nodeRandomBytes });
    this.deviceId = deviceId ?? this.ids.deviceId();
    if (!isId128(this.deviceId)) fail('REPLICA_INVALID_DEVICE_ID', 'deviceId must be a 128-bit lowercase hex id');
    this.clock = new HybridClock({ now, maxSkewMs });
    this.graph = new VersionGraph();
    this.lastSeq = 0;
    this.outbox = [];
    this.builtSegments = [];
    /** @type {Map<string, Map<number, string>>} applied opId registry per device */
    this.seqIndex = new Map();
  }

  #registerSeq(op) {
    const bySeq = this.seqIndex.get(op.deviceId) ?? new Map();
    bySeq.set(op.seq, op.opId);
    this.seqIndex.set(op.deviceId, bySeq);
  }

  #localOp(kind, { noteId, parents, body, choice }) {
    const seq = this.lastSeq + 1;
    const op = buildOp({
      opId: this.ids.opId(),
      deviceId: this.deviceId,
      seq,
      hlc: this.clock.tick(),
      kind,
      noteId,
      parents,
      body,
      choice,
    });
    const result = this.graph.apply(op);
    if (result.status !== 'applied') {
      fail('REPLICA_LOCAL_APPLY_FAILED', 'a locally generated op was not applied', {
        opId: op.opId, status: result.status,
      });
    }
    this.lastSeq = seq;
    this.#registerSeq(op);
    this.outbox.push(op);
    return op;
  }

  #requireNote(noteId) {
    const note = this.graph.note(noteId);
    if (!note || note.versionCount === 0) {
      fail('REPLICA_NOTE_UNKNOWN', `no applied version exists for note ${JSON.stringify(noteId)}`);
    }
    return note;
  }

  #singleHead(noteId) {
    const note = this.#requireNote(noteId);
    const heads = note.headIds();
    if (heads.length > 1) {
      fail('REPLICA_CONFLICT_UNRESOLVED', 'the note has an unresolved conflict; resolve it first', {
        noteId, heads,
      });
    }
    if (heads.length !== 1) fail('REPLICA_NOTE_UNKNOWN', `note ${JSON.stringify(noteId)} has no head`);
    return { note, head: heads[0] };
  }

  /** Create a note. The returned op is already applied locally and queued for the next segment. */
  createNote({ noteId, body } = {}) {
    const id = noteId ?? this.ids.noteId();
    if (this.graph.note(id)) fail('REPLICA_NOTE_EXISTS', `note ${JSON.stringify(id)} already exists`);
    return this.#localOp('create', { noteId: id, parents: [], body });
  }

  /** Edit a note whose state has exactly one head. */
  editNote(noteId, body) {
    const { head } = this.#singleHead(noteId);
    return this.#localOp('edit', { noteId, parents: [head], body });
  }

  /** Delete a note whose state has exactly one head. */
  deleteNote(noteId) {
    const { head } = this.#singleHead(noteId);
    return this.#localOp('delete', { noteId, parents: [head], body: null });
  }

  /**
   * Resolve the current conflict on a note. `choice` is "merge" (with a user-supplied whole-note body)
   * or "keep:<versionId>" (the target must be one of the current heads; its body is copied
   * byte-for-byte). The op names every current head as a parent, so any device may resolve.
   */
  resolveNote(noteId, { choice, body } = {}) {
    const note = this.#requireNote(noteId);
    const heads = note.headIds();
    if (heads.length < 2) fail('REPLICA_NO_CONFLICT', 'the note has no conflict to resolve', { noteId, heads });
    let normalisedChoice;
    let resolutionBody;
    if (choice === 'merge') {
      normalisedChoice = 'merge';
      resolutionBody = body;
    } else if (typeof choice === 'string' && choice.startsWith('keep:')) {
      const target = choice.slice('keep:'.length);
      if (!heads.includes(target)) {
        fail('REPLICA_KEEP_TARGET_NOT_HEAD', 'keep target must be one of the current heads', { target, heads });
      }
      const targetView = note.versionView(target);
      normalisedChoice = `keep:${target}`;
      resolutionBody = stableClone(targetView.body);
    } else {
      fail('REPLICA_CHOICE_INVALID', 'choice must be "merge" or "keep:<versionId>"');
    }
    return this.#localOp('resolve', { noteId, parents: heads, body: resolutionBody, choice: normalisedChoice });
  }

  /** Local ops not yet packed into a segment (the push queue). */
  pendingOps() {
    return [...this.outbox];
  }

  /** Ops held back because a parent has not arrived yet (graph-level pending list). */
  pendingParentOps() {
    return this.graph.pendingOps();
  }

  /**
   * Pack every queued local op into one immutable segment. The segment is always for this replica's
   * own deviceId; asking for another deviceId is refused.
   */
  buildSegment(options = {}) {
    const target = options.deviceId ?? this.deviceId;
    if (target !== this.deviceId) {
      fail('REPLICA_FOREIGN_SEGMENT_GENERATION', 'a replica never generates a segment for another device', {
        requested: target, own: this.deviceId,
      });
    }
    if (this.outbox.length === 0) fail('REPLICA_NO_PENDING_OPS', 'there are no local ops to pack');
    const ops = [...this.outbox];
    for (const op of ops) {
      if (op.deviceId !== this.deviceId) {
        fail('REPLICA_FOREIGN_SEGMENT_GENERATION', 'a queued op belongs to another device', { opId: op.opId });
      }
    }
    const bytes = encodeSegment(ops);
    const name = segmentName(ops[0].seq, this.ids.segmentSuffix());
    const sha256 = segmentSha256(bytes);
    const firstSeq = ops[0].seq;
    const lastSeq = ops[ops.length - 1].seq;
    const entry = Object.freeze({ name, sha256, firstSeq, lastSeq });
    const segment = Object.freeze({
      name, deviceId: this.deviceId, bytes, sha256, firstSeq, lastSeq, entry,
    });
    this.outbox = [];
    this.builtSegments.push(segment);
    return segment;
  }

  /**
   * Ingest one segment fetched from another device (or re-ingested from this one). Structural
   * validation and the sha256 check are all-or-nothing: any failure throws before any state change.
   * Individual op-level refusals (e.g. a parent cycle) are reported and do not abort the rest.
   */
  ingestSegment(deviceId, bytes, headEntry) {
    if (!isId128(deviceId)) fail('REPLICA_INVALID_DEVICE_ID', 'segment deviceId must be a 128-bit id');
    const entry = validateSegmentEntry(headEntry);
    const raw = toBytes(bytes);
    if (raw.length > SEGMENT_MAX_BYTES) {
      fail('REPLICA_SEGMENT_TOO_LARGE', `segment is ${raw.length} bytes; the limit is ${SEGMENT_MAX_BYTES}`);
    }
    const actualSha = segmentSha256(raw);
    if (actualSha !== entry.sha256) {
      fail('REPLICA_SEGMENT_HASH_MISMATCH', 'segment sha256 does not match the HEAD entry', {
        expected: entry.sha256, actual: actualSha,
      });
    }
    const ops = decodeSegment(raw);
    for (const op of ops) {
      if (op.deviceId !== deviceId) {
        fail('REPLICA_FOREIGN_SEGMENT', 'segment ops belong to a different device than the one requested', {
          requested: deviceId, actual: op.deviceId,
        });
      }
    }
    if (ops[0].seq !== entry.firstSeq || ops[ops.length - 1].seq !== entry.lastSeq
      || ops.length !== entry.lastSeq - entry.firstSeq + 1) {
      fail('REPLICA_SEGMENT_RANGE_MISMATCH', 'segment seq interval does not match the HEAD entry', {
        expected: { firstSeq: entry.firstSeq, lastSeq: entry.lastSeq },
        actual: { firstSeq: ops[0].seq, lastSeq: ops[ops.length - 1].seq, count: ops.length },
      });
    }
    const existingSeqs = this.seqIndex.get(deviceId);
    for (const op of ops) {
      if (existingSeqs && existingSeqs.has(op.seq) && existingSeqs.get(op.seq) !== op.opId) {
        fail('REPLICA_SEQ_CONFLICT', 'a device seq is already used by a different op', {
          deviceId, seq: op.seq, existingOpId: existingSeqs.get(op.seq),
        });
      }
    }

    const sorted = [...ops].sort((left, right) => {
      if (left.hlc.wall !== right.hlc.wall) return left.hlc.wall < right.hlc.wall ? -1 : 1;
      if (left.hlc.counter !== right.hlc.counter) return left.hlc.counter < right.hlc.counter ? -1 : 1;
      return left.seq === right.seq ? 0 : left.seq < right.seq ? -1 : 1;
    });
    const report = {
      deviceId, name: entry.name, ops: ops.length, applied: 0, duplicate: 0, pending: 0, refused: 0, rejected: [],
    };
    for (const op of sorted) {
      this.clock.receive(op.hlc);
      try {
        const result = this.graph.apply(op);
        if (result.status === 'applied') {
          this.#registerSeq(op);
          report.applied += 1;
        } else if (result.status === 'duplicate') {
          report.duplicate += 1;
        } else if (result.status === 'pending') {
          report.pending += 1;
        } else if (result.status === 'refused-duplicate') {
          report.refused += 1;
        }
      } catch (error) {
        if (error instanceof GraphError || error instanceof OpError) {
          report.refused += 1;
          report.rejected.push({ opId: op.opId, code: error.code });
        } else {
          throw error;
        }
      }
    }
    return report;
  }

  /**
   * Restore this replica's own op log after a crash (additive WP-SYNC-2 support). The ops must be this
   * device's own ops, contiguous from seq 1; `pending` is the subset not yet packed into a segment.
   * Applies every op in seq order, restores `lastSeq` and the queue; existing API is unchanged.
   */
  restoreLocal(ops, options = {}) {
    if (!Array.isArray(ops)) fail('REPLICA_RESTORE_INPUT_INVALID', 'ops must be an array of local ops');
    const sorted = [...ops].sort((left, right) => left.seq - right.seq);
    const seen = new Set();
    for (const op of sorted) {
      if (!op || typeof op !== 'object') fail('REPLICA_RESTORE_INPUT_INVALID', 'every restored op must be an object');
      if (op.deviceId !== this.deviceId) {
        fail('REPLICA_RESTORE_FOREIGN_OP', 'restored ops must belong to this device', { opId: op.opId });
      }
      if (!Number.isSafeInteger(op.seq) || op.seq < 1) {
        fail('REPLICA_RESTORE_INPUT_INVALID', 'restored op seq must be a positive integer', { opId: op.opId });
      }
      if (seen.has(op.seq)) fail('REPLICA_RESTORE_DUPLICATE_SEQ', 'two restored ops share a seq', { seq: op.seq });
      seen.add(op.seq);
      if (op.seq !== this.lastSeq + 1) {
        fail('REPLICA_RESTORE_SEQ_GAP', 'restored ops must be contiguous from seq 1', {
          expected: this.lastSeq + 1, actual: op.seq,
        });
      }
      this.clock.receive(op.hlc);
      const result = this.graph.apply(op);
      if (result.status !== 'applied' && result.status !== 'pending') {
        fail('REPLICA_RESTORE_APPLY_FAILED', 'a restored op was not applied', {
          opId: op.opId, status: result.status,
        });
      }
      this.#registerSeq(op);
      this.lastSeq = op.seq;
    }
    const pending = options.pending ?? [];
    if (!Array.isArray(pending)) fail('REPLICA_RESTORE_INPUT_INVALID', 'pending must be an array');
    for (const op of pending) {
      if (!op || op.deviceId !== this.deviceId) {
        fail('REPLICA_RESTORE_FOREIGN_OP', 'pending ops must belong to this device', { opId: op?.opId });
      }
    }
    this.outbox = [...pending];
    return { restored: sorted.length, pending: this.outbox.length };
  }

  /** Deterministic observable state; identical across replicas that applied the same op set. */
  state() {
    return this.graph.state();
  }

  /** Diagnostic list of ops refused for graph reasons (cycles, keep-body mismatch, ...). */
  refusedOps() {
    return this.graph.refusedOps();
  }
}
