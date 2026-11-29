// S1-03 segment and HEAD contracts: single device, contiguous seqs, duplicate opId, name format,
// appendSegment consistency, verifySegment hash/range and orphan handling.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  segmentName, parseSegmentName, validateSegment, encodeSegment, decodeSegment, segmentSha256,
  SegmentError,
} from '../src/segment.mjs';
import {
  createHead, validateHead, appendSegment, verifySegment, headListsSegment, validateSegmentEntry,
  HeadError,
} from '../src/head.mjs';
import {
  DEVICE_A, DEVICE_B, NOTE, hexId, makeOp, throwsCode,
} from '../support/helpers.mjs';

const HLC = (wall, counter = 0) => ({ wall, counter });
const ID = (n) => hexId(n);
const RAND = hexId(0xabcdef);

function segmentFor(ops, rand = RAND) {
  const bytes = encodeSegment(ops);
  return {
    name: segmentName(ops[0].seq, rand),
    sha256: segmentSha256(bytes),
    firstSeq: ops[0].seq,
    lastSeq: ops[ops.length - 1].seq,
    bytes,
  };
}

function twoOpSegment(deviceId = DEVICE_A, firstSeq = 1) {
  const first = makeOp({
    opId: ID(0x200 + firstSeq), deviceId, seq: firstSeq, hlc: HLC(100 + firstSeq),
  });
  const second = makeOp({
    opId: ID(0x300 + firstSeq), deviceId, seq: firstSeq + 1, hlc: HLC(101 + firstSeq),
    kind: 'edit', parents: [first.opId], body: { title: 'second' },
  });
  return { ops: [first, second], segment: segmentFor([first, second]) };
}

test('S1-03 segment file names have the seg-<firstSeq>-<rand>.json shape', () => {
  const name = segmentName(7, RAND);
  assert.equal(name, `seg-7-${RAND}.json`);
  assert.deepEqual(parseSegmentName(name), { firstSeq: 7, rand: RAND });
  throwsCode(() => segmentName(0, RAND), 'SEGMENT_NAME_INVALID');
  throwsCode(() => segmentName(1, 'XYZ'), 'SEGMENT_NAME_INVALID');
  throwsCode(() => parseSegmentName('seg-0-'.concat(RAND, '.json')), 'SEGMENT_NAME_INVALID');
  throwsCode(() => parseSegmentName(`seg-1-${RAND.toUpperCase()}.json`), 'SEGMENT_NAME_INVALID');
  throwsCode(() => parseSegmentName(`ops-1-${RAND}.json`), 'SEGMENT_NAME_INVALID');
  throwsCode(() => parseSegmentName(3), 'SEGMENT_NAME_INVALID');
});

test('S1-03 a segment is one device with contiguous seqs and no duplicate opId', () => {
  const { ops } = twoOpSegment();
  const validated = validateSegment(ops);
  assert.equal(validated.deviceId, DEVICE_A);
  assert.deepEqual([validated.firstSeq, validated.lastSeq], [1, 2]);

  const otherDevice = makeOp({ opId: ID(9), deviceId: DEVICE_B, seq: 2, hlc: HLC(1) });
  throwsCode(() => validateSegment([ops[0], otherDevice]), 'SEGMENT_MULTI_DEVICE');

  const gap = makeOp({ opId: ID(10), deviceId: DEVICE_A, seq: 3, hlc: HLC(1) });
  throwsCode(() => validateSegment([ops[0], gap]), 'SEGMENT_SEQ_NOT_CONTIGUOUS');
  throwsCode(() => validateSegment([ops[1], ops[0]]), 'SEGMENT_SEQ_NOT_CONTIGUOUS');
  const duplicate = makeOp({ opId: ops[0].opId, deviceId: DEVICE_A, seq: 2, hlc: HLC(2) });
  throwsCode(() => validateSegment([ops[0], duplicate]), 'SEGMENT_DUPLICATE_OPID');
  throwsCode(() => validateSegment([]), 'SEGMENT_EMPTY');
  throwsCode(() => validateSegment([[]]), 'OP_NOT_OBJECT');
});

