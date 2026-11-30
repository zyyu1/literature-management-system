import { createCredentialSource } from '../../wp-sync-2-sync-cycle/src/transport.mjs';
import { validateCredential } from './keychain.mjs';
import { credentialTarget, KeychainError } from './targets.mjs';

const active = new WeakMap();
const sessions = new WeakMap();

function targetFor({ vaultId, deviceId, scope = 'production' }) {
  return credentialTarget(vaultId, deviceId, scope);
}

async function serialize(keychain, target, action) {
  let locks = active.get(keychain);
  if (!locks) {
    locks = new Map();
    active.set(keychain, locks);
  }
  const key = target.toLowerCase();
  const previous = locks.get(key);
  let finish;
  const current = new Promise((resolve) => { finish = resolve; });
  locks.set(key, current);
  if (previous) await previous;
  try {
    return await action();
  } finally {
    finish();
    if (locks.get(key) === current) locks.delete(key);
  }
}

export async function enrollDevice(options) {
  const { keychain, replace = false } = options;
  const target = targetFor(options);
  const credential = validateCredential(options);
  return serialize(keychain, target, async () => {
    if (replace !== true && await keychain.get(target) !== null) throw new KeychainError('KEYCHAIN_ALREADY_ENROLLED');
    await keychain.set(target, credential);
  });
}

export async function openDeviceCredential(options) {
  const { keychain } = options;
  const target = targetFor(options);
  const value = await keychain.get(target);
  if (value === null) throw new KeychainError('KEYCHAIN_NOT_FOUND');
  const { user, secret } = validateCredential(value);
  let currentUser = user;
  const source = createCredentialSource(() => secret);
  const credentials = Object.freeze({
    get user() { return currentUser; },
    get: source.get,
    set: source.set,
    has: source.has,
    available: source.available,
  });
  sessions.set(credentials, { target, keychain, setUser(next) { currentUser = next; } });
  return credentials;
}

export async function rotateDevice(options) {
  const { keychain, engine, credentials } = options;
  const target = targetFor(options);
  const { user, secret } = validateCredential(options);
  const session = sessions.get(credentials);
  if (!session || session.keychain !== keychain || session.target !== target ||
      typeof engine?.setCredentialProvider !== 'function' ||
      (engine.deviceId !== undefined && engine.deviceId !== options.deviceId) ||
      (engine.vaultId !== undefined && engine.vaultId !== options.vaultId)) {
    throw new KeychainError('KEYCHAIN_SESSION');
  }
  return serialize(keychain, target, async () => {
    const previous = await keychain.get(target);
    if (previous === null) throw new KeychainError('KEYCHAIN_NOT_FOUND');
    await keychain.set(target, { user, secret });
    try {
      engine.setCredentialProvider(() => secret);
    } catch {
      await keychain.set(target, previous);
      throw new KeychainError('KEYCHAIN_SESSION');
    }
    session.setUser(user);
  });
}

export async function forgetDevice(options) {
  const { keychain } = options;
  const target = targetFor(options);
  return serialize(keychain, target, () => keychain.delete(target));
}
