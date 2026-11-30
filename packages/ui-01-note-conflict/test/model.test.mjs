import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELDS, createConflictModel } from '../src/model/conflict-model.mjs';
import { preserveManualEdit, spliceManualText } from '../src/model/manual-text.mjs';
import { getStatus } from '../src/model/status-model.mjs';
import en from '../src/i18n/en.mjs';
import zh from '../src/i18n/zh-CN.mjs';
import { createNoteClient } from '../src/api/client.mjs';
import { makeFakeApi, NOTE_PATH, SCENARIOS } from '../demo/fake-api.mjs';

const id = (number) => number.toString(16).padStart(32, '0');
const fields = (text) => Object.fromEntries(FIELDS.map((field) => [field, text]));
const digest = (index) => index.toString(16).padStart(64, '0');
function version(index, kind = 'edit', readable = true) {
  return { revision: id(index), kind, deviceLabel: 'Device ' + index, thisDevice: index === 1,
    hlc: { wall: 1000, counter: index }, readable,
    fieldDigests: readable ? Object.fromEntries(FIELDS.map((field, position) => [field, digest(position === 2 ? 99 : index)])) : null };
}
const view = (versions = [version(1), version(2)]) =>
  ({ conflict: true, runId: 'run_synthetic_view_01', defaultRevision: versions[0].revision, versions });
const model = (body = view()) => {
  let index = 0;
  return createConflictModel(body, { operationId: () => 'op_synthetic_' + ++index });
};
function ready(target, revisions) {
  for (const revision of revisions) {
    const generation = target.startVersion(revision);
    target.finishVersion(revision, generation, { ok: true, value: {
      revision, readable: true, fields: { ...fields(revision), [FIELDS[2]]: 'stable text' },
    } });
  }
}

test('U1-01 digest-based field mapping, ordered versions and nonselectable versions', () => {
  for (const length of [2, 3, 5]) {
    const versions = Array.from({ length }, (_, index) => version(index + 1)).reverse();
    const target = model(view(versions));
    const rendered = target.view();
    assert.deepEqual(rendered.map(({ name }) => name), FIELDS);
    assert.deepEqual(rendered[0].versions.map(({ revision }) => revision), versions.map(({ revision }) => revision));
    assert.deepEqual(rendered.map(({ differs }) => differs), [true, true, false, true, true], 'U1_DIGEST_DIFF');
    assert.equal(rendered[0].versions.find(({ revision }) => revision === id(1)).thisDevice, true);
    assert.ok(rendered[0].versions.every(({ text }) => text === null));
  }
  const unavailable = model(view([version(1), version(2, 'delete', false), version(3, 'edit', false)]));
  ready(unavailable, [id(1)]);
  assert.deepEqual(unavailable.view()[0].versions.map(({ selectable }) => selectable), [true, false, false]);
  assert.throws(() => unavailable.chooseVersion(FIELDS[0], id(2)), /cannot be selected/, 'U1_DELETE_REFUSED');
  assert.throws(() => unavailable.keepWhole(id(3)), /cannot be kept/);
});

test('U1-02 explicit choices and byte-for-byte manual edits', () => {
  const target = model();
  ready(target, [id(1), id(2)]);
  assert.ok(target.view().every(({ choice }) => choice === null), 'U1_NOT_PRESELECTED');
  assert.deepEqual(target.completeness(), [FIELDS[0], FIELDS[1], FIELDS[3], FIELDS[4]]);
  assert.equal(target.canResolve(), false, 'U1_INCOMPLETE_DISABLED');
  assert.throws(() => target.buildResolveRequest(), /incomplete/);
  target.keepWhole(id(2));
  assert.equal(target.buildResolveRequest().keep, id(2));
  const raw = '\t表格\r\n**Markdown**🧪\r空白 ';
  target.chooseManual(FIELDS[1], raw);
  const request = target.buildResolveRequest();
  assert.ok(!Object.hasOwn(request, 'keep'));
  assert.equal(request.fields[FIELDS[1]], raw, 'U1_MANUAL_BYTES');
  assert.equal(request.fields[FIELDS[0]], id(2));
  assert.equal(request.fields[FIELDS[2]], 'stable text');
  assert.notEqual(request.operationId, target.buildResolveRequest().operationId);
  assert.equal(spliceManualText(raw, 0, 0, '\r\n'), '\r\n' + raw);
  assert.equal(preserveManualEdit('one\r\ntwo\rthree', 'one\ntwOo\nthree'), 'one\r\ntwOo\rthree');
});

test('U1-03 basedOn, both-deletes and unloaded/failed version gate', () => {
  const target = model();
  ready(target, [id(1)]);
  target.keepWhole(id(1));
  assert.equal(target.canResolve(), false, 'U1_LOADING_BLOCKS');
  const first = target.startVersion(id(2));
  target.finishVersion(id(2), first, { ok: false });
  assert.equal(target.view()[0].versions[1].load, 'failed');
  assert.equal(target.canResolve(), false);
  ready(target, [id(2)]);
  assert.deepEqual(target.buildResolveRequest().basedOn, [id(1), id(2)], 'U1_EXACT_HEAD_SET');
  const deleted = model(view([version(1, 'delete', false), version(2, 'delete', false)]));
  assert.throws(() => deleted.keepWhole(id(1)));
  for (const field of FIELDS) deleted.chooseManual(field, 'explicit new content');
  const request = deleted.buildResolveRequest();
  assert.ok(request.fields);
  assert.ok(!Object.hasOwn(request, 'keep'));
});

