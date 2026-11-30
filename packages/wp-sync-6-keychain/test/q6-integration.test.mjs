import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import { LocalStore } from '../../wp-sync-2-sync-cycle/src/local-store.mjs';
import { SyncEngine } from '../../wp-sync-2-sync-cycle/src/sync-engine.mjs';
import { createHttpTransport } from '../../wp-sync-4-http-transport/src/http-transport.mjs';
import { createFakeNutstoreServer } from '../../wp-sync-4-http-transport/support/fake-nutstore-server.mjs';
import { createMemoryKeychain } from '../src/keychain.mjs';
import { enrollDevice, forgetDevice, openDeviceCredential, rotateDevice } from '../src/device-credentials.mjs';

assertPlatformEgressPrecondition();

test('S6-03 two loopback engines isolate revocation and converge after rotation', { timeout: 8000 }, async (t) => {
  const ids = ['a'.repeat(32), 'b'.repeat(32)];
  const user = 'synthetic-q6@example.invalid';
  const secrets = ['synthetic-device-a-旧-271', 'synthetic-device-b-旧-272'];
  const vaultId = 'vault-q6';
  const keychain = createMemoryKeychain();
  const server = await createFakeNutstoreServer({
    users: Object.fromEntries(ids.map((id) => [id, user])),
    devices: Object.fromEntries(ids.map((id, index) => [id, secrets[index]])),
  });
  t.after(() => server.close());
  const actors = [];
  for (const [index, deviceId] of ids.entries()) {
    const config = { keychain, vaultId, deviceId, user, secret: secrets[index] };
    await enrollDevice(config);
    const credentials = await openDeviceCredential(config);
    const transport = createHttpTransport({
      baseUrl: server.baseUrl, vaultRoot: '/LMS/' + vaultId, credentials, deviceId, allowLoopbackHttp: true,
    });
    const engine = new SyncEngine({ deviceId, vaultId, store: new LocalStore({ deviceId, vaultId }), transport, credentials });
    t.after(() => engine.stop());
    actors.push({ config, credentials, engine });
    await engine.bootstrap();
  }
  const [a, b] = actors;
  a.engine.createNote({ noteId: 'q6-a', body: { title: 'A', text: 'synthetic', tags: [] } });
  await a.engine.syncNow();
  await b.engine.syncNow();
  assert.equal(b.engine.state().appliedOps, 1);

  server.mock.revokeDevice(ids[0]);
  await assert.rejects(a.engine.syncNow(), { code: 'AUTH_REQUIRED' });
  assert.equal(a.engine.status().state, 'AUTH_REQUIRED');
  const before = server.requests().length;
  await assert.rejects(a.engine.syncNow(), { code: 'AUTH_REQUIRED' });
  assert.equal(server.requests().length, before);

  b.engine.createNote({ noteId: 'q6-b', body: { title: 'B', text: 'synthetic', tags: [] } });
  await b.engine.syncNow();
  assert.notEqual(b.engine.status().state, 'AUTH_REQUIRED');
  const replacement = 'synthetic-new-device-a-273';
  server.setDevice(ids[0], replacement, user);
  await rotateDevice({ ...a.config, engine: a.engine, credentials: a.credentials, secret: replacement });
  await a.engine.syncNow();
  await b.engine.syncNow();
  assert.deepEqual(a.engine.state(), b.engine.state());
  assert.equal(a.engine.state().appliedOps, 2);
  assert.equal(b.credentials.get(), secrets[1]);
  assert.ok(server.connections().every(({ remoteAddress }) => remoteAddress === '127.0.0.1'));
  assert.equal(server.mock.deleteAttempts, 0);
  assert.equal(await forgetDevice(a.config), true);
  assert.equal(await forgetDevice(b.config), true);
  assert.deepEqual(await keychain.list('LMS/'), []);
});
