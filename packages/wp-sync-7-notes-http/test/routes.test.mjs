import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createSyncedNoteServer, NOTE_BODY_RESPONSE_LIMIT } from '../src/server.mjs';
import { buildResearchNoteMarkdown } from '../../wp-04-research-notes-r1/src/export.mjs';
import { createCatalog, paperKey } from '../../wp-02-project-paper-read/src/catalog.mjs';
import { noteIdFor } from '../../wp-sync-3-notes-bridge/src/note-id.mjs';
import { createConflict, converge, code, equalView, makeFields, makeWorld, newOperationId,
  PATH, NOW, STATUS, TUPLE, NOTE_KEYS, loadRawFixtures } from '../support/harness.mjs';

async function setup(t, options) {
  const world = await makeWorld(options);
  t.after(() => world.close());
  return world;
}
const tag = (revision) => '"rev_' + revision + '"';
const writeBody = (actor, fields = makeFields('hello')) => ({
  operationId: newOperationId(), modelRunId: actor.runId, scope: 'GLOBAL_PAPER', fields,
});
const versionIds = (view) => view.versions.map(({ revision }) => revision);

test('S7-01 loopback envelope and neutral errors', { timeout: 6000 }, async (t) => {
  const { devices: [a] } = await setup(t, { count: 1 });
  for (const options of [{ host: '0.0.0.0' }, { port: 12 }]) {
    assert.throws(() => createSyncedNoteServer(options), /UNSAFE_CONFIG/);
  }
  assert.equal(a.address.host, '127.0.0.1');
  assert.equal((await a.get('/api/v1/health')).body.syncBacked, true);
  code(await a.call('DELETE', PATH), 405, 'METHOD_NOT_ALLOWED');
  assert.equal((await a.call('DELETE', PATH)).headers.allow, 'GET, PUT');
  code(await a.get(PATH + '/unknown'), 404, 'NO_ROUTE');
  code(await a.get(PATH + '?x=1'), 400, 'INVALID_QUERY');
  code(await a.call('GET', PATH, {}, a.foreign), 403, 'NOT_AVAILABLE');
  code(await a.get(PATH.replace('XFAKE002', 'UNLISTED')), 403, 'NOT_AVAILABLE');
  assert.equal((await a.call('GET', PATH, {}, a.workspace)).status, 200);
  code(await a.call('PUT', PATH, { ifNoneMatch: '*', body: writeBody(a) }, a.workspace), 403, 'WORKSPACE_READ_ONLY');
  for (const [options, expected, status = 403] of [
    [{ origin: 'http://127.0.0.1:99' }, 'ORIGIN_DENIED'],
    [{ fetchSite: 'cross-site' }, 'FETCH_METADATA_DENIED'],
    [{ csrf: 'invalid' }, 'CSRF_DENIED'],
    [{ rawBody: Buffer.from([255]) }, 'INVALID_TEXT', 422],
    [{ rawBody: Buffer.from('{"operationId":"first","operationId":"second"}') }, 'DUPLICATE_FIELD', 422],
    [{ rawBody: Buffer.alloc(65537, 'x') }, 'BODY_TOO_LARGE', 413],
  ]) code(await a.call('PUT', PATH, {
    ifNoneMatch: '*', body: writeBody(a), ...options,
  }), status, expected);
  code(await a.call('PUT', PATH, { ifNoneMatch: '*', body: { ...writeBody(a), extra: true } }), 400, 'UNKNOWN_FIELD');
  code(await a.call('GET', PATH + '/versions/' + 'a'.repeat(32), {}, a.foreign), 403, 'NOT_AVAILABLE');
  for (const row of a.server.logs) assert.deepEqual(Object.keys(row), ['t', 'method', 'route', 'status', 'code']);
  for (const value of [a.owner.cookieValue, a.owner.csrfToken, a.secret, 'XFAKE002']) {
    assert.ok(!JSON.stringify(a.server.logs).includes(value), 'S7_LOG_REDACTED');
  }
});