test('S1-03 segment decode refuses non-JSON and non-array payloads', () => {
  throwsCode(() => decodeSegment('{'), 'SEGMENT_DECODE_INVALID');
  throwsCode(() => decodeSegment('{"ops":[]}'), 'SEGMENT_NOT_ARRAY');
  throwsCode(() => decodeSegment('[]'), 'SEGMENT_EMPTY');
  assert.ok(new SegmentError('X', 'y') instanceof Error);
});

test('S1-03 appendSegment keeps lastSeq, the segment list and the seen vector consistent', () => {
  const { segment } = twoOpSegment();
  let head = createHead(DEVICE_A, HLC(10));
  assert.equal(head.lastSeq, 0);
  assert.equal(head.seen[DEVICE_A], 0);
  assert.deepEqual(head.segments, []);
  head = appendSegment(head, segment.entry ?? {
    name: segment.name, sha256: segment.sha256, firstSeq: segment.firstSeq, lastSeq: segment.lastSeq,
  });
  assert.equal(head.lastSeq, 2);
  assert.equal(head.segments.length, 1);
  assert.equal(head.seen[DEVICE_A], 2);
  assert.equal(head.segments[0].name, segment.name);

  const next = makeOp({
    opId: ID(11), deviceId: DEVICE_A, seq: 3, hlc: HLC(20), kind: 'edit',
    parents: [makeOp({ opId: ID(12), seq: 1, hlc: HLC(1) }).opId], body: { title: 'third' },
  });
  const nextSegment = segmentFor([next]);
  head = appendSegment(head, {
    name: nextSegment.name,
    sha256: nextSegment.sha256,
    firstSeq: nextSegment.firstSeq,
    lastSeq: nextSegment.lastSeq,
  }, { hlc: HLC(30), seen: { [DEVICE_B]: 4 } });
  assert.equal(head.lastSeq, 3);
  assert.equal(head.segments.length, 2);
  assert.equal(head.seen[DEVICE_A], 3);
  assert.equal(head.seen[DEVICE_B], 4);
  assert.deepEqual(head.hlc, HLC(30));
});

test('S1-03 appendSegment refuses gaps, duplicate names and malformed descriptors', () => {
  const { segment } = twoOpSegment();
  const entry = {
    name: segment.name, sha256: segment.sha256, firstSeq: segment.firstSeq, lastSeq: segment.lastSeq,
  };
  const head = appendSegment(createHead(DEVICE_A, HLC(1)), entry);
  throwsCode(() => appendSegment(head, entry), 'HEAD_SEGMENT_DUPLICATE_NAME');
  throwsCode(() => appendSegment(head, {
    name: segmentName(5, hexId(5)), sha256: segment.sha256, firstSeq: 5, lastSeq: 6,
  }), 'HEAD_SEGMENT_GAP');
  throwsCode(() => validateSegmentEntry({
    name: segmentName(2, hexId(5)), sha256: segment.sha256, firstSeq: 1, lastSeq: 2,
  }), 'HEAD_SEGMENT_NAME_MISMATCH');
  throwsCode(() => validateSegmentEntry({
    name: segment.name, sha256: segment.sha256, firstSeq: 6, lastSeq: 5,
  }), 'HEAD_SEGMENT_ENTRY_INVALID');
  throwsCode(() => validateSegmentEntry({ ...entry, surprise: 1 }), 'HEAD_UNKNOWN_KEY');
  throwsCode(() => validateSegmentEntry({ name: segment.name, sha256: 'nope', firstSeq: 1, lastSeq: 2 }), 'HEAD_SEGMENT_ENTRY_INVALID');
  assert.ok(new HeadError('X', 'y') instanceof Error);
});

