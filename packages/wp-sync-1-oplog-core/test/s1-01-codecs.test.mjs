// S1-01 codecs: canonical JSON, op schema, segment codecs, hash mismatch and the 1 MiB cap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  canonicalJson, canonicalBytes, sha256Hex, stableClone, CanonicalError,
} from '../src/canonical.mjs';
import {
  buildOp, encodeOp, decodeOp, bodyHashFor, validateOp, OP_KEYS,
} from '../src/op.mjs';
import {
  encodeSegment, decodeSegment, segmentSha256, SEGMENT_MAX_BYTES, SegmentError,
} from '../src/segment.mjs';
import {
  DEVICE_A, DEVICE_B, NOTE, hexId, seededBytes, throwsCode,
} from '../support/helpers.mjs';
import {
  IdSource, isId128, randomId128, IdError,
} from '../src/ids.mjs';

const ID = (n) => hexId(n);
const HLC = (wall, counter = 0) => ({ wall, counter });

function createOp(overrides = {}) {
  return buildOp({
    opId: ID(1),
    deviceId: DEVICE_A,
    seq: 1,
    hlc: HLC(100),
    kind: 'create',
    noteId: NOTE,
    parents: [],
    body: { title: 'alpha', text: 'beta' },
    ...overrides,
  });
}

test('S1-01 canonical JSON sorts keys recursively, emits no whitespace and is UTF-8', () => {
  const value = { b: 1, a: { d: 2, c: [3, { z: 0, a: 1 }] }, u: 'h茅llo' };
  const expected = '{"a":{"c":[3,{"a":1,"z":0}],"d":2},"b":1,"u":"h茅llo"}';
  assert.equal(canonicalJson(value), expected);
  assert.deepEqual(canonicalBytes(value), Buffer.from(expected, 'utf8'));
  assert.equal(canonicalJson([true, false, null]), '[true,false,null]');
  assert.equal(canonicalJson('茅'), '"茅"');
  assert.equal(canonicalJson(-0), '0');
});

test('S1-01 canonical JSON is stable across key insertion order and hashes identically', () => {
  const left = { b: { y: 2, x: 1 }, a: [1, 2, 3] };
  const right = { a: [1, 2, 3], b: { x: 1, y: 2 } };
  assert.equal(canonicalJson(left), canonicalJson(right));
  assert.equal(sha256Hex(canonicalBytes(left)), sha256Hex(canonicalBytes(right)));
  const manual = createHash('sha256').update(Buffer.from(canonicalJson(left), 'utf8')).digest('hex');
  assert.equal(sha256Hex(canonicalJson(left)), manual);
  assert.deepEqual(stableClone(left), left);
});

test('S1-01 canonical JSON refuses non-JSON values, cycles and unsafe integers with dedicated codes', () => {
  throwsCode(() => canonicalJson(undefined), 'CANONICAL_TYPE');
  throwsCode(() => canonicalJson({ a: undefined }), 'CANONICAL_UNDEFINED');
  throwsCode(() => canonicalJson(Number.NaN), 'CANONICAL_NUMBER');
  throwsCode(() => canonicalJson(Number.POSITIVE_INFINITY), 'CANONICAL_NUMBER');
  throwsCode(() => canonicalJson(2 ** 53), 'CANONICAL_UNSAFE_INTEGER');
  throwsCode(() => canonicalJson(() => 1), 'CANONICAL_TYPE');
  throwsCode(() => canonicalJson(new Date(0)), 'CANONICAL_OBJECT');
  throwsCode(() => canonicalJson(new Map()), 'CANONICAL_OBJECT');
  throwsCode(() => canonicalJson([, 1]), 'CANONICAL_SPARSE_ARRAY');
  const cyclic = {};
  cyclic.self = cyclic;
  throwsCode(() => canonicalJson(cyclic), 'CANONICAL_CYCLE');
  assert.ok(new CanonicalError('X', 'y') instanceof Error);
});

