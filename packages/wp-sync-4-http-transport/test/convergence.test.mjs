import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { canonicalJson } from '../../wp-sync-1-oplog-core/src/canonical.mjs';
import { LocalStore } from '../../wp-sync-2-sync-cycle/src/local-store.mjs';
import { SyncEngine } from '../../wp-sync-2-sync-cycle/src/sync-engine.mjs';
import { createFakeNutstoreServer } from '../support/fake-nutstore-server.mjs';
import { createHttpTransport } from '../src/http-transport.mjs';
import { createMemoryCredentialStore, credentialSourceFromStore } from '../src/credential-store.mjs';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const SEEDS = Array.from({ length: 50 }, (_, index) => 4001 + index);
const DEVICES = ['a', 'b', 'c'].map((letter) => letter.repeat(32));
const CRASH = new Error('S4_SIMULATED_CRASH');

function body(seed, label) {
  return { title: 'S4-' + seed, text: label, tags: ['loopback'] };
}

async function sync(devices, server, ticks) {
  for (const device of devices) {
    await device.engine.syncNow();
    server.mock.tick(ticks);
  }
}

async function scenario(seed) {
  const vaultId = 's4-' + seed;
  const vaultRoot = '/LMS/' + vaultId;
  const secrets = Object.fromEntries(DEVICES.map((id, index) => [id, 'synthetic-password-' + seed + '-' + index]));
  const credentialStore = createMemoryCredentialStore();
  const visibility = seed % 3;
  const server = await createFakeNutstoreServer({ devices: secrets, visibilityDelay: visibility });
  const devices = DEVICES.map((deviceId, index) => {
    credentialStore.set(deviceId, secrets[deviceId]);
    const credentials = credentialSourceFromStore(credentialStore, deviceId);
    const transport = createHttpTransport({ baseUrl: server.baseUrl, vaultRoot, credentials, deviceId, allowLoopbackHttp: true });
    const store = new LocalStore({ deviceId, vaultId });
    const hooks = {};
    let counter = 0;
    const randomBytes = (size) => createHash('sha256').update([seed, index, ++counter].join(':')).digest().subarray(0, size);
    const newEngine = () => new SyncEngine({
      deviceId, vaultId, store, transport, credentials, hooks, randomBytes, now: () => 1_700_000_000_000 + seed,
    });
    return { store, hooks, newEngine, engine: newEngine() };
  });
  const [a, b, c] = devices;
  const vary = devices[seed % devices.length];
  const fault = [['reset', 'RESET'], ['5xx', '5XX'], ['truncate', 'RESET']][seed % 3];
  try {
    server.enqueue({ kind: fault[0], method: 'MKCOL', path: '/LMS' });
    await assert.rejects(vary.engine.bootstrap(), { code: fault[1] });
    for (const actor of devices) {
      await actor.engine.bootstrap();
      server.mock.tick(visibility);
    }
    const noteId = 'shared-note';
    a.engine.createNote({ noteId, body: body(seed, 'original') });
    await sync(devices, server, visibility);
    assert.ok(devices.every((device) => device.engine.state().appliedOps === 1));

    a.engine.editNote(noteId, body(seed, 'edit A'));
    b.engine.editNote(noteId, body(seed, 'edit B'));
    const editOrder = seed % 2 ? [a, b, c] : [b, a, c];
    await sync(editOrder, server, visibility);
    assert.equal(c.engine.state().notes[0].conflict, true);
    assert.equal(c.engine.state().notes[0].headIds.length, 2);
    c.engine.resolveNote(noteId, { choice: 'merge', body: body(seed, 'resolved on C') });

    // Force loss of the in-memory engine after a durable upload boundary, then use its existing store.
    c.hooks['after-segment-put'] = () => { throw CRASH; };
    await assert.rejects(c.engine.push(), (error) => error === CRASH);
    delete c.hooks['after-segment-put'];
    c.engine.stop();
    c.engine = c.newEngine();
    await sync([c, a, b], server, visibility);
    await sync([b, a, c], server, visibility);

    const state = c.engine.state();
    assert.equal(state.appliedOps, 4);
    assert.deepEqual(state.pending, []);
    assert.equal(state.notes[0].conflict, false);
    assert.equal(state.notes[0].headIds.length, 1);
    const encoded = canonicalJson(state);
    for (const device of devices) {
      assert.equal(canonicalJson(device.engine.state()), encoded);
      assert.equal(device.store.unlistedSegments().length, 0);
    }
    assert.equal(server.mock.deleteAttempts, 0);
    assert.ok(server.requests().every((record) => record.method !== 'DELETE'));
    assert.ok(server.connections().length > 0);
    assert.ok(server.connections().every((record) => record.localAddress === '127.0.0.1' && record.remoteAddress === '127.0.0.1'));
    assert.equal(server.requests().filter((record) => record.fault === fault[0]).length, 1);
    return { requests: server.requests().length, ops: state.appliedOps };
  } finally {
    for (const device of devices) device.engine.stop();
    await server.close();
  }
}

test('S4-06 three devices converge over 50 seeds with HTTP faults and restart', { timeout: 120_000 }, async () => {
  const totals = { requests: 0, ops: 0 };
  for (const seed of SEEDS) {
    try {
      const row = await scenario(seed);
      totals.requests += row.requests;
      totals.ops += row.ops;
    } catch (error) {
      assert.fail('S4 seed ' + seed + ': ' + (error.stack ?? error));
    }
  }
  console.log('S4-06 seeds=' + SEEDS.join(',') + ' count=' + SEEDS.length +
    ' ops=' + totals.ops + ' requests=' + totals.requests + ' zeroDelete=true');
});
