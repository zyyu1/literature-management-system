// S3-02 — closed note body codec (DESIGN §4).
//
// Every WP-04 text rule is enforced before an op exists: exact five keys, string values, no lone
// surrogate, no U+0000, <= 16 KiB UTF-8 per field and <= 48 KiB UTF-8 in total, and byte-identical
// values (TAB, CR, LF, Markdown and U+0001 are preserved, no normalisation). The boundaries are
// checked at the exact byte and +/- 1. A malformed body received from another device is reported as
// an unreadable version: it is never rendered, never leaked into read()/list() output and never
// crashes the service.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeBody, decodeBody, decodeBodyOrUnreadable, validateFields, hasLoneSurrogate,
  NOTE_SCHEMA, MAX_FIELD_BYTES, MAX_TOTAL_BYTES,
} from '../src/note-body.mjs';
import { NOTE_KEYS } from '../../wp-02-project-paper-read/src/catalog.mjs';
import { noteIdFor } from '../src/note-id.mjs';
import {
  makeWorld, DEVICE_A, DEVICE_B, tupleFor, fieldsFor, servicesFor, syncAll, assertCode,
} from '../support/notes.mjs';

const TUPLE = Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XCODEC01']);

function bodyWith(fields) {
  return {
    schema: NOTE_SCHEMA,
    paper: {
      ownerScope: TUPLE[0], libraryType: TUPLE[1], libraryId: TUPLE[2], itemKey: TUPLE[3],
    },
    fields,
  };
}

test('S3-02 the body schema is closed: exact body, paper and five-field keys', () => {
  const encoded = encodeBody(TUPLE, fieldsFor('closed'));
  assert.deepEqual(Object.keys(encoded), ['schema', 'paper', 'fields']);
  assert.equal(encoded.schema, NOTE_SCHEMA);
  assert.deepEqual(Object.keys(encoded.paper), ['ownerScope', 'libraryType', 'libraryId', 'itemKey']);
  assert.deepEqual(Object.keys(encoded.fields), [...NOTE_KEYS]);
  assert.ok(Object.isFrozen(encoded) && Object.isFrozen(encoded.fields) && Object.isFrozen(encoded.paper));
  const decoded = decodeBody(encoded);
  assert.deepEqual(decoded.fields, encoded.fields);
  assert.deepEqual({ ...decoded.paper }, { ...encoded.paper });

  const valid = bodyWith(fieldsFor('closed'));
  const cases = [
    [null, 'NOTE_BODY_NOT_OBJECT'],
    [[], 'NOTE_BODY_NOT_OBJECT'],
    ['body', 'NOTE_BODY_NOT_OBJECT'],
    [{ ...valid, extra: true }, 'NOTE_BODY_UNKNOWN_KEY'],
    [{ paper: valid.paper, fields: valid.fields }, 'NOTE_BODY_MISSING_KEY'],
    [{ ...valid, schema: 'lms.research-note.v2' }, 'NOTE_SCHEMA_INVALID'],
    [{ ...valid, schema: null }, 'NOTE_SCHEMA_INVALID'],
    [{ ...valid, paper: { ownerScope: TUPLE[0], libraryType: TUPLE[1], libraryId: TUPLE[2] } }, 'NOTE_PAPER_INVALID'],
    [{ ...valid, paper: { ...valid.paper, libraryType: 'workspace' } }, 'NOTE_PAPER_INVALID'],
    [{ ...valid, fields: { ...fieldsFor('closed'), extraField: 'x' } }, 'NOTE_UNKNOWN_FIELD'],
    [(() => { const copy = fieldsFor('closed'); delete copy.limitations; return { ...valid, fields: copy }; })(), 'NOTE_MISSING_FIELD'],
    [{ ...valid, fields: null }, 'NOTE_FIELDS_NOT_OBJECT'],
    [{ ...valid, fields: [] }, 'NOTE_FIELDS_NOT_OBJECT'],
    [{ ...valid, fields: { ...fieldsFor('closed'), researchQuestion: 42 } }, 'NOTE_FIELD_NOT_STRING'],
  ];
  for (const [body, code] of cases) assertCode(() => decodeBody(body), code);
  // A closed but out-of-order object still round-trips: the codec emits the frozen order.
  const reordered = {
    fields: fieldsFor('closed'), paper: valid.paper, schema: NOTE_SCHEMA,
  };
  assert.deepEqual(Object.keys(decodeBody(reordered).fields), [...NOTE_KEYS]);
});

