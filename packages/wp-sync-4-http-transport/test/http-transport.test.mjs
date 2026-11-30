import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { assertTransport, AuthRequiredError, createCredentialSource } from '../../wp-sync-2-sync-cycle/src/transport.mjs';
import { LocalStore } from '../../wp-sync-2-sync-cycle/src/local-store.mjs';
import { SyncEngine } from '../../wp-sync-2-sync-cycle/src/sync-engine.mjs';
import { createHttpTransport } from '../src/http-transport.mjs';
import { createMemoryCredentialStore, credentialSourceFromStore } from '../src/credential-store.mjs';
import { parseMultistatus } from '../src/webdav-xml.mjs';
import { createFakeNutstoreServer } from '../support/fake-nutstore-server.mjs';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const ID = 'a'.repeat(32);
const VAULT = 'example-vault';
const ROOT = '/LMS/' + VAULT;
const SECRET = 'secret-synthetic-unique-442!';
const FILE = ROOT + '/file';
const DAV = 'https://dav.jianguoyun.com/dav/';

async function fixture(t, options = {}) {
  const server = await createFakeNutstoreServer({ devices: { [ID]: SECRET }, ...options });
  t.after(() => server.close());
  const make = (overrides = {}) => createHttpTransport({
    baseUrl: server.baseUrl, allowLoopbackHttp: true, vaultRoot: ROOT,
    credentials: createCredentialSource(() => SECRET), deviceId: ID, ...overrides,
  });
  return { server, make };
}

async function bootstrap(http) {
  assert.deepEqual(await http.mkcol('/LMS'), { status: 201 });
  assert.deepEqual(await http.mkcol(ROOT), { status: 201 });
}

function xmlResponse(href, property) {
  return '<D:response><D:href>' + href + '</D:href><D:propstat><D:prop>' + property +
    '</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';
}

const xml = (body) => '<D:multistatus xmlns:D="DAV:">' + body + '</D:multistatus>';

test('S4-01 frozen four async methods and mock result shape', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const http = make();
  assert.equal(assertTransport(http), http);
  assert.ok(Object.isFrozen(http));
  assert.deepEqual(Object.keys(http), ['propfind', 'get', 'put', 'mkcol']);
  assert.equal(http.delete, undefined);
  for (const method of Object.values(http)) assert.equal(method.constructor.name, 'AsyncFunction');
  await bootstrap(http);
  assert.deepEqual(await http.put(FILE, 'hello'), { status: 201 });
  const context = { deviceId: ID, credential: SECRET };
  assert.deepEqual(await http.get(FILE), server.mock.get(FILE, context));
  assert.deepEqual(await http.propfind(ROOT, 1), server.mock.propfind(ROOT, 1, context));
  assert.deepEqual(await http.propfind(ROOT, 0), server.mock.propfind(ROOT, 0, context));
  assert.deepEqual(await http.get(ROOT + '/missing'), { status: 404 });
});

test('S4-02 percent encoding and HTTP headers', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const http = make();
  await bootstrap(http);
  const path = ROOT + '/文 档#100%';
  assert.deepEqual(await http.put(path, Buffer.from([0, 255]), { ifNoneMatch: '*' }), { status: 201 });
  assert.deepEqual((await http.get(path)).bytes, Buffer.from([0, 255]));
  assert.deepEqual((await http.propfind(ROOT)).entries, ['文 档#100%']);
  assert.equal((await http.propfind(ROOT, 0)).entries.length, 0);
  await assert.rejects(http.propfind(ROOT, 2), { code: 'HTTP_DEPTH_INVALID' });
  const put = server.requests().find((row) => row.method === 'PUT');
  assert.equal(put.wirePath, '/dav' + ROOT + '/%E6%96%87%20%E6%A1%A3%23100%25');
  assert.equal(put.ifNoneMatch, '*');
  assert.equal(put.userAgent, 'LMS-WebDAV/1.0');
  assert.equal(put.hasBasicAuth, true);
  assert.equal(put.cookie, false);
  assert.equal(put.expect, false);
  assert.deepEqual(server.requests().filter((row) => row.depth).map((row) => row.depth), ['1', '0']);
});

