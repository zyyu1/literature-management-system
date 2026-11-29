// Per-note version graph for WP-SYNC-1 (sync design §4, model §8).
//
// A version is an op that produced content; versionId = opId. For one note:
//   * heads are the applied versions that no applied op names as a parent;
//   * an edit whose parents equal the single head fast-forwards;
//   * more than one head is a conflict and EVERY head body is retained and exposed;
//   * a resolve whose parents cover all heads becomes the single new head (keep:<versionId> must
//     copy that head's body byte-for-byte; merge carries the user body);
//   * concurrent resolves of the same conflict are simply a new conflict between both resolutions;
//   * delete versus edit is a conflict and the edit is the default display head while the delete is
//     retained;
//   * application order is (hlc, deviceId, seq); state depends only on the op set, never on segment
//     arrival order, and duplicate delivery is idempotent;
//   * an op whose parent is not applied yet is pending until the parent arrives, a parent cycle is
//     refused, and an op reusing a device seq for a different op is refused.
//
// Heads are computed structurally from the applied op set, so the result is independent of arrival
// order. Invalid ops are refused with a dedicated GRAPH_* code and leave state unchanged.
import { canonicalJson, stableClone } from './canonical.mjs';
import { compareByOrder } from './hlc.mjs';
import { validateOp } from './op.mjs';

export class GraphError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'GraphError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new GraphError(code, message, details);
}

function asRecord(op) {
  return { op };
}

function sortRecords(records) {
  return [...records].sort((left, right) => compareByOrder(left.op, right.op));
}

function cloneBody(body) {
  return body === null ? null : stableClone(body);
}

// MUTATION HOOK (computeHeads): the head set is a pure set function over applied versions.
function computeHeads(versions) {
  const parented = new Set();
  for (const version of versions) {
    for (const parent of version.op.parents) parented.add(parent);
  }
  const heads = versions.filter((version) => !parented.has(version.op.opId));
  return sortRecords(heads);
}

// MUTATION HOOK (chooseDisplay): an edit beats a concurrent delete by default, and a delete-only head
// set means the note is deleted.
function chooseDisplay(heads) {
  const withBody = heads.filter((version) => version.op.kind !== 'delete');
  const pool = withBody.length > 0 ? withBody : heads;
  return pool.length > 0 ? pool[pool.length - 1] : null;
}

// Iterative-friendly recursive DFS returning every pending op that lies on a parent cycle.
function findCycleNodes(pending) {
  const colour = new Map();
  const stack = [];
  const onCycle = new Set();
  const visit = (opId) => {
    const state = colour.get(opId) ?? 0;
    if (state === 1) {
      const start = stack.indexOf(opId);
      for (let index = start; index < stack.length; index += 1) onCycle.add(stack[index]);
      return;
    }
    if (state === 2) return;
    colour.set(opId, 1);
    stack.push(opId);
    for (const parent of pending.get(opId).parents) {
      if (pending.has(parent)) visit(parent);
    }
    stack.pop();
    colour.set(opId, 2);
  };
  for (const opId of pending.keys()) {
    if ((colour.get(opId) ?? 0) === 0) visit(opId);
  }
  return onCycle;
}

function summarisePending(op) {
  return {
    opId: op.opId,
    deviceId: op.deviceId,
    seq: op.seq,
    kind: op.kind,
    parents: [...op.parents],
  };
}

/** One note's version graph. */
export class NoteGraph {
  constructor(noteId) {
    this.noteId = noteId;
    /** @type {Map<string, {op: object}>} */
    this.versions = new Map();
    /** @type {Map<string, object>} */
    this.pending = new Map();
    /** @type {Map<string, {op: object, code: string}>} */
    this.refused = new Map();
    /** @type {Map<string, Map<number, string>>} */
    this.seqIndex = new Map();
  }

  get versionCount() {
    return this.versions.size;
  }

  hasVersion(versionId) {
    return this.versions.has(versionId);
  }

  versionIds() {
    return sortRecords([...this.versions.values()]).map((version) => version.op.opId);
  }

  headIds() {
    return computeHeads([...this.versions.values()]).map((version) => version.op.opId);
  }

  pendingOps() {
    return sortRecords([...this.pending.values()].map(asRecord)).map((record) => record.op);
  }

  refusedOps() {
    return [...this.refused.entries()]
      .map(([opId, entry]) => ({ opId, code: entry.code, op: entry.op }))
      .sort((left, right) => (left.opId < right.opId ? -1 : left.opId > right.opId ? 1 : 0));
  }

  versionView(versionId) {
    const version = this.versions.get(versionId);
    if (!version) return null;
    const op = version.op;
    return {
      versionId: op.opId,
      kind: op.kind,
      deviceId: op.deviceId,
      seq: op.seq,
      hlc: { wall: op.hlc.wall, counter: op.hlc.counter },
      body: cloneBody(op.body),
      bodyHash: op.bodyHash,
      choice: op.choice ?? null,
    };
  }

