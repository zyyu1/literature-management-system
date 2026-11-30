import { KeychainError, validatePrefix, validateTarget } from './targets.mjs';

export function validateCredential(value) {
  if (value === null || typeof value !== 'object') throw new KeychainError('KEYCHAIN_CREDENTIAL');
  const { user, secret } = value;
  if (typeof user !== 'string' || !user.trim() || user.length > 256 || !user.isWellFormed() ||
      /[:\x00-\x1f\x7f]/.test(user) || typeof secret !== 'string' || !secret.trim() ||
      !secret.isWellFormed() || /[\x00-\x1f\x7f]/.test(secret) || Buffer.byteLength(secret) > 2048) {
    throw new KeychainError('KEYCHAIN_CREDENTIAL');
  }
  return { user, secret };
}

export function scopeKeychain(scope, backend) {
  validatePrefix(scope === 'test' ? 'LMS-TEST/' : 'LMS/', scope);
  return Object.freeze({
    async get(target) {
      return backend.get(validateTarget(target, scope));
    },
    async set(target, credential) {
      await backend.set(validateTarget(target, scope), validateCredential(credential));
    },
    async delete(target) {
      return backend.delete(validateTarget(target, scope));
    },
    async list(prefix) {
      const expected = validatePrefix(prefix, scope).toLowerCase();
      const names = await backend.list(prefix);
      const seen = new Set();
      for (const name of names) {
        try {
          validateTarget(name, scope);
        } catch {
          throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
        }
        const key = name.toLowerCase();
        if (!key.startsWith(expected) || seen.has(key)) throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
        seen.add(key);
      }
      return names.slice().sort();
    },
  });
}

export function createMemoryKeychain({ scope = 'production' } = {}) {
  const entries = new Map();
  return scopeKeychain(scope, {
    get(target) {
      const entry = entries.get(target.toLowerCase());
      return entry ? { ...entry.credential } : null;
    },
    set(target, credential) {
      entries.set(target.toLowerCase(), { target, credential });
    },
    delete(target) {
      return entries.delete(target.toLowerCase());
    },
    list(prefix) {
      const filter = prefix.toLowerCase();
      return [...entries].filter(([key]) => key.startsWith(filter)).map(([, item]) => item.target);
    },
  });
}
