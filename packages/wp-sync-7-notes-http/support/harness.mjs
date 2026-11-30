import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { LocalStore } from '../../wp-sync-2-sync-cycle/src/local-store.mjs';
import { SyncEngine } from '../../wp-sync-2-sync-cycle/src/sync-engine.mjs';
import { NoteService, NOTE_KEYS } from '../../wp-sync-3-notes-bridge/src/note-service.mjs';
import { createHttpTransport } from '../../wp-sync-4-http-transport/src/http-transport.mjs';
import { createFakeNutstoreServer } from '../../wp-sync-4-http-transport/support/fake-nutstore-server.mjs';
import { createMemoryKeychain } from '../../wp-sync-6-keychain/src/keychain.mjs';
import { enrollDevice, openDeviceCredential } from '../../wp-sync-6-keychain/src/device-credentials.mjs';
import { loadRawFixtures, createRawClient, send, APP_ORIGIN, newOperationId } from '../../wp-04-research-notes-r1/support/harness.mjs';
import { createSyncedNoteServer } from '../src/server.mjs';

export const TUPLE = Object.freeze(['owner_synth_001', 'user', 'fakeLib01', 'XFAKE002']);
export const PATH = '/api/v1/papers/user/fakeLib01/XFAKE002/research-note';
export const NOW = '/api/v1/sync/now';
export const STATUS = '/api/v1/sync/status';
export const makeFields = (text) => Object.fromEntries(NOTE_KEYS.map((key) => [key, text + ':' + key]));
const fixtures = loadRawFixtures();

export async function makeWorld({ count = 2, seed = 1, serverOptions = {}, hooks = [] } = {}) {
  const vaultId = 's7-' + seed;
  const ids = Array.from({ length: count }, (_, index) => (index + 1).toString(16).padStart(32, '0'));
  const users = Object.fromEntries(ids.map((id) => [id, 'synthetic-s7@example.invalid']));
  const secrets = Object.fromEntries(ids.map((id, index) => [id, 'fake-s7-password-' + seed + '-' + index]));
  const labels = Object.fromEntries(ids.map((id, index) => [id, 'Device ' + (index + 1)]));
  const service = await createFakeNutstoreServer({ devices: secrets, users });
  const keychain = createMemoryKeychain();
  const devices = [];
  async function close() {
    await Promise.all(devices.map(async ({ server, engine }) => {
      engine.stop();
      await server?.close();
    }));
    await service.close();
  }
  try {
    for (const [index, deviceId] of ids.entries()) {
      const record = { keychain, vaultId, deviceId, user: users[deviceId], secret: secrets[deviceId] };
      await enrollDevice(record);
      const credentials = await openDeviceCredential(record);
      const transport = createHttpTransport({
        baseUrl: service.baseUrl, vaultRoot: '/LMS/' + vaultId, credentials, deviceId, allowLoopbackHttp: true,
      });
      const store = new LocalStore({ deviceId, vaultId });
      let sequence = 0;
      const engine = new SyncEngine({
        deviceId, vaultId, displayName: labels[deviceId], store, transport, credentials, hooks: hooks[index],
        scheduler: { now: () => 1_700_000_000_000 + seed, setTimeout: () => 1, clearTimeout() {} },
        now: () => 1_700_000_000_000 + seed,
        randomBytes: (length) => createHash('sha256').update([seed, index, ++sequence].join(':')).digest().subarray(0, length),
      });
      const noteService = new NoteService({ engine });
      const device = { engine, noteService, id: deviceId, secret: secrets[deviceId] };
      devices.push(device);
      const server = createSyncedNoteServer({ wp01Raw: fixtures.wp01Raw, wp02Raw: fixtures.wp02Raw,
        noteService, engine, deviceLabels: labels, ...serverOptions });
      device.server = server;
      device.address = await server.listen();
      const request = createRawClient({ baseUrl: device.address.baseUrl });
      const owner = server.control.tokenFor('synthetic_session_owner_a');
      const workspace = server.control.tokenFor('synthetic_session_workspace');
      const foreign = server.control.issueFreshSession('user_demo_b');
      const runId = server.control.runId();
      Object.assign(device, {
        request, owner, workspace, foreign, runId,
        call(method, path, options = {}, credential = owner) { return send(request, method, path, credential, options); },
        get(path = PATH) { return device.call('GET', path); },
        create(fields, id = newOperationId(), path = PATH) {
          return device.call('PUT', path, { ifNoneMatch: '*', body: { operationId: id, modelRunId: runId, scope: 'GLOBAL_PAPER', fields } });
        },
        put(revision, fields, path = PATH) {
          return device.call('PUT', path, { ifMatch: '"rev_' + revision + '"',
            body: { operationId: newOperationId(), modelRunId: runId, scope: 'GLOBAL_PAPER', fields } });
        },
        resolve(basedOn, choice, path = PATH) {
          return device.call('POST', path + '/resolve', { body: { operationId: newOperationId(), modelRunId: runId, basedOn, ...choice } });
        },
      });
    }
  } catch (error) {
    await close();
    throw error;
  }
  return { devices, service, fixtures, close };
}

export async function converge(devices, passes = 2) {
  for (let pass = 0; pass < passes; pass += 1) {
    for (const device of devices) await device.engine.syncNow();
  }
}

export function code(response, status, expected, message) {
  assert.equal(response.status, status, message ?? JSON.stringify(response.body));
  assert.equal(response.body?.error?.code, expected, message);
}

export function equalView(devices, views) {
  let shared;
  for (const [index, { body }] of views.entries()) {
    const { runId, versions, ...base } = body;
    if (versions) {
      const expected = devices[index].noteService.read(TUPLE).versions.map((version) => version.deviceId === devices[index].id);
      assert.deepEqual(versions.map(({ thisDevice }) => thisDevice), expected, 'S7_THIS_DEVICE');
      base.versions = versions.map(({ thisDevice, ...version }) => version);
      assert.deepEqual(body.summary.versions.map(({ thisDevice }) => thisDevice), expected, 'S7_THIS_DEVICE');
      base.summary = { ...base.summary, versions: base.summary.versions.map(({ thisDevice, ...version }) => version) };
    }
    if (shared) assert.deepEqual(base, shared, 'S7_SHARED_ORDER');
    shared = base;
  }
  return views[0].body;
}

export async function createConflict(world, baseFields = makeFields('initial')) {
  const [a, b] = world.devices;
  const created = await a.create(baseFields);
  assert.equal(created.status, 201);
  await converge(world.devices);
  const responses = await Promise.all([a.put(created.body.revision, makeFields('left')), b.put(created.body.revision, makeFields('right'))]);
  responses.forEach((value) => assert.equal(value.status, 200));
  await converge(world.devices);
  const views = await Promise.all(world.devices.map((device) => device.get()));
  return equalView(world.devices, views);
}

export { APP_ORIGIN, createRawClient, newOperationId, NOTE_KEYS, loadRawFixtures };