test('S4-02 If-Match passes through without modification', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const http = make();
  await bootstrap(http);
  await http.put(FILE, 'first');
  const { etag } = await http.get(FILE);
  assert.deepEqual(await http.put(FILE, 'second', { ifMatch: etag }), { status: 204 });
  assert.deepEqual(await http.put(FILE, 'third', { ifMatch: etag }), { status: 412 });
  assert.deepEqual(server.requests().filter((row) => row.method === 'PUT').slice(1).map((row) => row.ifMatch), [etag, etag]);
});

test('S4-02 preserves weak tags and omits missing tags', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const http = make();
  server.enqueue({ kind: 'reply', headers: { ETag: 'W/"weak-one"' }, body: 'x' });
  assert.deepEqual(await http.get(FILE), { status: 200, bytes: Buffer.from('x'), etag: 'W/"weak-one"' });
  server.enqueue({ kind: 'reply', body: 'x' });
  assert.deepEqual(await http.get(FILE), { status: 200, bytes: Buffer.from('x') });
});

test('S4-02 XML decodes names and rejects malformed, oversized and entity-bearing input', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const sample = xml(
    xmlResponse('/dav' + ROOT + '/', '<D:resourcetype><D:collection/></D:resourcetype><D:getetag>"root"</D:getetag>') +
    xmlResponse('/dav' + ROOT + '/caf%C3%A9%23%25', '<D:resourcetype/><D:getetag>W/"weak"</D:getetag>'),
  );
  assert.deepEqual(parseMultistatus(sample), [
    { origin: null, path: '/dav' + ROOT, collection: true, etag: '"root"' },
    { origin: null, path: '/dav' + ROOT + '/café#%', collection: false, etag: 'W/"weak"' },
  ]);
  const http = make();
  server.enqueue({ kind: 'reply', status: 207, body: sample });
  assert.deepEqual(await http.propfind(ROOT), { status: 207, etag: '"root"', entries: ['café#%'] });
  for (const body of [
    '<D:multistatus xmlns:D="DAV:"><D:response/></D:multistatus>',
    '<D:multistatus xmlns:D="DAV:">',
    '<!DOCTYPE X [<!ENTITY test "expansion">]>' + xml(''),
    xml(xmlResponse('/dav/' + ROOT + '/&test;', '')),
    xml(xmlResponse('/dav/' + ROOT + '/bad%2Fchild', '<D:resourcetype/>')),
  ]) {
    assert.throws(() => parseMultistatus(body), { code: 'PROPFIND_XML_INVALID' });
    server.enqueue({ kind: 'reply', status: 207, body });
    await assert.rejects(http.propfind(ROOT), { code: 'PROPFIND_XML_INVALID' });
  }
  assert.throws(() => parseMultistatus(sample, 32), { code: 'BODY_TOO_LARGE' });
  server.enqueue({ kind: 'reply', status: 207, body: sample });
  await assert.rejects(make({ limits: { maxPropfindBytes: 32 } }).propfind(ROOT), { code: 'BODY_TOO_LARGE' });
});

test('S4-03 only configured production or literal loopback origin', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  assert.doesNotThrow(() => make({ baseUrl: DAV, allowLoopbackHttp: false }));
  for (const baseUrl of [
    'https://elsewhere.invalid/dav/', 'http://dav.jianguoyun.com/dav/',
    'https://dav.jianguoyun.com:443/dav/', 'https://dav.jianguoyun.com/dav/?',
    'https://dav.jianguoyun.com/dav/#', 'https://x:y@dav.jianguoyun.com/dav/',
    'http://localhost:3000/dav/', 'http://127.0.0.2:3000/dav/',
    'http://127.0.0.1:65536/dav/', 'http://127.0.0.1/dav/',
    'http://127.0.0.1:3000/dav/../', server.baseUrl + '?secret',
  ]) assert.throws(() => make({ baseUrl }), { code: 'HTTP_ORIGIN_REFUSED' }, 'S4_ORIGIN_REFUSED');
  assert.throws(() => make({ allowLoopbackHttp: false }), { code: 'HTTP_ORIGIN_REFUSED' });
  assert.deepEqual(server.connections(), []);
});