test('S7-02 write preconditions, exact replay and renderer parity', { timeout: 6000 }, async (t) => {
  const { devices: [a], fixtures } = await setup(t, { count: 1 });
  const text = makeFields('\tMarkdown **work**\r\n研究🧪\u0001 ');
  const body = writeBody(a, text);
  code(await a.call('PUT', PATH, { body }), 428, 'PRECONDITION_REQUIRED');
  code(await a.call('PUT', PATH, { body, ifMatch: 'W/"weak"' }), 400, 'INVALID_PRECONDITION');
  const first = await a.call('PUT', PATH, { body, ifNoneMatch: '*' });
  assert.equal(first.status, 201);
  assert.equal(first.body.syncState, 'saved-local', 'S7_WRITE_LOCAL');
  assert.equal((await a.get()).headers.etag, tag(first.body.revision));
  assert.deepEqual((await a.get()).body.fields, text);
  const replay = await a.call('PUT', PATH, { body, ifNoneMatch: '*' });
  assert.equal(replay.status, 201);
  assert.deepEqual(replay.body, { ...first.body, replayed: true });
  assert.equal(a.engine.store.ownOps().length, 1);
  code(await a.call('PUT', PATH, { body: { ...body, fields: makeFields('other') }, ifNoneMatch: '*' }),
    409, 'OPERATION_ID_REUSE', 'S7_REPLAY_FINGERPRINT');
  code(await a.create(makeFields('duplicate')), 412, 'NOTE_EXISTS');
  const stale = await a.put('a'.repeat(32), text);
  code(stale, 412, 'STALE_RESOURCE_REVISION');
  assert.equal(stale.body.currentRevision, first.body.revision);
  const paper = createCatalog(fixtures.wp02).papers.get(paperKey(...TUPLE));
  const expected = buildResearchNoteMarkdown({ ...paper, fields: text });
  assert.equal((await a.get(PATH + '/export')).text, expected);
  assert.equal(a.engine.store.ownOps().length, 1);
  const updated = await a.put(first.body.revision, makeFields('updated'));
  assert.equal(updated.status, 200);
  code(await a.get(PATH + '/versions/' + first.body.revision), 404, 'NOT_A_CURRENT_VERSION', 'S7_OLD_VERSION_REFUSED');
});

test('S7-03 conflict summary, local marker, authorization and exact resolve set', { timeout: 6000 }, async (t) => {
  const world = await setup(t);
  const [a, b] = world.devices;
  const view = await createConflict(world);
  assert.equal(view.conflict, true);
  assert.equal((await a.get()).headers.etag, undefined, 'S7_CONFLICT_NO_ETAG');
  assert.ok(!Object.hasOwn(view, 'fields') && view.versions.every((row) => !Object.hasOwn(row, 'fields')), 'S7_SUMMARY_WITHOUT_TEXT');
  const ids = versionIds(view);
  assert.deepEqual(view.summary.fields.map(({ name }) => name), NOTE_KEYS);
  assert.ok(view.summary.fields.every(({ differs, digests }) => differs && digests.length === 2));
  const current = await a.get(PATH + '/versions/' + ids[0]);
  assert.equal(current.headers.etag, tag(ids[0]));
  const opCount = a.engine.store.ownOps().length;
  code(await a.put(ids[0], makeFields('blocked')), 409, 'NOTE_IN_CONFLICT', 'S7_CONFLICT_PUT');
  assert.equal(a.engine.store.ownOps().length, opCount);
  code(await a.get(PATH + '/export'), 409, 'NOTE_IN_CONFLICT', 'S7_CONFLICT_EXPORT');
  const stale = await b.resolve([ids[0]], { fields: makeFields('blocked') });
  code(stale, 412, 'CONFLICT_CHANGED', 'S7_BASED_ON');
  assert.deepEqual(versionIds(stale.body), ids);
  const resolution = { operationId: newOperationId(), modelRunId: a.runId, basedOn: ids, fields: makeFields('merged') };
  code(await a.call('POST', PATH + '/resolve', { body: resolution, csrf: 'bad' }), 403, 'CSRF_DENIED', 'S7_RESOLVE_CSRF');
  code(await a.call('POST', PATH + '/resolve', { body: resolution }, a.workspace), 403, 'WORKSPACE_READ_ONLY', 'S7_WORKSPACE_RESOLVE');
  const solved = await a.call('POST', PATH + '/resolve', { body: resolution });
  assert.equal(solved.body.syncState, 'saved-local');
  await converge(world.devices);
  const reads = await Promise.all(world.devices.map((device) => device.get()));
  assert.equal(equalView(world.devices, reads).revision, solved.body.revision);
  assert.equal(reads[0].body.syncState, 'synced');
  assert.deepEqual((await a.call('POST', PATH + '/resolve', { body: { ...resolution, basedOn: [...ids].reverse() } })).body,
    { ...solved.body, replayed: true });
});