test('S1-03 verifySegment accepts a listed segment and refuses tampered bytes', () => {
  const { segment } = twoOpSegment();
  const entry = {
    name: segment.name, sha256: segment.sha256, firstSeq: segment.firstSeq, lastSeq: segment.lastSeq,
  };
  const head = appendSegment(createHead(DEVICE_A, HLC(1)), entry);
  const verified = verifySegment(head, segment.name, segment.bytes);
  assert.equal(verified.ops.length, 2);
  assert.equal(verified.entry.sha256, segment.sha256);
  assert.equal(headListsSegment(head, segment.name), true);

  const tampered = Buffer.from(segment.bytes.toString('utf8').replace('"second"', '"SECOND"'), 'utf8');
  throwsCode(() => verifySegment(head, segment.name, tampered), 'HEAD_SEGMENT_HASH_MISMATCH');
  const otherDeviceBytes = twoOpSegment(DEVICE_B).segment.bytes;
  throwsCode(() => verifySegment(head, segment.name, otherDeviceBytes), 'HEAD_SEGMENT_HASH_MISMATCH');
  // A segment listed by a HEAD of another device is refused even when its own hash matches.
  const foreignSegment = twoOpSegment(DEVICE_B).segment;
  const foreignHead = appendSegment(createHead(DEVICE_A, HLC(1)), {
    name: foreignSegment.name, sha256: foreignSegment.sha256, firstSeq: 1, lastSeq: 2,
  });
  throwsCode(
    () => verifySegment(foreignHead, foreignSegment.name, foreignSegment.bytes),
    'HEAD_SEGMENT_DEVICE_MISMATCH',
  );
});

test('S1-03 verifySegment refuses a descriptor whose seq range does not match the bytes', () => {
  const { ops, segment } = twoOpSegment();
  const lyingHead = appendSegment(createHead(DEVICE_A, HLC(1)), {
    name: segment.name, sha256: segment.sha256, firstSeq: segment.firstSeq, lastSeq: segment.lastSeq + 1,
  });
  throwsCode(() => verifySegment(lyingHead, segment.name, segment.bytes), 'HEAD_SEGMENT_RANGE_MISMATCH');
  assert.equal(ops.length, 2);
});

test('S1-03 an orphan segment is ignored until a HEAD lists it', () => {
  const { segment } = twoOpSegment();
  const head = createHead(DEVICE_A, HLC(1));
  assert.equal(headListsSegment(head, segment.name), false);
  throwsCode(() => verifySegment(head, segment.name, segment.bytes), 'HEAD_SEGMENT_NOT_LISTED');
  const entry = {
    name: segment.name, sha256: segment.sha256, firstSeq: segment.firstSeq, lastSeq: segment.lastSeq,
  };
  const listed = appendSegment(head, entry);
  assert.equal(headListsSegment(listed, segment.name), true);
  assert.equal(verifySegment(listed, segment.name, segment.bytes).ops.length, 2);
});

test('S1-03 HEAD validation refuses gaps, lastSeq/seen mismatch and unknown keys', () => {
  const { segment } = twoOpSegment();
  const entry = {
    name: segment.name, sha256: segment.sha256, firstSeq: segment.firstSeq, lastSeq: segment.lastSeq,
  };
  const good = appendSegment(createHead(DEVICE_A, HLC(1)), entry);
  throwsCode(() => validateHead({ ...good, lastSeq: 9, seen: { [DEVICE_A]: 9 } }), 'HEAD_LASTSEQ_MISMATCH');
  throwsCode(() => validateHead({ ...good, seen: {} }), 'HEAD_SEEN_MISSING_SELF');
  throwsCode(() => validateHead({ ...good, surprise: 1 }), 'HEAD_UNKNOWN_KEY');
  throwsCode(() => validateHead({
    ...good,
    segments: [good.segments[0], good.segments[0]],
  }), 'HEAD_SEGMENT_DUPLICATE_NAME');
  const gapHead = {
    deviceId: DEVICE_A,
    lastSeq: 2,
    segments: [{ ...entry, name: segmentName(2, hexId(7)), firstSeq: 2 }],
    seen: { [DEVICE_A]: 2 },
    hlc: HLC(1),
  };
  throwsCode(() => validateHead(gapHead), 'HEAD_SEGMENT_GAP');
  throwsCode(() => validateHead({ ...good, hlc: { wall: -1, counter: 0 } }), 'HEAD_INVALID_HLC');
});