test('S3-02 a lone surrogate is rejected with NOTE_TEXT_LONE_SURROGATE', () => {
  assert.equal(hasLoneSurrogate('\ud800'), true);
  assert.equal(hasLoneSurrogate('\udc00'), true);
  assert.equal(hasLoneSurrogate('a\ud800b'), true);
  assert.equal(hasLoneSurrogate('a\udc00\ud800b'), true);
  assert.equal(hasLoneSurrogate('\ud83d\ude00'), false);
  assert.equal(hasLoneSurrogate('plain'), false);
  assertCode(() => validateFields({ ...fieldsFor('s'), researchQuestion: '\ud800' }), 'NOTE_TEXT_LONE_SURROGATE');
  assertCode(() => encodeBody(TUPLE, { ...fieldsFor('s'), limitations: 'x\udfffy' }), 'NOTE_TEXT_LONE_SURROGATE');
});

test('S3-02 U+0000 is rejected with NOTE_TEXT_NUL', () => {
  assertCode(() => validateFields({ ...fieldsFor('n'), argumentsAndContent: 'a\u0000b' }), 'NOTE_TEXT_NUL');
  assertCode(() => encodeBody(TUPLE, { ...fieldsFor('n'), limitations: '\u0000' }), 'NOTE_TEXT_NUL');
  // U+0001 and the other control characters are NOT rejected (WP-04 preserves them verbatim).
  const accepted = validateFields({ ...fieldsFor('n'), limitations: '\u0001\u0002\u0007\u001b' });
  assert.equal(accepted.limitations, '\u0001\u0002\u0007\u001b');
});

test('S3-02 the UTF-8 limits hold exactly at the boundary and fail at +1', () => {
  assert.equal(MAX_FIELD_BYTES, 16 * 1024);
  assert.equal(MAX_TOTAL_BYTES, 48 * 1024);
  // One field at exactly 16 KiB is accepted; one byte more is refused.
  const exact = validateFields({ ...fieldsFor('lim'), researchQuestion: 'a'.repeat(MAX_FIELD_BYTES) });
  assert.equal(Buffer.byteLength(exact.researchQuestion, 'utf8'), MAX_FIELD_BYTES);
  assertCode(
    () => validateFields({ ...fieldsFor('lim'), researchQuestion: 'a'.repeat(MAX_FIELD_BYTES + 1) }),
    'NOTE_FIELD_TOO_LARGE',
  );
  // The limit is UTF-8 bytes, not characters: 8192 x 'e-acute' is exactly 16 KiB, 8193 is over.
  assert.equal(Buffer.byteLength('\u00e9'.repeat(8192), 'utf8'), MAX_FIELD_BYTES);
  validateFields({ ...fieldsFor('lim'), theoriesAndMethods: '\u00e9'.repeat(8192) });
  assertCode(
    () => validateFields({ ...fieldsFor('lim'), theoriesAndMethods: '\u00e9'.repeat(8193) }),
    'NOTE_FIELD_TOO_LARGE',
  );
  // Four fields of 12288 bytes are exactly 48 KiB in total; one more byte is refused.
  const atTotal = {
    ...fieldsFor('lim'),
    researchQuestion: 'a'.repeat(12288),
    argumentsAndContent: 'b'.repeat(12288),
    theoriesAndMethods: 'c'.repeat(12288),
    contributionsAndInnovations: 'd'.repeat(12288),
    limitations: '',
  };
  assert.equal(Buffer.byteLength(Object.values(atTotal).join(''), 'utf8'), MAX_TOTAL_BYTES);
  assert.equal(Buffer.byteLength(Object.values(validateFields(atTotal)).join(''), 'utf8'), MAX_TOTAL_BYTES);
  assertCode(
    () => validateFields({ ...atTotal, researchQuestion: 'a'.repeat(12289) }),
    'NOTE_TEXT_TOO_LARGE',
  );
});

