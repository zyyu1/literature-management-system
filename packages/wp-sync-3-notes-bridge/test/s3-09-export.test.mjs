// S3-09 — saved-version export (DESIGN §4).
//
// The exported Markdown is byte-identical to the WP-04 renderer for the same metadata and fields,
// because this package imports `buildResearchNoteMarkdown`/`exportFilename` instead of copying them.
// The metadata comes from the frozen WP-02 fixture catalog. Export is refused without a single
// readable saved head and never writes, dispatches or changes any state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResearchNoteMarkdown, exportFilename,
} from '../../wp-04-research-notes-r1/src/export.mjs';
import { NOTE_SCHEMA } from '../src/note-body.mjs';
import { noteIdFor } from '../src/note-id.mjs';
import {
  makeWorld, DEVICE_A, DEVICE_B, FIXTURE_TUPLE, tupleFor, fieldsFor, servicesFor, syncAll,
  fixtureMetadata, createConflict, assertCode, opCounts,
} from '../support/notes.mjs';

function expectedExport(metadata, fields) {
  return {
    markdown: buildResearchNoteMarkdown({
      title: metadata.title,
      creators: metadata.creators,
      year: metadata.year,
      doi: metadata.doi,
      fields,
    }),
    filename: exportFilename(metadata.title, metadata.itemKey),
  };
}

function oneDevice(seed) {
  const world = makeWorld({ deviceIds: [DEVICE_A], seed });
  const [service] = servicesFor(world);
  return { world, service };
}

test('S3-09 a saved note exports byte-identically to the WP-04 renderer', () => {
  const { service } = oneDevice(91);
  const fields = {
    researchQuestion: 'Why?\r\nBecause.\n',
    argumentsAndContent: '*a* `b` [c](d) <e> # f\tTAB',
    theoriesAndMethods: 'method \u0001 unit',
    contributionsAndInnovations: '',
    limitations: 'none \u2014 synthetic',
  };
  service.write(FIXTURE_TUPLE, fields, { create: true });
  const metadata = fixtureMetadata(FIXTURE_TUPLE);
  const expected = expectedExport(metadata, fields);
  const exported = service.export(FIXTURE_TUPLE);
  assert.deepEqual(Object.keys(exported), ['filename', 'markdown']);
  assert.equal(exported.markdown, expected.markdown);
  assert.equal(exported.filename, expected.filename);
  assert.deepEqual(Buffer.from(exported.markdown, 'utf8'), Buffer.from(expected.markdown, 'utf8'));
  // Fixed H1, metadata bullets with a value, five frozen headings, one trailing LF.
  assert.ok(exported.markdown.startsWith(`# ${metadata.title}\n\n`));
  assert.ok(exported.markdown.includes(`- **Authors:** ${metadata.creators.join('; ')}\n`));
  assert.ok(exported.markdown.includes(`- **Year:** ${metadata.year}\n`));
  assert.ok(exported.markdown.includes(`- **DOI:** ${metadata.doi}\n`));
  for (const heading of ['Research Question', 'Arguments & Content', 'Theories & Methods', 'Contributions & Innovations', 'Limitations']) {
    assert.ok(exported.markdown.includes(`## ${heading}\n\n`), `missing heading ${heading}`);
  }
  assert.ok(exported.markdown.endsWith(`\n## Limitations\n\n${fields.limitations}\n`));
  assert.equal(exported.markdown.endsWith('\n\n'), false);
  // The field text is inserted verbatim, never escaped or normalised.
  assert.ok(exported.markdown.includes(fields.argumentsAndContent));
  assert.ok(exported.markdown.includes(fields.theoriesAndMethods));
});

test('S3-09 export renders the saved head after an update, never an unsaved draft', () => {
  const { service } = oneDevice(92);
  const metadata = fixtureMetadata(FIXTURE_TUPLE);
  const v1 = fieldsFor('export-v1');
  const created = service.write(FIXTURE_TUPLE, v1, { create: true });
  assert.equal(service.export(FIXTURE_TUPLE).markdown, expectedExport(metadata, v1).markdown);
  const v2 = fieldsFor('export-v2');
  const updated = service.write(FIXTURE_TUPLE, v2, { ifRevision: created.revision });
  assert.equal(service.export(FIXTURE_TUPLE).markdown, expectedExport(metadata, v2).markdown);
  assert.equal(service.read(FIXTURE_TUPLE).revision, updated.revision);
});

test('S3-09 export refusals use their dedicated reasons', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B], seed: 93 });
  const [a, b] = servicesFor(world);
  // Absent note -> NO_SAVED_NOTE.
  assertCode(() => a.export(FIXTURE_TUPLE), 'NO_SAVED_NOTE');
  // A note on a valid paper that the frozen WP-02 catalog does not contain -> UNKNOWN_PAPER.
  const unknownTuple = tupleFor(901);
  a.write(unknownTuple, fieldsFor('unknown'), { create: true });
  assertCode(() => a.export(unknownTuple), 'UNKNOWN_PAPER');
  // Deleted note -> NO_SAVED_NOTE.
  const deletedTuple = tupleFor(902);
  const deleted = a.write(deletedTuple, fieldsFor('deleted'), { create: true });
  a.delete(deletedTuple, { ifRevision: deleted.revision });
  assertCode(() => a.export(deletedTuple), 'NO_SAVED_NOTE');
  // Conflict -> NOTE_IN_CONFLICT.
  await createConflict(world, [a, b], FIXTURE_TUPLE);
  assertCode(() => a.export(FIXTURE_TUPLE), 'NOTE_IN_CONFLICT');
  assertCode(() => b.export(FIXTURE_TUPLE), 'NOTE_IN_CONFLICT');
  // A single unreadable head -> NOTE_UNREADABLE, never rendered.
  const unreadableTuple = tupleFor(903);
  world.devices[0].engine.createNote({
    noteId: noteIdFor(unreadableTuple),
    body: {
      schema: NOTE_SCHEMA,
      paper: { ownerScope: unreadableTuple[0], libraryType: unreadableTuple[1], libraryId: unreadableTuple[2], itemKey: unreadableTuple[3] },
      fields: { ...fieldsFor('LEAK'), researchQuestion: 'LEAK\u0000' },
    },
  });
  assertCode(() => a.export(unreadableTuple), 'NOTE_UNREADABLE');
});

test('S3-09 export never writes state, dispatches an op or triggers a save', () => {
  const { world, service } = oneDevice(94);
  const engine = world.devices[0].engine;
  const saves = [];
  const original = engine.notifySave.bind(engine);
  engine.notifySave = () => {
    saves.push(true);
    original();
  };
  service.write(FIXTURE_TUPLE, fieldsFor('static'), { create: true });
  const before = {
    own: world.devices[0].store.ownOps().length,
    applied: engine.state().appliedOps,
    requests: world.mock.requestCount(),
    saves: saves.length,
  };
  const first = service.export(FIXTURE_TUPLE);
  const second = service.export(FIXTURE_TUPLE);
  assert.deepEqual(first, second);
  assert.deepEqual({
    own: world.devices[0].store.ownOps().length,
    applied: engine.state().appliedOps,
    requests: world.mock.requestCount(),
    saves: saves.length,
  }, before);
  assert.deepEqual(opCounts(world, 0), { own: before.own, applied: before.applied });
});
