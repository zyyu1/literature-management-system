// S2-01 mock fidelity: every normative Nutstore rule from DESIGN §2 has a test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMockNutstore, normalisePath } from '../src/mock-nutstore.mjs';
import { DEVICE_A, DEVICE_B } from '../support/helpers.mjs';

const VAULT = '/LMS/vault-mock';
const SECRET_A = 'synthetic-secret-a';
const SECRET_B = 'synthetic-secret-b';

function freshMock(options = {}) {
  const mock = createMockNutstore(options);
  mock.seedCollection(VAULT);
  mock.seedCollection(`${VAULT}/devices`);
  return mock;
}

function asA(mock, overrides = {}) {
  return { deviceId: DEVICE_A, credential: SECRET_A, ...overrides };
}

test('S2-01 MKCOL needs an existing parent (409) and refuses an existing collection (405)', () => {
  const mock = freshMock();
  assert.deepEqual(mock.mkcol('/missing/child'), { status: 409 });
  assert.equal(mock.rawExists('/missing/child'), false);

  const created = mock.mkcol(`${VAULT}/devices`);
  assert.equal(created.status, 405, 'the seeded collection already exists');
  assert.equal(mock.mkcol(`${VAULT}/new`).status, 201);
  assert.equal(mock.mkcol(`${VAULT}/new`).status, 405);
  assert.equal(mock.mkcol(`${VAULT}/new/deeper`).status, 201);
});

test('S2-01 PUT returns no ETag, GET returns one, and If-None-Match: * is ignored', () => {
  const mock = freshMock();
  const path = `${VAULT}/devices/file.json`;
  const first = mock.put(path, Buffer.from('{"v":1}'), {}, asA(mock));
  assert.equal(first.status, 201);
  assert.equal(Object.hasOwn(first, 'etag'), false, 'Nutstore PUT must not return an ETag');

  const read = mock.get(path, asA(mock));
  assert.equal(read.status, 200);
  assert.equal(typeof read.etag, 'string');
  assert.equal(read.bytes.toString(), '{"v":1}');

  // If-None-Match is ignored: a create can overwrite the existing file.
  const overwrite = mock.put(path, Buffer.from('{"v":2}'), { ifNoneMatch: '*' }, asA(mock));
  assert.equal(overwrite.status, 204, 'the existing file is overwritten, not protected');
  assert.equal(Object.hasOwn(overwrite, 'etag'), false);
  assert.equal(mock.get(path, asA(mock)).bytes.toString(), '{"v":2}');
  assert.equal(mock.requests().at(-1).ifNoneMatch, undefined);
});

test('S2-01 If-Match is enforced for sequential requests: stale ETag -> 412', () => {
  const mock = freshMock();
  const path = `${VAULT}/HEAD.json`;
  mock.put(path, Buffer.from('{"lastSeq":1}'), {}, asA(mock));
  const etag = mock.get(path, asA(mock)).etag;

  const matching = mock.put(path, Buffer.from('{"lastSeq":2}'), { ifMatch: etag }, asA(mock));
  assert.equal(matching.status, 204);
  const stale = mock.put(path, Buffer.from('{"lastSeq":3}'), { ifMatch: etag }, asA(mock));
  assert.equal(stale.status, 412);
  assert.equal(mock.get(path, asA(mock)).bytes.toString(), '{"lastSeq":2}');

  const noEtag = mock.put(path, Buffer.from('{"lastSeq":4}'), { ifMatch: '"missing"' }, asA(mock));
  assert.equal(noEtag.status, 412);
  assert.equal(mock.get(path, asA(mock)).bytes.toString(), '{"lastSeq":2}');
});

test('S2-01 concurrent conditional PUTs may both succeed (documented lost update)', () => {
  const mock = freshMock();
  const path = `${VAULT}/HEAD.json`;
  mock.put(path, Buffer.from('{"lastSeq":1}'), {}, asA(mock));
  const etag = mock.get(path, asA(mock)).etag;
  mock.openLostUpdateWindow(path);

  assert.equal(mock.put(path, Buffer.from('{"lastSeq":2}'), { ifMatch: etag }, asA(mock)).status, 204);
  // A second writer that read the same ETag also succeeds: the live lost-update case.
  assert.equal(mock.put(path, Buffer.from('{"lastSeq":3}'), { ifMatch: etag }, asA(mock)).status, 204);
  assert.equal(mock.get(path, asA(mock)).bytes.toString(), '{"lastSeq":3}');

  mock.closeLostUpdateWindow(path);
  assert.equal(mock.put(path, Buffer.from('{"lastSeq":4}'), { ifMatch: etag }, asA(mock)).status, 412);
});

test('S2-01 eventual visibility hides another device\'s new file until the delay elapses', () => {
  const mock = freshMock({ visibilityDelay: 2 });
  const path = `${VAULT}/devices/visible.json`;
  assert.equal(mock.put(path, Buffer.from('new'), {}, asA(mock)).status, 201);

  // The writer sees its own write immediately.
  assert.equal(mock.get(path, asA(mock)).status, 200);
  assert.deepEqual(mock.propfind(`${VAULT}/devices`, 1, asA(mock)).entries, ['visible.json']);

  // Another device still sees the old view.
  assert.equal(mock.get(path, { deviceId: DEVICE_B }).status, 404);
  assert.deepEqual(mock.propfind(`${VAULT}/devices`, 1, { deviceId: DEVICE_B }).entries, []);

  mock.tick(1);
  assert.equal(mock.get(path, { deviceId: DEVICE_B }).status, 404);
  mock.tick(1);
  assert.equal(mock.get(path, { deviceId: DEVICE_B }).status, 200);
  assert.deepEqual(mock.propfind(`${VAULT}/devices`, 1, { deviceId: DEVICE_B }).entries, ['visible.json']);
});

