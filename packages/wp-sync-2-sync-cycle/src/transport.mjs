// WP-SYNC-2 transport interface (sync design §4, LIM-P0S-4).
//
// The engine talks to Nutstore through exactly four operations:
//
//   propfind(path, depth)                  -> {status, entries?}
//   get(path)                              -> {status, etag?, bytes?}
//   put(path, bytes, {ifMatch?, ifNoneMatch?}) -> {status}
//   mkcol(path)                            -> {status}
//
// There is deliberately NO `delete` method: remote deletion stays disabled until LIM-P0S-4 is
// closed by a GC probe, so no code path in this package can remove a remote object.
//
// The transport owns credential injection. The credential comes from an injected provider and is
// only ever handed to the WebDAV adapter as a request context. It is never placed in a return value,
// an error, a log record or a request audit record, and it is never persisted by this package.
//
// This module is synthetic and local: the adapter passed in is the in-memory mock (or a test double
// for failure injection). Nothing here opens a socket or reads a file.
import { createHash } from 'node:crypto';

export class TransportError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'TransportError';
    this.code = code;
    this.details = details;
  }
}

export class AuthRequiredError extends Error {
  constructor(message = 'the credential was rejected with 401; sync stops until a new credential provider is set') {
    super(`AUTH_REQUIRED: ${message}`);
    this.name = 'AuthRequiredError';
    this.code = 'AUTH_REQUIRED';
  }
}

const TRANSPORT_METHODS = Object.freeze(['propfind', 'get', 'put', 'mkcol']);

/** SHA-256 hex, used only to compare synthetic credentials without keeping their plaintext. */
function sha256Hex(text) {
  return createHash('sha256').update(String(text), 'utf8').digest('hex');
}

/**
 * A tiny mutable credential source shared by the transport and the engine. The engine's
 * setCredentialProvider() swaps the provider; the transport reads the current one for every request.
 * The source never exposes the credential itself, only `get()` for the transport.
 */
export function createCredentialSource(provider = null) {
  if (provider !== null && typeof provider !== 'function') {
    throw new TransportError('TRANSPORT_CREDENTIAL_PROVIDER_INVALID', 'the credential provider must be a function or null');
  }
  let current = provider;
  return Object.freeze({
    get() {
      return current === null ? null : current();
    },
    set(nextProvider) {
      if (typeof nextProvider !== 'function') {
        throw new TransportError('TRANSPORT_CREDENTIAL_PROVIDER_INVALID', 'the credential provider must be a function');
      }
      current = nextProvider;
    },
    has() {
      return current !== null;
    },
    /** True when the source yields a non-empty string; the value itself is not returned. */
    available() {
      const value = current === null ? null : current();
      return typeof value === 'string' && value.length > 0;
    },
  });
}

function describeError(error) {
  if (error === null || typeof error !== 'object') return { code: 'TRANSPORT_FAILURE', message: String(error) };
  return {
    code: typeof error.code === 'string' ? error.code : 'TRANSPORT_FAILURE',
    message: typeof error.message === 'string' ? error.message : String(error),
  };
}

/** Replace a literal secret anywhere in a string. Defensive: the adapters never add one. */
function redact(value, secret) {
  if (typeof secret !== 'string' || secret.length === 0) return value;
  return value.split(secret).join('[redacted]');
}

/**
 * Build the frozen transport used by the engine.
 *
 * @param {object} options
 * @param {object} options.webdav in-memory WebDAV adapter (MockNutstore in this package)
 * @param {ReturnType<typeof createCredentialSource>} options.credentials credential source
 * @param {string} [options.deviceId] caller identity used by the mock for the eventual-visibility rule
 * @param {(record: object) => void} [options.logger] optional audit logger; records never carry the credential
 */
export function createTransport({ webdav, credentials, deviceId = null, logger = null } = {}) {
  if (webdav === null || typeof webdav !== 'object') {
    throw new TransportError('TRANSPORT_ADAPTER_INVALID', 'a WebDAV adapter object is required');
  }
  for (const method of TRANSPORT_METHODS) {
    if (typeof webdav[method] !== 'function') {
      throw new TransportError('TRANSPORT_ADAPTER_INVALID', `the WebDAV adapter must implement ${method}()`);
    }
  }
  if (credentials === null || typeof credentials !== 'object' || typeof credentials.get !== 'function') {
    throw new TransportError('TRANSPORT_CREDENTIALS_INVALID', 'a credential source is required');
  }

  const log = (record) => {
    if (typeof logger === 'function') logger(record);
    else if (logger && typeof logger.log === 'function') logger.log(record);
  };

  function call(method, args) {
    const secret = credentials.get();
    const context = { deviceId, credential: secret, method };
    let result;
    try {
      result = webdav[method](...args, context);
    } catch (error) {
      const described = describeError(error);
      log({ event: 'transport.error', method, status: described.code });
      throw new TransportError(described.code, redact(described.message, secret), { method });
    }
    const status = result === null || typeof result !== 'object' ? NaN : result.status;
    log({ event: 'transport.request', method, status });
    return result;
  }

  const transport = Object.freeze({
    propfind(path, depth = 1) {
      return call('propfind', [path, depth]);
    },
    get(path) {
      return call('get', [path]);
    },
    put(path, bytes, options = {}) {
      const conditional = {};
      if (options.ifMatch !== undefined) conditional.ifMatch = options.ifMatch;
      if (options.ifNoneMatch !== undefined) conditional.ifNoneMatch = options.ifNoneMatch;
      return call('put', [path, bytes, conditional]);
    },
    mkcol(path) {
      return call('mkcol', [path]);
    },
  });

  // Defence in depth: the interface has no delete, and the returned object is frozen.
  if (Object.prototype.hasOwnProperty.call(transport, 'delete')) {
    throw new TransportError('TRANSPORT_DELETE_FORBIDDEN', 'the transport must not expose a delete method');
  }
  return transport;
}

/**
 * Assert that an injected transport is exactly the four-method interface and has no delete.
 * Throws without touching the transport.
 */
export function assertTransport(transport) {
  if (transport === null || typeof transport !== 'object') {
    throw new TransportError('TRANSPORT_INVALID', 'the engine needs a transport object');
  }
  for (const method of TRANSPORT_METHODS) {
    if (typeof transport[method] !== 'function') {
      throw new TransportError('TRANSPORT_INVALID', `the transport must implement ${method}()`);
    }
  }
  if (typeof transport.delete === 'function') {
    throw new TransportError('TRANSPORT_DELETE_FORBIDDEN', 'the transport must not expose a delete method');
  }
  return transport;
}

export { sha256Hex as credentialFingerprint };
