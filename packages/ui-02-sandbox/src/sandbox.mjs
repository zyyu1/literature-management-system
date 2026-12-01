import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parseFrozenFixtures } from '../../wp-04-research-notes-r1/src/fixtures.mjs';
import { LocalStore } from '../../wp-sync-2-sync-cycle/src/local-store.mjs';
import { SyncEngine } from '../../wp-sync-2-sync-cycle/src/sync-engine.mjs';
import { TransportError } from '../../wp-sync-2-sync-cycle/src/transport.mjs';
import { NoteService } from '../../wp-sync-3-notes-bridge/src/note-service.mjs';
import { createHttpTransport } from '../../wp-sync-4-http-transport/src/http-transport.mjs';
import { createMemoryKeychain } from '../../wp-sync-6-keychain/src/keychain.mjs';
import { enrollDevice, openDeviceCredential, rotateDevice } from '../../wp-sync-6-keychain/src/device-credentials.mjs';
import { createSyncedNoteServer } from '../../wp-sync-7-notes-http/src/server.mjs';
import { createDevActions } from './dev-actions.mjs';
import { createDeviceGateway } from './gateway.mjs';
import { createSandboxWebdav } from './sandbox-webdav.mjs';

const fixture = (path) => readFile(new URL('../../../docs/handoffs/' + path, import.meta.url));
const names = ['Device A', 'Device B', 'Device C'];
const colors = ['blue', 'green', 'purple'];
const DAV = /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/dav\/$/;

export async function startSandbox({ devices: count = 2, syncIntervalMs = 5000, transportBaseUrl } = {}) {
  if (![2, 3].includes(count)) throw new RangeError('Choose two or three devices');
  if (!Number.isSafeInteger(syncIntervalMs) || syncIntervalMs < 1) throw new RangeError('Invalid sync interval');
  if (transportBaseUrl !== undefined && !DAV.test(transportBaseUrl)) {
    throw new Error('Transport requires the sandbox WebDAV loopback URL');
  }
  const [wp01Raw, wp02Raw] = await Promise.all([
    fixture('WP-01/fixtures/wp01.v1.json'), fixture('WP-02/fixtures/wp02.v1.json'),
  ]);
  const { wp01 } = parseFrozenFixtures({ wp01Raw, wp02Raw });
  const accounts = names.slice(0, count).map((name, index) => ({
    name, color: colors[index], id: randomBytes(16).toString('hex'),
    user: 'sandbox-device-' + (index + 1), secret: randomBytes(32).toString('hex'),
  }));
  const labels = Object.fromEntries(accounts.map(({ id, name }) => [id, name]));
  const vaultId = 'ui2-sandbox';
  const keychain = createMemoryKeychain();
  const devices = [];
  let webdav;
  let closing;
  let starting = true;
  let interrupted = false;

  function close() {
    closing ??= (async () => {
      process.off('SIGINT', onInterrupt);
      for (const { engine } of devices) engine.stop();
      try {
        await Promise.all(devices.flatMap(({ gateway, server, engine }) =>
          [gateway?.close(), server?.close(), engine.settle()]));
      } finally {
        await webdav?.close();
      }
    })();
    return closing;
  }

  function onInterrupt() {
    interrupted = true;
    if (!starting) void close().catch(() => { process.exitCode = 1; });
  }

  process.once('SIGINT', onInterrupt);
  try {
    webdav = await createSandboxWebdav({ accounts });
    const baseUrl = transportBaseUrl ?? webdav.baseUrl;
    if (baseUrl !== webdav.baseUrl) throw new Error('Transport URL does not match the sandbox WebDAV listener');
    for (const { id, user, secret, name, color } of accounts) {
      if (interrupted) throw new Error('Sandbox interrupted');
      const record = { keychain, vaultId, deviceId: id };
      await enrollDevice({ ...record, user, secret });
      const credentials = await openDeviceCredential(record);
      const httpTransport = createHttpTransport({
        baseUrl, vaultRoot: '/LMS/' + vaultId, credentials, deviceId: id, allowLoopbackHttp: true,
      });
      let isOffline = false;
      const transport = Object.fromEntries(Object.entries(httpTransport).map(([method, call]) =>
        [method, async (...args) => {
          if (isOffline) throw new TransportError('SANDBOX_OFFLINE', 'Device is offline');
          return call(...args);
        }]));
      const store = new LocalStore({ deviceId: id, vaultId });
      const engine = new SyncEngine({ deviceId: id, vaultId, displayName: name, store, transport, credentials,
        timerMs: syncIntervalMs, debounceMs: syncIntervalMs });
      const noteService = new NoteService({ engine });
      const device = { id, name, color, engine, noteService, transportBaseUrl: baseUrl };
      devices.push(device);
      function setOffline(value) {
        isOffline = value;
        if (value) engine.stopTimer();
        else engine.startTimer();
      }
      async function setRevoked(value) {
        webdav.setRevoked(id, value);
        if (!value) {
          await rotateDevice({ ...record, engine, credentials, user, secret });
          if (!isOffline) engine.startTimer();
        }
        if (!isOffline) await engine.syncNow().catch(() => {});
      }
      const server = createSyncedNoteServer({
        wp01Raw, wp02Raw, noteService, engine, deviceLabels: labels, offline: () => isOffline,
      });
      Object.assign(device, { server, setOffline, setRevoked });
      await server.listen();
      device.gateway = await createDeviceGateway({
        noteServer: server, appOrigin: wp01.environment.frontendOrigin, device,
        devActions: createDevActions({ engine, noteService, ownerId: 'owner_synth_001', runId: server.control.runId(),
          setOffline, setRevoked }),
      });
      engine.startTimer();
    }
    starting = false;
    if (interrupted) throw new Error('Sandbox interrupted');
    return {
      devices, webdav, close,
      offline: (index, value) => devices[index].setOffline(value),
      revoke: (index) => devices[index].setRevoked(true),
      restore: (index) => devices[index].setRevoked(false),
    };
  } catch (error) {
    await close();
    throw error;
  }
}