test('S1-01 op encode/decode round-trips, stays canonical and computes bodyHash from canonical bytes', () => {
  const body = { z: 1, a: { y: 2, b: [3] } };
  const op = createOp({ body });
  const text = encodeOp(op);
  assert.equal(text, canonicalJson(JSON.parse(text)));
  const decoded = decodeOp(text);
  assert.deepEqual(decoded, op);
  assert.deepEqual([...Object.keys(decoded)].sort(), [...OP_KEYS].filter((key) => key !== 'choice').sort());
  assert.equal(op.bodyHash, sha256Hex(canonicalBytes(body)));
  assert.equal(op.bodyHash, bodyHashFor(body));
  assert.equal(bodyHashFor({ a: 1, b: 2 }), bodyHashFor({ b: 2, a: 1 }));
  const deleteOp = buildOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(101), kind: 'delete',
    noteId: NOTE, parents: [op.opId], body: null,
  });
  assert.equal(deleteOp.bodyHash, sha256Hex('null'));
  assert.deepEqual(decodeOp(Buffer.from(encodeOp(deleteOp), 'utf8')), deleteOp);
});

test('S1-01 a tampered bodyHash is refused', () => {
  const raw = JSON.parse(encodeOp(createOp()));
  raw.bodyHash = '0'.repeat(64);
  throwsCode(() => decodeOp(JSON.stringify(raw)), 'OP_BODY_HASH_MISMATCH');
  raw.bodyHash = 'not-a-hash';
  throwsCode(() => decodeOp(JSON.stringify(raw)), 'OP_INVALID_BODY_HASH');
});

test('S1-01 enc is reserved and any op carrying it is refused in v1', () => {
  const raw = JSON.parse(encodeOp(createOp()));
  raw.enc = null;
  throwsCode(() => decodeOp(JSON.stringify(raw)), 'OP_ENC_RESERVED');
  raw.enc = { algorithm: 'later' };
  throwsCode(() => decodeOp(JSON.stringify(raw)), 'OP_ENC_RESERVED');
  const direct = { ...raw };
  delete direct.enc;
  direct.enc = undefined;
  throwsCode(() => validateOp(direct), 'OP_ENC_RESERVED');
});

test('S1-01 the op schema is closed: unknown and missing keys are refused', () => {
  const raw = JSON.parse(encodeOp(createOp()));
  raw.surprise = 1;
  throwsCode(() => decodeOp(JSON.stringify(raw)), 'OP_UNKNOWN_KEY');
  const missing = JSON.parse(encodeOp(createOp()));
  delete missing.noteId;
  throwsCode(() => decodeOp(JSON.stringify(missing)), 'OP_MISSING_KEY');
  throwsCode(() => decodeOp('[]'), 'OP_NOT_OBJECT');
  throwsCode(() => decodeOp('{'), 'OP_DECODE_INVALID');
  throwsCode(() => decodeOp(3), 'OP_DECODE_INVALID');
});

test('S1-01 parents and body rules are closed per kind', () => {
  throwsCode(() => createOp({ parents: [ID(9)] }), 'OP_PARENTS_CREATE_NOT_EMPTY');
  throwsCode(() => createOp({ body: null }), 'OP_BODY_REQUIRED');
  throwsCode(() => createOp({ kind: 'edit', parents: [] }), 'OP_PARENTS_SINGLE_REQUIRED');
  throwsCode(() => createOp({ kind: 'edit', parents: [ID(9), ID(10)] }), 'OP_PARENTS_SINGLE_REQUIRED');
  throwsCode(() => createOp({ kind: 'edit', parents: [ID(9), ID(9)] }), 'OP_PARENTS_DUPLICATE');
  throwsCode(() => createOp({ kind: 'edit', parents: [ID(9)], body: null }), 'OP_BODY_REQUIRED');
  throwsCode(() => createOp({ kind: 'delete', parents: [ID(9)], body: { a: 1 } }), 'OP_BODY_DELETE_NOT_NULL');
  throwsCode(() => createOp({
    kind: 'resolve', parents: [ID(9)], body: { a: 1 }, choice: 'merge',
  }), 'OP_PARENTS_RESOLVE_MIN');
  throwsCode(() => createOp({ kind: 'nope', parents: [] }), 'OP_INVALID_KIND');
  throwsCode(() => createOp({ noteId: 'bad note id' }), 'OP_INVALID_NOTE_ID');
  throwsCode(() => createOp({ seq: 0 }), 'OP_INVALID_SEQ');
  throwsCode(() => createOp({ hlc: { wall: -1, counter: 0 } }), 'OP_INVALID_HLC');
  throwsCode(() => createOp({ opId: 'nope' }), 'OP_INVALID_OPID');
});

