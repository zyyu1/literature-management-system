// S3-01 — deterministic note id (DESIGN §4).
//
// The note id is a pure function of the canonical paper tuple: the same tuple gives the same id on
// every device, distinct tuples give distinct ids (1200 seeded random tuples, no collision), every
// invalid tuple part is rejected with its own code, and every frozen WP-02 fixture paper maps to a
// valid id that WP-SYNC-1 accepts as an op noteId.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { canonicalJson } from '../../wp-sync-1-oplog-core/src/canonical.mjs';
import { NOTE_ID_RE, buildOp } from '../../wp-sync-1-oplog-core/src/op.mjs';
import {
  noteIdFor, normaliseTuple, isNoteId, assertNoteId, NOTE_ID_FORMAT_RE, NOTE_ID_PREFIX,
  TUPLE_ARITY,
} from '../src/note-id.mjs';
import {
  FIXTURE_PAPERS, fixtureCatalog, mulberry32, assertCode,
} from '../support/notes.mjs';

const PINNED_FIXTURE_TUPLE = Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XFAKE001']);

test('S3-01 the note id is a pure canonical tuple hash, identical on every device', () => {
  const tuple = [...PINNED_FIXTURE_TUPLE];
  const expected = NOTE_ID_PREFIX
    + createHash('sha256')
      .update(canonicalJson({
        ownerScope: tuple[0], libraryType: tuple[1], libraryId: tuple[2], itemKey: tuple[3],
      }), 'utf8')
      .digest('hex')
      .slice(0, 40);
  // An independent implementation of the DESIGN formula agrees, and the literal is pinned so a
  // change of the canonical form can never go unnoticed.
  assert.equal(noteIdFor(tuple), expected);
  assert.equal(noteIdFor(tuple), 'rn:fc4676cc8a5e52188a8c17e5cf7e7f024a079e87');
  assert.match(noteIdFor(tuple), NOTE_ID_RE);
  assert.match(noteIdFor(tuple), NOTE_ID_FORMAT_RE);
  assert.equal(noteIdFor(tuple).length, NOTE_ID_PREFIX.length + 40);
  // Two fresh computations (a second "device") give the same bytes.
  assert.equal(noteIdFor([...tuple]), noteIdFor(tuple));
  assert.ok(isNoteId(noteIdFor(tuple)));
  assert.equal(assertNoteId(noteIdFor(tuple)), noteIdFor(tuple));
  assert.equal(TUPLE_ARITY, 4);
});

test('S3-01 the array and object tuple forms and every key order give the same note id', () => {
  const reference = noteIdFor(PINNED_FIXTURE_TUPLE);
  const objectOrders = [
    {
      ownerScope: 'owner_synth_001', libraryType: 'user', libraryId: 'fakeLib01', itemKey: 'XFAKE001',
    },
    {
      itemKey: 'XFAKE001', libraryId: 'fakeLib01', libraryType: 'user', ownerScope: 'owner_synth_001',
    },
    {
      libraryId: 'fakeLib01', ownerScope: 'owner_synth_001', itemKey: 'XFAKE001', libraryType: 'user',
    },
  ];
  for (const object of objectOrders) assert.equal(noteIdFor(object), reference);
  const normalised = normaliseTuple(objectOrders[0]);
  assert.deepEqual(Object.keys(normalised), ['ownerScope', 'libraryType', 'libraryId', 'itemKey']);
  assert.ok(Object.isFrozen(normalised));
  assert.equal(noteIdFor(normalised), reference);
});

test('S3-01 1200 seeded random tuples give distinct note ids with no collision', () => {
  const random = mulberry32(20261130);
  const alphanumeric = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const pick = (length) => {
    let out = '';
    for (let index = 0; index < length; index += 1) {
      out += alphanumeric[Math.floor(random() * alphanumeric.length)];
    }
    return out;
  };
  const ids = new Set();
  const tuples = [];
  for (let index = 0; index < 1200; index += 1) {
    const tuple = [
      `owner_${pick(1 + Math.floor(random() * 8)).toLowerCase()}`,
      random() < 0.5 ? 'user' : 'group',
      pick(1 + Math.floor(random() * 20)),
      pick(1 + Math.floor(random() * 16)),
    ];
    const id = noteIdFor(tuple);
    assert.match(id, NOTE_ID_FORMAT_RE, `tuple ${JSON.stringify(tuple)} produced ${id}`);
    assert.ok(!ids.has(id), `collision at ${JSON.stringify(tuple)}`);
    ids.add(id);
    tuples.push(tuple);
  }
  assert.equal(ids.size, 1200);
  // Recompute every id after the fact: the result depends only on the tuple.
  for (const tuple of tuples) assert.equal(noteIdFor([...tuple]), noteIdFor(tuple));
});