  snapshot() {
    const versions = [...this.versions.values()];
    const heads = computeHeads(versions);
    const display = chooseDisplay(heads);
    return {
      noteId: this.noteId,
      versionCount: versions.length,
      versionIds: sortRecords(versions).map((version) => version.op.opId),
      conflict: heads.length > 1,
      headIds: heads.map((version) => version.op.opId),
      heads: heads.map((version) => this.versionView(version.op.opId)),
      displayVersionId: display === null ? null : display.op.opId,
      displayBody: display === null ? null : cloneBody(display.op.body),
      deleted: versions.length > 0 && heads.length > 0 && heads.every((version) => version.op.kind === 'delete'),
      pending: sortRecords([...this.pending.values()].map(asRecord)).map((record) => summarisePending(record.op)),
    };
  }

  /** Validate and apply one op. Returns {status: applied|pending|duplicate|refused-duplicate, ...}. */
  apply(input) {
    const op = validateOp(input);
    return this.#admit(op);
  }

  #admit(op) {
    const existing = this.versions.get(op.opId);
    if (existing) {
      if (canonicalJson(existing.op) !== canonicalJson(op)) {
        fail('GRAPH_OPID_CONFLICT', 'the same opId was already applied with different content', { opId: op.opId });
      }
      return { status: 'duplicate', opId: op.opId };
    }
    const refused = this.refused.get(op.opId);
    if (refused) {
      if (canonicalJson(refused.op) !== canonicalJson(op)) {
        fail('GRAPH_OPID_CONFLICT', 'the same opId was already refused with different content', { opId: op.opId });
      }
      return { status: 'refused-duplicate', opId: op.opId, code: refused.code };
    }
    const pending = this.pending.get(op.opId);
    if (pending) {
      if (canonicalJson(pending) !== canonicalJson(op)) {
        fail('GRAPH_OPID_CONFLICT', 'the same opId is already pending with different content', { opId: op.opId });
      }
      return { status: 'duplicate', opId: op.opId, pending: true };
    }

    const seqMap = this.seqIndex.get(op.deviceId);
    if (seqMap && seqMap.has(op.seq) && seqMap.get(op.seq) !== op.opId) {
      fail('GRAPH_SEQ_CONFLICT', 'that device seq is already used by another op', {
        deviceId: op.deviceId, seq: op.seq, existingOpId: seqMap.get(op.seq),
      });
    }
    if (op.parents.includes(op.opId)) {
      this.refused.set(op.opId, { op, code: 'GRAPH_CYCLE' });
      fail('GRAPH_CYCLE', 'an op must not name itself as a parent', { opIds: [op.opId] });
    }

    this.pending.set(op.opId, op);
    const cycleNodes = findCycleNodes(this.pending);
    if (cycleNodes.size > 0) {
      const opIds = [...cycleNodes].filter((opId) => this.pending.has(opId)).sort();
      for (const opId of opIds) {
        this.refused.set(opId, { op: this.pending.get(opId), code: 'GRAPH_CYCLE' });
        this.pending.delete(opId);
      }
      fail('GRAPH_CYCLE', 'parent cycle refused', { opIds });
    }

    const unknownParents = op.parents.filter((parent) => !this.versions.has(parent));
    if (unknownParents.length > 0) {
      return { status: 'pending', opId: op.opId, unknownParents };
    }

