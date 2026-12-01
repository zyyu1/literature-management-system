import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeviceGateway } from '../src/gateway.mjs';
import { createSandboxWebdav } from '../src/sandbox-webdav.mjs';
import { startSandbox } from '../src/sandbox.mjs';
import { listenLoopback } from '../support/http-server.mjs';
import { call } from '../support/http-client.mjs';

async function rejectedStartup(start, error) {
  await assert.rejects(async () => {
    const running = await start();
    await running.close();
  }, error);
}

test('U2-01 gateway Host, Origin, metadata, whitelist, path, static policies and bounded requests', async (t) => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const a = sandbox.devices[0];
  const url = a.gateway.origin;
  const post = (path, headers, body) => call(url, path, { method: 'POST', headers, body });
  const same = { Origin: url, 'Sec-Fetch-Site': 'same-origin' };
  await assert.rejects(createDeviceGateway({ host: '0.0.0.0' }), /Gateway requires/);
  assert.equal(a.gateway.address.address, '127.0.0.1');
  assert.equal((await call(url, '/api/v1/health', { headers: { Host: 'foreign.invalid' } })).status, 421);
  assert.equal((await post('/api/v1/sync/now', { ...same, Origin: 'null' })).status, 403);
  assert.equal((await post('/api/v1/sync/now', { 'Sec-Fetch-Site': 'same-origin' })).status, 403);
  assert.equal((await post('/api/v1/sync/now', { Origin: url })).status, 403);
  assert.equal((await post('/dev/offline', { Origin: url })).status, 403);
  const exports = '/api/v1/papers/user/fakeLib01/XFAKE001/research-note/export';
  const upstreamRequests = a.server.stats.requests;
  assert.equal((await call(url, exports)).status, 404);
  assert.equal(a.server.stats.requests, upstreamRequests);
  for (const path of ['/../app.mjs', '/ui-1/%2e%2e/app.mjs', '/ui-1%2Fapi/client.mjs', '/ui-1%5capi/client.mjs']) {
    assert.equal((await call(url, path)).status, 400);
  }
  for (const path of ['/', '/app.mjs', '/styles.css', '/papers.mjs', '/ui-1/api/client.mjs']) {
    const result = await call(url, path);
    assert.equal(result.status, 200);
    assert.equal(result.headers['content-security-policy'], "default-src 'self'");
    assert.equal(result.headers['cache-control'], 'no-store');
    assert.equal(result.headers['x-content-type-options'], 'nosniff');
  }
  assert.equal((await post('/api/v1/sync/now', same, 'x'.repeat(65_537))).status, 413);
  assert.ok(a.gateway.logs().every((row) => Object.keys(row).sort().join(',') === 'route,status'));
});

test('U2-01 upstream receives only reconstructed credentials and loopback target', async (t) => {
  let received;
  const local = await listenLoopback('127.0.0.1', 0, (req, res) => {
    received = req.headers;
    req.resume();
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
  });
  t.after(local.close);
  const control = { tokenFor: () => ({ cookieValue: 'sandbox-only-session', csrfToken: 'sandbox-only-csrf' }) };
  const remote = { address: () => ({ ...local.address, address: '192.0.2.1' }), control };
  await rejectedStartup(() => createDeviceGateway({ noteServer: remote }), /Note server requires/);
  const gateway = await createDeviceGateway({
    noteServer: { address: () => local.address, control }, appOrigin: 'synthetic-origin',
  });
  t.after(gateway.close);
  const result = await call(gateway.origin, '/api/v1/sync/now', { method: 'POST', headers: {
    Origin: gateway.origin, 'Sec-Fetch-Site': 'same-origin', Cookie: 'caller-cookie', 'X-CSRF-Token': 'caller-csrf',
    Authorization: 'caller-authorization',
  } });
  assert.equal(result.status, 200);
  assert.equal(received.cookie, '__Host-lms_session=sandbox-only-session');
  assert.equal(received['x-csrf-token'], 'sandbox-only-csrf');
  assert.equal(received.origin, 'synthetic-origin');
  assert.equal(received.authorization, undefined);
  assert.equal(received['sec-fetch-site'], 'same-origin');
  assert.deepEqual(gateway.logs(), [{ route: '/api/v1/sync/now', status: 200 }]);
  assert.doesNotMatch(JSON.stringify(gateway.logs()), /caller-|sandbox-only-/);
});

test('U2-01 WebDAV bind, strict destination, synthetic auth and Nutstore profile', async (t) => {
  for (const host of ['0.0.0.0', '::']) {
    await assert.rejects(createSandboxWebdav({ host, accounts: [] }), /requires 127/);
  }
  await assert.rejects(startSandbox({ transportBaseUrl: ['http:', '', '192.0.2.1:7245/dav/'].join('/') }), /loopback URL/);
  await rejectedStartup(() => startSandbox({ transportBaseUrl: 'http://127.0.0.1:1/dav/' }), /does not match/);
  const credential = { id: 'device-A', user: 'synthetic', secret: 'test-only-generated-example' };
  const dav = await createSandboxWebdav({ accounts: [credential] });
  t.after(dav.close);
  assert.equal(dav.address.address, '127.0.0.1');
  const origin = new URL(dav.baseUrl).origin;
  const auth = { Authorization: 'Basic ' + Buffer.from(credential.user + ':' + credential.secret).toString('base64') };
  const davCall = (method, path, headers, body) => call(origin, '/dav/' + path, { method, headers: { ...auth, ...headers }, body });
  assert.equal((await call(origin, '/dav/LMS')).status, 401);
  assert.equal((await davCall('MKCOL', 'LMS/a')).status, 409);
  assert.equal((await davCall('MKCOL', 'LMS')).status, 201);
  assert.equal((await davCall('MKCOL', 'LMS')).status, 405);
  const first = await davCall('PUT', 'LMS/test', {}, 'a');
  assert.equal(first.status, 201);
  assert.equal(first.headers.etag, undefined);
  assert.equal((await davCall('PUT', 'LMS/test', { 'If-None-Match': '*' }, 'b')).status, 204);
  const saved = await davCall('GET', 'LMS/test');
  assert.equal(saved.text, 'b');
  assert.ok(saved.headers.etag);
  assert.equal((await davCall('PUT', 'LMS/test', { 'If-Match': saved.headers.etag }, 'c')).status, 204);
  assert.equal((await davCall('PUT', 'LMS/test', { 'If-Match': saved.headers.etag }, 'd')).status, 412);
  const listing = await davCall('PROPFIND', 'LMS', { Depth: '1' });
  assert.equal(listing.status, 207);
  assert.match(listing.text, /\/dav\/LMS\/test/);
  assert.equal((await davCall('DELETE', 'LMS/test')).status, 405);
  assert.equal(dav.refusedDeletes(), 1);
  assert.equal((await davCall('GET', 'LMS/test')).text, 'c');
  assert.doesNotMatch(JSON.stringify(dav.connections()), new RegExp(credential.secret));
});