test('S7-04 concurrent resolutions conflict and can be resolved again', { timeout: 6000 }, async (t) => {
  const world = await setup(t);
  const [a, b] = world.devices;
  const initial = await createConflict(world);
  const concurrent = await Promise.all([a.resolve(versionIds(initial), { fields: makeFields('A') }),
    b.resolve(versionIds(initial), { fields: makeFields('B') })]);
  concurrent.forEach(({ status }) => assert.equal(status, 200));
  await converge(world.devices);
  const shared = equalView(world.devices, await Promise.all(world.devices.map((device) => device.get())));
  assert.equal(shared.conflict, true);
  const solved = await b.resolve(versionIds(shared), { keep: shared.versions[0].revision });
  assert.equal(solved.status, 200);
  await converge(world.devices);
  assert.equal(equalView(world.devices, await Promise.all(world.devices.map((device) => device.get()))).revision, solved.body.revision);
});

test('S7-05 delete and unreadable heads cannot be kept', { timeout: 6000 }, async (t) => {
  const world = await setup(t);
  const [a, b] = world.devices;
  const created = await a.create(makeFields('base'));
  await converge(world.devices);
  a.noteService.delete(TUPLE, { ifRevision: created.body.revision });
  b.engine.editNote(noteIdFor(TUPLE), { title: 'intentionally unreadable', text: 'wrong codec', tags: [] });
  await converge(world.devices);
  const { body } = await a.get();
  const deleted = body.versions.find((version) => version.kind === 'delete');
  const unreadable = body.versions.find((version) => version.kind === 'edit');
  assert.equal(deleted.readable, false);
  assert.equal(unreadable.readable, false);
  assert.equal((await a.get(PATH + '/versions/' + deleted.revision)).body.fields, null);
  assert.equal((await a.get(PATH + '/versions/' + unreadable.revision)).body.fields, null);
  code(await a.resolve(versionIds(body), { keep: deleted.revision }), 409, 'KEEP_DELETE_REFUSED', 'S7_KEEP_DELETE');
  code(await a.resolve(versionIds(body), { keep: unreadable.revision }), 409, 'KEEP_UNREADABLE_REFUSED');
  assert.equal(world.service.mock.deleteAttempts, 0);
});

test('S7-06 sync status and single-flight manual trigger', { timeout: 6000 }, async (t) => {
  let unblock;
  const barrier = new Promise((resolve) => { unblock = resolve; });
  let active = 0;
  let maxActive = 0;
  const world = await setup(t, { count: 1, hooks: [{
    async 'before-cycle'() { active += 1; maxActive = Math.max(maxActive, active); try { await barrier; } finally { active -= 1; } },
  }] });
  const [a] = world.devices;
  t.after(unblock);
  await a.create(makeFields('pending'));
  assert.equal((await a.get(STATUS)).body.state, 'pending');
  code(await a.call('POST', NOW, { csrf: 'bad' }), 403, 'CSRF_DENIED', 'S7_SYNC_CSRF');
  const first = await a.call('POST', NOW);
  const second = await a.call('POST', NOW);
  assert.equal(first.status, 202);
  assert.equal(second.status, 202);
  assert.equal(active, 1);
  assert.equal((await a.get(STATUS)).body.state, 'syncing');
  // The queued cycle starts only after the first barrier is released.
  unblock();
  await a.engine.settle();
  assert.equal(maxActive, 1);
  assert.equal(a.engine.status().cycles, 2);
  const synced = await a.get(STATUS);
  assert.equal(synced.body.state, 'idle-synced');
  assert.ok(synced.body.lastSyncedHlc);
  assert.deepEqual(Object.keys(synced.body), ['state', 'pendingOps', 'conflicts', 'lastSyncedHlc'], 'S7_STATUS_PUBLIC');
  world.service.enqueue({ kind: '5xx', method: 'PROPFIND' });
  await assert.rejects(a.engine.syncNow(), { code: '5XX' });
  assert.equal((await a.get(STATUS)).body.state, 'failed-retrying');
  world.service.mock.revokeDevice(a.id);
  await assert.rejects(a.engine.syncNow(), { code: 'AUTH_REQUIRED' });
  assert.equal((await a.get(STATUS)).body.state, 'auth-required');
});

