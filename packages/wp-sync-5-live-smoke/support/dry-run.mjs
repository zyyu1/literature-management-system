import { createFakeNutstoreServer } from '../../wp-sync-4-http-transport/support/fake-nutstore-server.mjs';
import { runSmoke } from '../src/smoke.mjs';

export const HEAD = 'abcdef0' + '1'.repeat(33);
export const VAULT = 'smoke-20000101-deadbeef';
export const USER = 'dry-smoke+test@example.invalid';
export const PASSWORD = 'synthetic%smoke-599!';
export const DRY_ENV = Object.freeze({
  LMS_LIVE_APPROVAL_ID: 'LMS-SMOKE-01-20000101-abcdef0',
  LMS_WEBDAV_USER: USER,
  LMS_WEBDAV_PASSWORD: PASSWORD,
});

export async function dryWorld(options = {}) {
  const identity = 'a'.repeat(32);
  const server = await createFakeNutstoreServer({
    devices: { [identity]: PASSWORD },
    users: { [identity]: USER },
  });
  const vaults = new Set();
  let clock = 0;
  const sleeps = [];
  const run = (overrides = {}) => runSmoke({
    mode: 'dry-run', baseUrl: server.baseUrl, vaultId: VAULT, head: HEAD, clean: true, dryEnvironment: DRY_ENV,
    claimVault(id) {
      if (vaults.has(id)) return false;
      vaults.add(id);
      return true;
    },
    clock: () => clock,
    async sleep(ms) {
      sleeps.push(ms);
      clock += ms;
    },
    ...options, ...overrides,
  });
  return { server, run, sleeps, vaults, advance(ms) { clock += ms; } };
}
