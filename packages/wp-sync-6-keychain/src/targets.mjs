const PREFIXES = Object.freeze({ production: 'LMS', test: 'LMS-TEST' });
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const DEVICE = /^[0-9a-f]{32}$/;

export class KeychainError extends Error {
  constructor(code) {
    super(code);
    this.name = 'KeychainError';
    this.code = code;
  }
}

function root(scope) {
  if (!Object.hasOwn(PREFIXES, scope)) throw new KeychainError('KEYCHAIN_SCOPE');
  return PREFIXES[scope];
}

export function credentialTarget(vaultId, deviceId, scope = 'production') {
  if (typeof vaultId !== 'string' || !SEGMENT.test(vaultId) ||
      typeof deviceId !== 'string' || !DEVICE.test(deviceId)) throw new KeychainError('KEYCHAIN_TARGET');
  return root(scope) + '/' + vaultId + '/' + deviceId;
}

export function validateTarget(target, scope) {
  if (typeof target !== 'string') throw new KeychainError('KEYCHAIN_TARGET');
  const parts = target.split('/');
  if (parts.length !== 3 || credentialTarget(parts[1], parts[2], scope) !== target) {
    throw new KeychainError('KEYCHAIN_TARGET');
  }
  return target;
}

export function validatePrefix(prefix, scope) {
  const name = root(scope);
  if (prefix === name + '/') return prefix;
  if (typeof prefix === 'string') {
    const parts = prefix.split('/');
    if (parts.length === 3 && parts[0] === name && SEGMENT.test(parts[1]) && parts[2] === '') return prefix;
  }
  throw new KeychainError('KEYCHAIN_PREFIX');
}