test('S7-08 five distinct 48 KiB versions use digests and individual version reads', { timeout: 9000 }, async (t) => {
  const world = await setup(t, { count: 5 });
  const [a] = world.devices;
  const created = await a.create(makeFields('initial'));
  await converge(world.devices);
  const expected = new Map(world.devices.map((device, index) => [device, Object.fromEntries(NOTE_KEYS.map((key, pos) =>
    [key, pos < 3 ? String.fromCharCode(65 + index).repeat(16_384) : '']))]));
  const updated = await Promise.all(world.devices.map((device) => device.put(created.body.revision, expected.get(device))));
  updated.forEach((reply) => assert.equal(reply.status, 200));
  await converge(world.devices);
  const view = await a.get();
  assert.equal(view.body.versions.length, 5);
  assert.ok(view.rawBody.length < 262_144);
  assert.ok(view.body.versions.every((entry) => !Object.hasOwn(entry, 'fields')));
  for (const [index, version] of updated.entries()) {
    const response = await a.get(PATH + '/versions/' + version.body.revision);
    assert.deepEqual(response.body.fields, expected.get(world.devices[index]));
    const header = view.body.versions.find(({ revision }) => revision === version.body.revision);
    for (const key of NOTE_KEYS) {
      assert.equal(header.fieldDigests[key], createHash('sha256').update(response.body.fields[key]).digest('hex'));
    }
  }
});

test('S7-09 worst-case JSON fits body-only cap with exact limit rejection', { timeout: 8000 }, async (t) => {
  const lower = await setup(t, { count: 1, seed: 3, serverOptions: { responseBudgetBytes: 256 } });
  code(await lower.devices[0].get('/api/v1/health'), 500, 'RESPONSE_TOO_LARGE', 'S7_OTHER_CAP');
  const { devices: [a] } = await setup(t, { count: 1 });
  for (const [index, token] of ['\u0001', '"\\', '藏🧪'].entries()) {
    const fields = Object.fromEntries(NOTE_KEYS.map((key, pos) => {
      const bytes = pos < 3 ? 15_360 : 1_536;
      return [key, token.repeat(Math.floor(bytes / Buffer.byteLength(token)))];
    }));
    if (index === 0) NOTE_KEYS.forEach((key, pos) => { fields[key] = '\u0001'.repeat([16_384, 16_384, 8_192, 4_096, 4_096][pos]); });
    const before = a.noteService.read(TUPLE);
    const { revision } = a.noteService.write(TUPLE, fields, before.exists ? { ifRevision: before.revision } : { create: true });
    for (const path of [PATH, PATH + '/versions/' + revision]) {
      const received = await a.get(path);
      assert.equal(received.status, 200);
      assert.deepEqual(received.body.fields, fields);
      assert.ok(received.rawBody.length <= NOTE_BODY_RESPONSE_LIMIT);
      if (index === 0) assert.ok(received.rawBody.length > 262_144);
    }
  }
  const exact = await setup(t, { count: 1, seed: 2, serverOptions: { noteBodyResponseBudgetBytes: 512 } });
  const b = exact.devices[0];
  const initial = await b.create(makeFields('small'));
  const revision = initial.body.revision;
  const path = PATH + '/versions/' + revision;
  const baseline = await b.get(path);
  assert.equal(baseline.status, 200);
  const original = b.engine.replica.graph.note(noteIdFor(TUPLE)).snapshot.bind(b.engine.replica.graph.note(noteIdFor(TUPLE)));
  const node = b.engine.replica.graph.note(noteIdFor(TUPLE));
  const padded = 'X'.repeat(512 - baseline.rawBody.length);
  const addPadding = (size) => {
    node.snapshot = () => {
      const data = original();
      const head = data.heads[0];
      head.body.fields.researchQuestion += padded + 'X'.repeat(size);
      return data;
    };
  };
  addPadding(0);
  assert.equal((await b.get(path)).rawBody.length, 512);
  addPadding(1);
  code(await b.get(path), 500, 'RESPONSE_TOO_LARGE', 'S7_BODY_CAP');
  assert.equal(b.engine.store.ownOps().length, 1);

});

test('S7-08 64 summary versions fit and 65 are refused', { timeout: 5000 }, async (t) => {
  let count = 64;
  const deviceId = '1'.padStart(32, '0');
  const noteService = {
    deviceId,
    read() {
      const fields = makeFields('synthetic');
      return { exists: true, conflict: true, versions: Array.from({ length: count }, (_, index) => ({
        versionId: index.toString(16).padStart(32, '0'), kind: 'edit', deviceId,
        hlc: { wall: 1, counter: index }, fields, readable: true,
      })) };
    },
  };
  const { devices: [a] } = await setup(t, { count: 1, serverOptions: { noteService } });
  const ok = await a.get();
  assert.equal(ok.status, 200);
  assert.equal(ok.body.versions.length, 64);
  assert.ok(ok.rawBody.length < 262_144);
  count += 1;
  code(await a.get(), 409, 'CONFLICT_TOO_MANY_VERSIONS');
});