test('U1-04 412 reload retains surviving choices, clears gone ones and leaves new ones unchosen', () => {
  const target = model();
  ready(target, [id(1), id(2)]);
  target.chooseVersion(FIELDS[0], id(1));
  target.chooseVersion(FIELDS[1], id(2));
  target.chooseManual(FIELDS[3], '保存\t原稿\r\n');
  target.applyConflictChanged(view([version(1), version(3)]));
  const updated = target.view();
  assert.equal(updated[0].choice.revision, id(1));
  assert.equal(updated[1].choice, null, 'U1_CLEAR_GONE');
  assert.equal(updated[1].changed, true);
  assert.equal(updated[2].changed, false);
  assert.equal(updated[3].choice.text, '保存\t原稿\r\n');
  assert.equal(updated[4].choice, null);
  ready(target, [id(3)]);
  target.chooseVersion(FIELDS[1], id(3));
  target.chooseVersion(FIELDS[4], id(3));
  assert.deepEqual(target.buildResolveRequest().basedOn, [id(1), id(3)]);
});

test('U1-05 every A1 state has visible text and an accessible announcement', () => {
  const states = [
    [{ unsaved: true }, 'Unsaved changes'], [{ syncState: 'saved-local' }, 'Saved on this device'],
    [{ state: 'syncing' }, 'Syncing…'], [{ state: 'idle-synced' }, 'Synced'],
    [{ state: 'offline' }, 'Offline – will sync later'], [{ state: 'failed-retrying' }, 'Sync failed – will retry'],
    [{ state: 'auth-required' }, 'Sign-in needed'], [{ conflict: true }, 'Conflict'],
  ];
  for (const [input, text] of states) {
    const output = getStatus(input, en);
    assert.equal(output.text, text, 'U1_STATUS_TEXT');
    assert.equal(output.announcement, text);
    assert.ok(output.icon);
    assert.ok(getStatus(input, zh).text);
  }
  assert.equal(getStatus({ state: 'idle-synced', syncState: 'saved-local' }, en).text, 'Saved on this device', 'U1_LOCAL_NOT_SYNCED');
  assert.equal(getStatus({ conflict: true, state: 'syncing', unsaved: true }, en).text, 'Conflict');
});

test('U1-01/U1-03 offline fake loads the control-character version under A155', async () => {
  const fake = await makeFakeApi('long');
  const client = createNoteClient({ fetch: fake, path: NOTE_PATH, csrf: 'synthetic-only' });
  const result = await client.note();
  const target = model(result.value);
  const revisions = target.revisionToLoad();
  for (const revision of revisions) {
    const generation = target.startVersion(revision);
    const response = await client.version(revision);
    target.finishVersion(revision, generation, response);
  }
  assert.equal(target.view()[0].versions[1].load, 'failed');
  const generation = target.startVersion(revisions[1]);
  const response = await client.version(revisions[1]);
  assert.equal(response.ok, true);
  assert.ok(Buffer.byteLength(JSON.stringify(response.value)) > 262_144);
  target.finishVersion(revisions[1], generation, response);
  target.keepWhole(revisions[1]);
  const original = target.view()[0].versions[1].text;
  target.chooseManual(FIELDS[0], original + '\t\r\n末尾');
  assert.equal(target.buildResolveRequest().fields[FIELDS[0]], original + '\t\r\n末尾');
});

test('all seven synthetic scenarios expose the declared data shapes', async () => {
  const count = { two: 2, delete: 3, unreadable: 3, stale: 2, long: 2, bothDeleted: 2 };
  for (const name of SCENARIOS) {
    const client = createNoteClient({ fetch: await makeFakeApi(name), path: NOTE_PATH, csrf: 'synthetic-only' });
    const data = await client.note();
    assert.equal(data.ok, true);
    if (name === 'status') {
      assert.equal(data.value.exists, false);
      assert.equal((await client.syncStatus()).value.state, 'idle-synced');
      continue;
    }
    assert.equal(data.value.versions.length, count[name]);
    const target = model(data.value);
    const list = target.revisionToLoad();
    if (name === 'delete' || name === 'unreadable') assert.equal(list.length, 2);
    if (name === 'bothDeleted') assert.equal(list.length, 0);
    if (name === 'stale') {
      ready(target, list);
      target.keepWhole(list[0]);
      const response = await client.resolve(target.buildResolveRequest());
      assert.equal(response.kind, 'conflict-changed');
      target.applyConflictChanged(response.view);
      assert.equal(target.view()[0].choice.revision, list[0]);
      assert.equal(target.canResolve(), false);
    }
  }
});