test('S2-01 the visibility delay can be configured per device and per file', () => {
  const mock = freshMock({
    visibilityDelay: (writer, path) => (path.endsWith('slow.json') ? 4 : 0),
  });
  mock.put(`${VAULT}/devices/fast.json`, Buffer.from('fast'), {}, asA(mock));
  mock.put(`${VAULT}/devices/slow.json`, Buffer.from('slow'), {}, asA(mock));
  const b = { deviceId: DEVICE_B };
  assert.equal(mock.get(`${VAULT}/devices/fast.json`, b).status, 200);
  assert.equal(mock.get(`${VAULT}/devices/slow.json`, b).status, 404);
  mock.tick(4);
  assert.equal(mock.get(`${VAULT}/devices/slow.json`, b).status, 200);
});

test('S2-01 PROPFIND Depth 1 lists child names only', () => {
  const mock = freshMock();
  mock.seedCollection(`${VAULT}/dir`);
  mock.seedFile(`${VAULT}/dir/file-a.json`, 'a');
  mock.seedCollection(`${VAULT}/dir/sub`);
  mock.seedFile(`${VAULT}/dir/sub/deep.json`, 'deep');

  const listing = mock.propfind(`${VAULT}/dir`, 1);
  assert.equal(listing.status, 207);
  assert.deepEqual(listing.entries, ['file-a.json', 'sub']);
  assert.deepEqual(mock.propfind(`${VAULT}/dir`, 0).entries, []);
  assert.equal(mock.propfind(`${VAULT}/dir/file-a.json`, 1).status, 405);
});

test('S2-01 DELETE is refused and every attempt is counted as an audit failure', () => {
  const mock = freshMock();
  const path = `${VAULT}/devices/orphan.json`;
  mock.put(path, Buffer.from('orphan'), {}, asA(mock));
  const before = mock.requestCount();

  assert.deepEqual(mock.delete(path, asA(mock)), { status: 405 });
  assert.equal(mock.deleteAttempts, 1);
  assert.equal(mock.requestCount(), before + 1);
  const record = mock.requests().at(-1);
  assert.equal(record.method, 'DELETE');
  assert.equal(record.path, path);
  assert.equal(record.status, 405);
  assert.equal(record.deleteAttempt, true);
  assert.equal(mock.rawExists(path), true, 'the file survives the refused delete');
});

test('S2-01 a wrong or revoked credential returns 401', () => {
  const mock = freshMock();
  mock.registerDevice(DEVICE_A, SECRET_A);
  const path = `${VAULT}/devices/auth.json`;
  const context = { deviceId: DEVICE_A, credential: SECRET_A };
  assert.equal(mock.put(path, Buffer.from('x'), {}, context).status, 201);
  assert.equal(mock.get(path, { deviceId: DEVICE_A, credential: 'wrong' }).status, 401);
  assert.equal(mock.get(path, { deviceId: DEVICE_B, credential: SECRET_B }).status, 401, 'unknown device');
  assert.equal(mock.get(path, context).status, 200);

  mock.revokeDevice(DEVICE_A);
  assert.equal(mock.get(path, context).status, 401);
  assert.equal(mock.put(path, Buffer.from('y'), {}, context).status, 401);
  assert.equal(mock.get(path, context).status, 401);
  mock.unrevokeDevice(DEVICE_A);
  assert.equal(mock.get(path, context).status, 200);
});

test('S2-01 the request audit records method, path, conditionals, caller and status — never a credential', () => {
  const mock = freshMock();
  mock.registerDevice(DEVICE_A, SECRET_A);
  const context = { deviceId: DEVICE_A, credential: SECRET_A };
  const path = `${VAULT}/devices/audit.json`;
  mock.put(path, Buffer.from('one'), {}, context);
  const etag = mock.get(path, context).etag;
  mock.put(path, Buffer.from('two'), { ifMatch: etag }, context);
  mock.mkcol(`${VAULT}/audit-dir`, context);
  mock.propfind(VAULT, 1, context);

  const records = mock.requests();
  assert.ok(records.length >= 5);
  for (const record of records) {
    assert.equal(typeof record.method, 'string');
    assert.equal(typeof record.path, 'string');
    assert.equal(record.path, normalisePath(record.path));
    assert.equal(typeof record.status, 'number');
    assert.equal(typeof record.tick, 'number');
    assert.equal(record.caller, DEVICE_A);
    assert.equal(Object.hasOwn(record, 'credential'), false);
    assert.equal(Object.hasOwn(record, 'authorization'), false);
  }
  const conditional = records.find((record) => record.method === 'PUT' && record.ifMatch !== undefined);
  assert.ok(conditional, 'the If-Match header is recorded');
  assert.equal(conditional.ifMatch, etag);
  assert.equal(JSON.stringify(records).includes(SECRET_A), false, 'no credential in the audit');
});