test('S1-01 resolve choice must be merge or keep:<versionId> naming a parent', () => {
  const parents = [ID(7), ID(8)];
  const keep = createOp({
    kind: 'resolve', parents, body: { chosen: true }, choice: `keep:${ID(7)}`,
  });
  assert.equal(keep.choice, `keep:${ID(7)}`);
  const merge = createOp({
    kind: 'resolve', parents, body: { merged: true }, choice: 'merge',
  });
  assert.equal(merge.choice, 'merge');
  throwsCode(() => createOp({ kind: 'resolve', parents, body: { a: 1 } }), 'OP_CHOICE_REQUIRED');
  throwsCode(() => createOp({
    kind: 'resolve', parents, body: { a: 1 }, choice: 'theirs',
  }), 'OP_CHOICE_INVALID');
  throwsCode(() => createOp({
    kind: 'resolve', parents, body: { a: 1 }, choice: `keep:${ID(9)}`,
  }), 'OP_CHOICE_TARGET_NOT_PARENT');
  throwsCode(() => createOp({ kind: 'edit', parents: [ID(1)], choice: 'merge' }), 'OP_CHOICE_NOT_ALLOWED');
});

test('S1-01 segment encode/decode round-trips canonically and hashes exact bytes', () => {
  const first = createOp({ opId: ID(1), seq: 1, hlc: HLC(1) });
  const second = buildOp({
    opId: ID(2), deviceId: DEVICE_A, seq: 2, hlc: HLC(2), kind: 'edit',
    noteId: NOTE, parents: [first.opId], body: { title: 'edited' },
  });
  const bytes = encodeSegment([first, second]);
  const decoded = decodeSegment(bytes);
  assert.deepEqual(decoded, [first, second]);
  assert.equal(canonicalJson(decoded), bytes.toString('utf8'));
  assert.equal(segmentSha256(bytes), sha256Hex(bytes));
  assert.deepEqual(decodeSegment(bytes.toString('utf8')), [first, second]);
});

test('S1-01 the 1 MiB segment cap is enforced', () => {
  const huge = createOp({ body: { text: 'x'.repeat(SEGMENT_MAX_BYTES) } });
  throwsCode(() => encodeSegment([huge]), 'SEGMENT_TOO_LARGE');
  assert.ok(new SegmentError('X', 'y') instanceof Error);
});

test('S1-01 ids are 128-bit random hex and reproducible with an injected RNG', () => {
  const source = new IdSource({ randomBytes: seededBytes(5) });
  const opId = source.opId();
  const deviceId = source.deviceId();
  const suffix = source.segmentSuffix();
  for (const id of [opId, deviceId, suffix]) {
    assert.match(id, /^[0-9a-f]{32}$/);
    assert.equal(isId128(id), true);
  }
  assert.equal(new Set([opId, deviceId, suffix]).size, 3);
  const replay = new IdSource({ randomBytes: seededBytes(5) });
  assert.deepEqual([replay.opId(), replay.deviceId(), replay.segmentSuffix()], [opId, deviceId, suffix]);
  assert.equal(isId128('A'.repeat(32)), false);
  assert.equal(isId128('a'.repeat(31)), false);
  assert.equal(randomId128(seededBytes(9)).length, 32);
  throwsCode(() => new IdSource({ randomBytes: () => new Uint8Array(8) }).id128(), 'ID_RNG_INVALID');
  throwsCode(() => new IdSource({ randomBytes: 3 }).id128(), 'ID_RNG_INVALID');
  assert.ok(new IdError('X', 'y') instanceof Error);
});

test('S1-01 resolve and edit ops for a second device round-trip with their own ids', () => {
  const first = createOp({ opId: ID(1), deviceId: DEVICE_A, seq: 1, hlc: HLC(1) });
  const second = createOp({ opId: ID(2), deviceId: DEVICE_B, seq: 1, hlc: HLC(2), kind: 'create' });
  const merge = buildOp({
    opId: ID(3), deviceId: DEVICE_B, seq: 2, hlc: HLC(3), kind: 'resolve',
    noteId: NOTE, parents: [first.opId, second.opId], body: { merged: true }, choice: 'merge',
  });
  assert.deepEqual(decodeOp(encodeOp(merge)), merge);
  assert.equal(merge.choice, 'merge');
});