test('S4-03 only MKCOL may target the exact bootstrap parent', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const http = make();
  for (const [method, path] of [
    ['get', '/LMS'], ['put', '/LMS'], ['propfind', '/LMS'], ['mkcol', '/LMS/'],
    ['mkcol', '/'], ['mkcol', '/LMS/other'], ['mkcol', ROOT + 'x'],
    ['mkcol', '/LMSx'], ['get', 'http://127.0.0.1:1/dav/'],
    ['get', '//other.invalid/x'], ['get', ROOT + '/..'], ['get', ROOT + '/.'],
    ['get', ROOT + '/.%2e'], ['get', ROOT + '/a%2fb'], ['get', ROOT + '/a%255cb'],
    ['get', ROOT + '/x\x00y'], ['get', ROOT + '/x\\y'],
  ]) {
    const run = method === 'put' ? http.put(path, 'x') : http[method](path);
    await assert.rejects(run, { code: 'VAULT_PATH_OUTSIDE' }, 'S4_PATH_REFUSED ' + method + ' ' + path);
  }
  assert.equal(server.connections().length, 0);
  assert.deepEqual(await http.mkcol('/LMS'), { status: 201 });
  assert.equal(server.connections().length, 1);
});

test('S4-03 redirect is refused and proxy variables are ignored', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const other = await createFakeNutstoreServer();
  t.after(() => other.close());
  const saved = process.env.HTTP_PROXY;
  process.env.HTTP_PROXY = other.baseUrl;
  try {
    server.enqueue({ kind: 'redirect', location: other.baseUrl + 'should-not-be-called' });
    await assert.rejects(make().get(FILE), { code: 'HTTP_REDIRECT_REFUSED' }, 'S4_REDIRECT_REFUSED');
    assert.equal(other.connections().length, 0);
    assert.equal(server.requests().length, 1);
    assert.equal(server.requests()[0].hasBasicAuth, true);
    assert.ok(server.connections().every((item) => item.localAddress === '127.0.0.1' && item.remoteAddress === '127.0.0.1'));
  } finally {
    if (saved === undefined) delete process.env.HTTP_PROXY;
    else process.env.HTTP_PROXY = saved;
  }
});

test('S4-03 logs and errors never expose credential material', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const logs = [];
  const http = make({ logger: (record) => logs.push(record) });
  const token = Buffer.from(ID + ':' + SECRET).toString('base64');
  const sensitive = [SECRET, encodeURIComponent(SECRET), token];
  server.enqueue({ kind: 'reply', body: token });
  await assert.rejects(http.get(FILE), { code: 'HTTP_CREDENTIAL_REFLECTION' }, 'S4_RESPONSE_REDACTED');
  server.enqueue({ kind: '5xx' });
  let error;
  try { await http.get(FILE); } catch (caught) { error = caught; }
  assert.equal(error.code, '5XX');
  assert.equal(error.cause, undefined);
  await assert.rejects(http.get(ROOT + '/' + SECRET), { code: 'HTTP_CREDENTIAL_REFLECTION' });
  await assert.rejects(make({ credentials: {
    get() { throw new Error(SECRET); },
  } }).get(FILE), (caught) => caught.code === 'HTTP_CREDENTIALS_INVALID' && !caught.stack.includes(SECRET));
  const output = JSON.stringify({ logs, requests: server.requests(), error: error.stack });
  for (const value of sensitive) assert.ok(!output.includes(value), 'S4_SECRET_LEAK');
  assert.deepEqual(Object.keys(logs[0]), ['method', 'pathTemplate', 'status', 'durationMs']);
});

test('S4-04 timeouts and transport fault codes', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const http = make({ limits: { totalTimeoutMs: 80, connectTimeoutMs: 50, maxResponseBytes: 500, maxHeaderBytes: 384 } });
  for (const [kind, code] of [['delay', 'TIMEOUT'], ['reset', 'RESET'], ['5xx', '5XX'], ['truncate', 'RESET'], ['oversize', 'BODY_TOO_LARGE']]) {
    server.enqueue({ kind, ms: 175 });
    await assert.rejects(http.get(FILE), { code }, 'S4_FAULT_' + kind);
  }
  server.enqueue({ kind: 'reply', body: 'x', headers: { 'X-Large': 'v'.repeat(800) } });
  await assert.rejects(http.get(FILE), { code: 'BODY_TOO_LARGE' });
});

