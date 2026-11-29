// S2-08 auth and security: 401 -> AUTH_REQUIRED with no further requests, credential containment,
// vault path scope, zero DELETE and no network imports.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  makeWorld, DEVICE_A, DEVICE_B, rejection, findCredentials, writeScopeViolations,
} from '../support/helpers.mjs';
import { AuthRequiredError, createCredentialSource, createTransport } from '../src/transport.mjs';
import { SyncEngine } from '../src/sync-engine.mjs';
import { LocalStore } from '../src/local-store.mjs';
import { createMockNutstore } from '../src/mock-nutstore.mjs';

const PKG = fileURLToPath(new URL('../', import.meta.url));

function headPath(world, deviceId) {
  return `/LMS/${world.vaultId}/devices/${deviceId}/HEAD.json`;
}

test('S2-08 a 401 stops every cycle until a new credential provider is set', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const device = world.device(0);
  await device.engine.bootstrap();
  await device.engine.syncNow();
  device.engine.createNote({ noteId: 'note-auth', body: { title: 'auth' } });
  device.engine.startTimer(1000);

  world.mock.revokeDevice(DEVICE_A);
  const error = await rejection(device.engine.syncNow());
  assert.ok(error instanceof AuthRequiredError);
  assert.equal(device.engine.status().state, 'AUTH_REQUIRED');
  assert.equal(device.engine.status().authRequired, true);
  assert.equal(device.engine.status().lastError.code, 'AUTH_REQUIRED');
  assert.equal(device.engine.store.ownOps().length, 1, 'the op is still queued locally');
  assert.equal(device.scheduler.pendingCount(), 0, 'the timer and every retry were cancelled');

  const requests = world.mock.requestCount();
  await device.scheduler.advance(60_000);
  await device.engine.settle();
  assert.equal(world.mock.requestCount(), requests, 'no request after the 401');
  await assert.rejects(device.engine.syncNow(), (rejected) => rejected instanceof AuthRequiredError);
  assert.equal(world.mock.requestCount(), requests, 'manual sync does not retry either');

  // A new provider resumes syncing; the old credential was never stored anywhere.
  device.secret = `synthetic-rotated-${DEVICE_A.slice(0, 4)}`;
  world.secrets[DEVICE_A] = device.secret;
  world.mock.registerDevice(DEVICE_A, device.secret);
  device.engine.setCredentialProvider(() => device.secret);
  assert.equal(device.engine.status().state, 'IDLE');
  await device.engine.syncNow();
  assert.equal(device.engine.status().state, 'IDLE');
  const head = JSON.parse(world.mock.rawBytes(headPath(world, DEVICE_A)).toString());
  assert.equal(head.lastSeq, 1);
  assert.equal(device.engine.store.unlistedSegments().length, 0);
});

test('S2-08 the credential never appears in the store, logs, errors, request records or remote files', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-secret', body: { title: 'secret' } });
  await a.engine.syncNow();
  await b.engine.syncNow();

  world.mock.revokeDevice(DEVICE_A);
  const error = await rejection(a.engine.syncNow());
  assert.ok(error instanceof AuthRequiredError);

  const artifacts = {
    storeA: a.store.toJSON(),
    storeB: b.store.toJSON(),
    logsA: a.engine.logs(),
    logsB: b.engine.logs(),
    transportLogs: a.logs,
    statusA: a.engine.status(),
    errorMessage: String(error.message),
    errorStack: String(error.stack),
    requests: world.mock.requests(),
    mockDump: world.mock.dump(),
  };
  assert.deepEqual(findCredentials(artifacts, world), []);

  const remoteFiles = world.mock.rawPaths().filter((item) => item.endsWith('.json'));
  const remoteText = remoteFiles.map((item) => world.mock.rawBytes(item)?.toString() ?? '').join('\n');
  assert.deepEqual(findCredentials(remoteText, world), []);
  assert.equal(remoteText.includes('synthetic-credential'), false);

  // The transport logger only records method/status, never a credential.
  const transportLogs = [];
  const mock = createMockNutstore();
  const credentials = createCredentialSource(() => 'synthetic-logged-credential');
  const transport = createTransport({ webdav: mock, credentials, deviceId: DEVICE_A, logger: (record) => transportLogs.push(record) });
  transport.mkcol('/LMS');
  assert.equal(JSON.stringify(transportLogs).includes('synthetic-logged-credential'), false);
  assert.equal(transportLogs.length >= 1, true);
});