    const results = this.#drain();
    const mine = results.find((result) => result.opId === op.opId);
    if (!mine) {
      return { status: 'pending', opId: op.opId, unknownParents: [], appliedOpIds: [] };
    }
    if (mine.refused) fail(mine.refused, 'the op was refused while draining ready ops', { opId: op.opId });
    const appliedOpIds = results.filter((result) => !result.refused).map((result) => result.opId);
    const headIds = this.headIds();
    return {
      status: 'applied',
      opId: op.opId,
      fastForward: mine.fastForward,
      headIds,
      conflict: headIds.length > 1,
      appliedOpIds,
    };
  }

  #drain() {
    const results = [];
    let progress = true;
    while (progress) {
      progress = false;
      const ready = sortRecords(
        [...this.pending.values()]
          .filter((op) => op.parents.every((parent) => this.versions.has(parent)))
          .map(asRecord),
      );
      for (const record of ready) {
        const op = record.op;
        if (!this.pending.has(op.opId)) continue;
        try {
          const info = this.#applyOne(op);
          this.pending.delete(op.opId);
          results.push({ opId: op.opId, fastForward: info.fastForward });
          progress = true;
        } catch (error) {
          if (error instanceof GraphError) {
            this.pending.delete(op.opId);
            this.refused.set(op.opId, { op, code: error.code });
            results.push({ opId: op.opId, refused: error.code });
            progress = true;
          } else {
            throw error;
          }
        }
      }
    }
    return results;
  }

  #applyOne(op) {
    const parents = op.parents.map((parent) => this.versions.get(parent));
    for (const parent of parents) {
      if (compareByOrder(op, parent.op) <= 0) {
        fail('GRAPH_CAUSAL_ORDER', 'an op must sort after every parent it names', {
          opId: op.opId, parentId: parent.op.opId,
        });
      }
    }
    if (op.kind === 'resolve' && op.choice.startsWith('keep:')) {
      const targetId = op.choice.slice('keep:'.length);
      const target = this.versions.get(targetId);
      if (!target) fail('GRAPH_KEEP_TARGET_UNKNOWN', 'keep target is not applied', { target: targetId });
      if (canonicalJson(op.body) !== canonicalJson(target.op.body)) {
        fail('GRAPH_KEEP_BODY_MISMATCH', 'keep:<versionId> must copy that head body byte-for-byte', {
          target: targetId,
        });
      }
    }
    const seqMap = this.seqIndex.get(op.deviceId) ?? new Map();
    if (seqMap.has(op.seq) && seqMap.get(op.seq) !== op.opId) {
      fail('GRAPH_SEQ_CONFLICT', 'that device seq is already used by another op', {
        deviceId: op.deviceId, seq: op.seq,
      });
    }
    const beforeHeads = computeHeads([...this.versions.values()]).map((version) => version.op.opId);
    this.versions.set(op.opId, { op });
    seqMap.set(op.seq, op.opId);
    this.seqIndex.set(op.deviceId, seqMap);
    const afterHeads = computeHeads([...this.versions.values()]).map((version) => version.op.opId);
    const fastForward = (op.kind === 'edit' || op.kind === 'delete')
      && beforeHeads.length === 1
      && op.parents.length === 1
      && beforeHeads[0] === op.parents[0]
      && afterHeads.length === 1
      && afterHeads[0] === op.opId;
    return { fastForward };
  }
}

/** Multi-note version graph used by a replica. */
export class VersionGraph {
  constructor() {
    /** @type {Map<string, NoteGraph>} */
    this.notes = new Map();
    /** @type {Map<string, string>} applied opId -> noteId */
    this.opIndex = new Map();
    /** @type {Map<string, string>} admitted (applied or pending) opId -> noteId */
    this.opLocation = new Map();
  }

  note(noteId) {
    return this.notes.get(noteId) ?? null;
  }

  apply(input) {
    const op = validateOp(input);
    const locatedAt = this.opLocation.get(op.opId);
    if (locatedAt !== undefined && locatedAt !== op.noteId) {
      fail('GRAPH_OPID_CONFLICT', 'the same opId was admitted under a different note', {
        opId: op.opId, noteId: locatedAt,
      });
    }
    for (const parent of op.parents) {
      const parentNote = this.opLocation.get(parent);
      if (parentNote !== undefined && parentNote !== op.noteId) {
        fail('GRAPH_PARENT_NOTE_MISMATCH', 'a parent version belongs to a different note', {
          parent, parentNote, noteId: op.noteId,
        });
      }
    }
    let graph = this.notes.get(op.noteId);
    if (!graph) {
      graph = new NoteGraph(op.noteId);
      this.notes.set(op.noteId, graph);
    }
    this.opLocation.set(op.opId, op.noteId);
    const result = graph.apply(op);
    if (result.status === 'applied') {
      for (const appliedOpId of result.appliedOpIds) this.opIndex.set(appliedOpId, op.noteId);
    }
    return result;
  }

  pendingOps() {
    const pending = [];
    for (const graph of this.notes.values()) {
      for (const op of graph.pendingOps()) pending.push(op);
    }
    return sortRecords(pending.map(asRecord)).map(({ op }) => ({
      opId: op.opId,
      noteId: op.noteId,
      deviceId: op.deviceId,
      seq: op.seq,
      kind: op.kind,
      parents: [...op.parents],
    }));
  }

  refusedOps() {
    const refused = [];
    for (const graph of this.notes.values()) {
      for (const entry of graph.refusedOps()) {
        refused.push({ opId: entry.opId, noteId: graph.noteId, code: entry.code });
      }
    }
    return refused.sort((left, right) => (left.opId < right.opId ? -1 : left.opId > right.opId ? 1 : 0));
  }

  appliedCount() {
    return this.opIndex.size;
  }

  state() {
    const notes = [...this.notes.values()]
      .map((graph) => graph.snapshot())
      .sort((left, right) => (left.noteId < right.noteId ? -1 : left.noteId > right.noteId ? 1 : 0));
    return {
      appliedOps: this.appliedCount(),
      notes,
      pending: this.pendingOps(),
    };
  }
}