test('S3-02 text is byte-identical: TAB, CR, LF, Markdown and U+0001 survive a sync', async () => {
  const tricky = {
    researchQuestion: 'TAB\there\r\nCRLF\rCR\nLF\n\n# heading\n- item\n',
    argumentsAndContent: '*bold* _italic_ `code` [link](url) <tag> | pipe \\ backslash',
    theoriesAndMethods: 'U+0001 \u0001 U+0002 \u0002 NUL-free',
    contributionsAndInnovations: 'e\u0301 (decomposed) vs \u00e9 (composed) \u2014 no NFC',
    limitations: '\ud83d\ude00 emoji, \u00a0 NBSP, trailing spaces   ',
  };
  const encoded = encodeBody(TUPLE, tricky);
  for (const key of NOTE_KEYS) {
    assert.equal(encoded.fields[key], tricky[key]);
    assert.equal(Buffer.from(encoded.fields[key], 'utf8').toString('hex'), Buffer.from(tricky[key], 'utf8').toString('hex'));
  }
  const decoded = decodeBody(encoded);
  assert.deepEqual(decoded.fields, tricky);
  assert.equal(decoded.fields.argumentsAndContent.includes('\\'), true);
  assert.equal(decoded.fields.theoriesAndMethods, 'U+0001 \u0001 U+0002 \u0002 NUL-free');
  assert.equal(decoded.fields.contributionsAndInnovations.length, 'e\u0301 (decomposed) vs \u00e9 (composed) \u2014 no NFC'.length);

  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 21 });
  const [serviceA, serviceB] = servicesFor(world);
  serviceA.write(TUPLE, tricky, { create: true });
  assert.deepEqual(serviceA.read(TUPLE).fields, tricky);
  await syncAll(world);
  assert.deepEqual(serviceB.read(TUPLE).fields, tricky);
  for (const key of NOTE_KEYS) {
    assert.equal(Buffer.from(serviceB.read(TUPLE).fields[key], 'utf8').toString('hex'),
      Buffer.from(tricky[key], 'utf8').toString('hex'));
  }
});

test('S3-02 a malformed remote body is an unreadable version, never rendered and never a crash', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 22 });
  const [serviceA, serviceB] = servicesFor(world);
  const sensorTuple = tupleFor(902);
  const noteId = noteIdFor(sensorTuple);
  const malformed = {
    schema: NOTE_SCHEMA,
    paper: {
      ownerScope: sensorTuple[0], libraryType: sensorTuple[1], libraryId: sensorTuple[2], itemKey: sensorTuple[3],
    },
    fields: { ...fieldsFor('leak'), researchQuestion: 'LEAK-SENTINEL\u0000' },
  };
  // Device B writes a body that WP-SYNC-1 accepts as canonical JSON but the note codec refuses.
  world.devices[1].engine.createNote({ noteId, body: malformed });
  await syncAll(world);

  const readable = serviceA.read(sensorTuple);
  assert.equal(readable.exists, true);
  assert.equal(readable.conflict, undefined);
  assert.equal(readable.fields, null);
  assert.match(readable.revision, /^[0-9a-f]{32}$/);
  assert.equal(JSON.stringify(readable).includes('LEAK-SENTINEL'), false);
  // list() does not crash and keeps the note visible (its tuple is unrecoverable, so tuple is null).
  const listed = serviceA.list();
  assert.equal(listed.length, 1);
  assert.deepEqual(listed[0], { tuple: null, revision: readable.revision });
  assert.deepEqual(serviceA.conflicts(), []);
  // The unreadable single head cannot be exported.
  assertCode(() => serviceA.export(sensorTuple), 'NOTE_UNREADABLE');

  // A conflict between one readable and one unreadable head keeps both, in a deterministic order.
  const mixedTuple = tupleFor(903);
  const mixedId = noteIdFor(mixedTuple);
  const created = serviceA.write(mixedTuple, fieldsFor('readable'), { create: true });
  await syncAll(world);
  world.devices[0].engine.editNote(mixedId, { ...malformed, fields: { ...fieldsFor('mixed'), limitations: 'LEAK-MIXED\u0000' } });
  serviceB.write(mixedTuple, fieldsFor('readable-b'), { ifRevision: created.revision });
  await syncAll(world);

  for (const service of [serviceA, serviceB]) {
    const mixed = service.read(mixedTuple);
    assert.equal(mixed.exists, true);
    assert.equal(mixed.conflict, true);
    assert.equal(mixed.revision, null);
    assert.equal(mixed.versions.length, 2);
    assert.equal(mixed.versions[0].readable, false);
    assert.equal(mixed.versions[0].fields, null);
    assert.equal(mixed.versions[1].readable, true);
    assert.deepEqual(mixed.versions[1].fields, fieldsFor('readable-b'));
    // The default head is the later edit (the readable one): WP-SYNC-1 default-head rule.
    assert.deepEqual(mixed.fields, fieldsFor('readable-b'));
    assert.equal(JSON.stringify(mixed).includes('LEAK-MIXED'), false);
    assert.equal(service.conflicts().length, 1);
  }
  assert.equal(decodeBodyOrUnreadable(malformed).readable, false);
});