test('S3-01 every invalid tuple part is rejected with its own reason code', () => {
  const valid = [...PINNED_FIXTURE_TUPLE];
  const cases = [
    [[], 'TUPLE_ARITY'],
    [valid.slice(0, 3), 'TUPLE_ARITY'],
    [[...valid, 'extra'], 'TUPLE_ARITY'],
    ['owner_synth_001/user/fakeLib01/XFAKE001', 'TUPLE_NOT_OBJECT'],
    [null, 'TUPLE_NOT_OBJECT'],
    [42, 'TUPLE_NOT_OBJECT'],
    [[1, 'user', 'fakeLib01', 'XFAKE001'], 'TUPLE_PART_TYPE'],
    [['owner_synth_001', 'user', 'fakeLib01', null], 'TUPLE_PART_TYPE'],
    [['Owner_synth_001', 'user', 'fakeLib01', 'XFAKE001'], 'TUPLE_OWNER_SCOPE_INVALID'],
    [['owner-synth', 'user', 'fakeLib01', 'XFAKE001'], 'TUPLE_OWNER_SCOPE_INVALID'],
    [['owner_synth_001', 'workspace', 'fakeLib01', 'XFAKE001'], 'TUPLE_LIBRARY_TYPE_INVALID'],
    [['owner_synth_001', 'user', 'fake lib', 'XFAKE001'], 'TUPLE_LIBRARY_ID_INVALID'],
    [['owner_synth_001', 'user', 'x'.repeat(65), 'XFAKE001'], 'TUPLE_LIBRARY_ID_INVALID'],
    [['owner_synth_001', 'user', 'fakeLib01', 'X'.repeat(33)], 'TUPLE_ITEM_KEY_INVALID'],
    [['owner_synth_001', 'user', 'fakeLib01', 'X-FAKE'], 'TUPLE_ITEM_KEY_INVALID'],
    [{ ownerScope: 'owner_synth_001', libraryType: 'user', libraryId: 'fakeLib01', itemKey: 'XFAKE001', extra: 'x' }, 'TUPLE_UNKNOWN_PART'],
    [{ ownerScope: 'owner_synth_001', libraryType: 'user', libraryId: 'fakeLib01' }, 'TUPLE_MISSING_PART'],
  ];
  for (const [tuple, code] of cases) {
    const error = assertCode(() => noteIdFor(tuple), code);
    assert.equal(error.code, code);
  }
  // And the valid tuple still works after all refusals.
  assert.equal(noteIdFor(valid), 'rn:fc4676cc8a5e52188a8c17e5cf7e7f024a079e87');
});

test('S3-01 every frozen WP-02 fixture paper maps to a valid, distinct note id', () => {
  const catalog = fixtureCatalog();
  const papers = [...catalog.papers.values()];
  assert.equal(papers.length, 4);
  const ids = new Map();
  for (const paper of papers) {
    const tuple = [paper.ownerScope, paper.libraryType, paper.libraryId, paper.itemKey];
    const id = noteIdFor(tuple);
    assert.ok(isNoteId(id), `fixture paper ${JSON.stringify(tuple)} did not map to a note id`);
    assert.match(id, NOTE_ID_RE);
    ids.set(id, tuple);
  }
  assert.equal(ids.size, 4);
  // FIXTURE_PAPERS mirrors the frozen fixture; the same itemKey in another library is another note.
  for (const tuple of FIXTURE_PAPERS) assert.ok(ids.has(noteIdFor(tuple)));
  assert.notEqual(noteIdFor(FIXTURE_PAPERS[0]), noteIdFor(FIXTURE_PAPERS[1]));
  assert.notEqual(noteIdFor(FIXTURE_PAPERS[0]), noteIdFor(FIXTURE_PAPERS[2]));
});

test('S3-01 a note id is accepted as a WP-SYNC-1 op noteId', () => {
  const noteId = noteIdFor(PINNED_FIXTURE_TUPLE);
  const op = buildOp({
    opId: 'a'.repeat(32),
    deviceId: 'b'.repeat(32),
    seq: 1,
    hlc: { wall: 1, counter: 0 },
    kind: 'create',
    noteId,
    body: { schema: 'lms.research-note.v1' },
  });
  assert.equal(op.noteId, noteId);
});
