import { createCredentialSource } from '../../wp-sync-2-sync-cycle/src/transport.mjs';

export function createMemoryCredentialStore() {
  const entries = new Map();
  return Object.freeze({
    get(deviceId) {
      return entries.get(deviceId) ?? null;
    },
    set(deviceId, secret) {
      if (typeof deviceId !== 'string' || !deviceId || typeof secret !== 'string' || !secret) {
        throw new TypeError('A device ID and a non-empty secret are required');
      }
      entries.set(deviceId, secret);
    },
    clear(deviceId) {
      entries.delete(deviceId);
    },
  });
}

export function credentialSourceFromStore(store, deviceId) {
  return createCredentialSource(() => store.get(deviceId));
}