test('S4-05 HTTP fake preserves Nutstore visibility and counts refused deletion', { timeout: 4000 }, async (t) => {
  const second = 'b'.repeat(32);
  const otherSecret = 'secret-synthetic-other-443';
  const { server, make } = await fixture(t, { devices: { [ID]: SECRET, [second]: otherSecret }, visibilityDelay: 2 });
  const http = make();
  const other = make({ deviceId: second, credentials: createCredentialSource(() => otherSecret) });
  assert.deepEqual(await http.mkcol(ROOT), { status: 409 });
  await bootstrap(http);
  assert.deepEqual(await http.mkcol(ROOT), { status: 405 });
  server.mock.tick(2);
  assert.deepEqual(await http.put(FILE, 'first', { ifNoneMatch: '*' }), { status: 201 });
  assert.deepEqual(await http.put(FILE, 'second', { ifNoneMatch: '*' }), { status: 204 });
  assert.deepEqual(await other.get(FILE), { status: 404 });
  assert.deepEqual((await other.propfind(ROOT)).entries, []);
  server.mock.tick(2);
  assert.equal((await other.get(FILE)).bytes.toString(), 'second');
  assert.deepEqual((await other.propfind(ROOT)).entries, ['file']);
  const result = await fetch(server.baseUrl + FILE.slice(1), {
    method: 'DELETE', headers: { Authorization: 'Basic ' + Buffer.from(ID + ':' + SECRET).toString('base64') },
  });
  assert.equal(result.status, 405);
  assert.equal(server.mock.deleteAttempts, 1);
  assert.equal(server.requests().filter((record) => record.method === 'DELETE').length, 1);
});

test('S4-07 401 is an AuthRequiredError with no retry until credential update', { timeout: 4000 }, async (t) => {
  const { server, make } = await fixture(t);
  const credentials = createCredentialSource(() => SECRET);
  const wrongUser = make({ deviceId: 'wrong-user' });
  await assert.rejects(wrongUser.mkcol('/LMS'), AuthRequiredError, 'S4_AUTH_REQUIRED');
  const http = make({ credentials });
  server.mock.revokeDevice(ID);
  await assert.rejects(http.mkcol('/LMS'), AuthRequiredError, 'S4_AUTH_REQUIRED');
  const engine = new SyncEngine({ deviceId: ID, vaultId: VAULT, store: new LocalStore({ deviceId: ID, vaultId: VAULT }), transport: http, credentials });
  t.after(() => engine.stop());
  await assert.rejects(engine.syncNow(), AuthRequiredError);
  assert.equal(engine.status().state, 'AUTH_REQUIRED');
  const count = server.requests().length;
  await assert.rejects(engine.syncNow(), AuthRequiredError);
  assert.equal(server.requests().length, count);
  const renewed = 'new-synthetic-password-476';
  server.setDevice(ID, renewed);
  engine.setCredentialProvider(() => renewed);
  await engine.syncNow();
  assert.ok(server.requests().length > count);
});

test('S4-08 credential store is per device, clears and writes no files', { timeout: 4000 }, async () => {
  const folder = await mkdtemp(join(tmpdir(), 'wp-sync-4-'));
  const saved = process.cwd();
  try {
    process.chdir(folder);
    const store = createMemoryCredentialStore();
    const source = credentialSourceFromStore(store, ID);
    assert.equal(source.get(), null);
    store.set(ID, SECRET);
    store.set('b', 'isolated-synthetic');
    assert.equal(source.get(), SECRET);
    assert.equal(store.get('b'), 'isolated-synthetic');
    store.clear(ID);
    assert.equal(source.available(), false);
    assert.equal(store.get('b'), 'isolated-synthetic');
    assert.deepEqual(await readdir(folder), []);
  } finally {
    process.chdir(saved);
    await rm(folder, { recursive: true, force: true });
  }
});