test('S2-08 every request path stays inside /LMS/<vaultId>/ and every write stays in its own subtree', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const root = `/LMS/${world.vaultId}`;
  for (const [index, device] of world.devices.entries()) {
    device.engine.createNote({ noteId: `note-scope-${index}`, body: { title: `scope-${index}` } });
  }
  await world.syncAll();
  for (const record of world.mock.requests()) {
    assert.ok(
      record.path === '/LMS' || record.path === root || record.path.startsWith(`${root}/`),
      `out-of-scope request: ${record.method} ${record.path}`,
    );
  }
  assert.deepEqual(writeScopeViolations(world), []);
  const writes = world.mock.requests().filter((record) => record.method === 'PUT' || record.method === 'MKCOL');
  for (const record of writes) {
    if (record.path === `${root}/vault.json`) continue;
    if (record.path === '/LMS' || record.path === root || record.path === `${root}/devices`) continue;
    const ownRoot = `${root}/devices/${record.caller}`;
    assert.ok(record.path === ownRoot || record.path.startsWith(`${ownRoot}/`),
      `${record.caller} wrote outside its subtree: ${record.method} ${record.path}`);
  }
});

test('S2-08 the transport interface has no delete method and the engine rejects one', () => {
  const mock = createMockNutstore();
  const credentials = createCredentialSource(() => 'synthetic-secret');
  const transport = createTransport({ webdav: mock, credentials, deviceId: DEVICE_A });
  assert.equal(Object.hasOwn(transport, 'delete'), false);
  assert.equal(typeof transport.delete, 'undefined');
  assert.deepEqual(Object.keys(transport).sort(), ['get', 'mkcol', 'propfind', 'put']);

  const store = new LocalStore({ deviceId: DEVICE_A, vaultId: 'vault-no-delete' });
  const withDelete = { ...transport, delete: () => ({ status: 405 }) };
  assert.throws(
    () => new SyncEngine({
      deviceId: DEVICE_A, vaultId: 'vault-no-delete', store, transport: withDelete, credentials,
    }),
    (error) => error.code === 'TRANSPORT_DELETE_FORBIDDEN',
  );

  const engineSource = fs.readFileSync(path.join(PKG, 'src', 'sync-engine.mjs'), 'utf8');
  const transportSource = fs.readFileSync(path.join(PKG, 'src', 'transport.mjs'), 'utf8');
  assert.equal(/\.delete\s*\(/.test(engineSource), false, 'no engine code path calls delete');
  assert.equal(/\.delete\s*\(/.test(transportSource), false, 'the transport never calls delete');
});

test('S2-08 a full window of engine activity records zero DELETE requests', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const device = world.device(0);
  device.engine.createNote({ noteId: 'note-no-delete', body: { title: 'no delete' } });
  await device.engine.syncNow();
  await device.engine.syncNow();
  assert.equal(world.mock.requests().filter((record) => record.method === 'DELETE').length, 0);
  assert.equal(world.mock.deleteAttempts, 0);
  assert.equal(device.transport.delete, undefined);
});

test('S2-08 package sources never import net, http, https or dns', () => {
  const forbiddenModules = ['net', 'http', 'https', 'dns'];
  const directories = ['src', 'scripts', 'support'];
  const files = [];
  for (const directory of directories) {
    for (const name of fs.readdirSync(path.join(PKG, directory)).sort()) {
      if (name.endsWith('.mjs')) files.push(path.join(PKG, directory, name));
    }
  }
  assert.ok(files.length >= 7, 'the scan covers every non-test package module');
  const specifierPattern = /\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
  const forbidden = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const relative = path.relative(PKG, file).replaceAll('\\', '/');
    for (const match of source.matchAll(specifierPattern)) {
      const specifier = match[1];
      assert.ok(
        specifier.startsWith('node:') || specifier.startsWith('./') || specifier.startsWith('../'),
        `${relative} imports non-builtin module ${specifier}`,
      );
      const bare = specifier.startsWith('node:') ? specifier.slice('node:'.length) : specifier;
      if (forbiddenModules.includes(bare)) forbidden.push(`${relative}: ${specifier}`);
    }
    assert.equal(/\bfetch\s*\(/.test(source), false, `${relative} uses fetch()`);
    assert.equal(/\bnew\s+WebSocket\b/.test(source), false, `${relative} uses WebSocket`);
    assert.equal(/\bXMLHttpRequest\b/.test(source), false, `${relative} uses XMLHttpRequest`);
  }
  assert.deepEqual(forbidden, []);
  const metadata = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'));
  assert.equal(metadata.type, 'module');
  assert.deepEqual(metadata.dependencies ?? {}, {});
  assert.deepEqual(metadata.devDependencies ?? {}, {});
});

test('S2-08 credentials are supplied synthetically per device and never baked into files', () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  assert.notEqual(world.secrets[DEVICE_A], world.secrets[DEVICE_B], 'one synthetic credential per device');
  for (const secret of Object.values(world.secrets)) {
    assert.ok(secret.startsWith('synthetic-credential-'));
    assert.equal(fs.readdirSync(PKG).some((name) => name.includes(secret)), false);
  }
  assert.equal(typeof world.devices[0].credentials.get(), 'string');
  assert.equal(typeof world.devices[0].credentials.set, 'function');
});
