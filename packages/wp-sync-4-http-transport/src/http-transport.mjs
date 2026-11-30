import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { AuthRequiredError, TransportError } from '../../wp-sync-2-sync-cycle/src/transport.mjs';
import { parseETag, parseMultistatus } from './webdav-xml.mjs';

const NUTSTORE = 'https://dav.jianguoyun.com/dav/';
const PROPFIND = Buffer.from('<?xml version="1.0" encoding="UTF-8"?><D:propfind xmlns:D="DAV:"><D:prop><D:resourcetype/><D:getetag/></D:prop></D:propfind>');
const DEFAULTS = Object.freeze({
  connectTimeoutMs: 5_000,
  totalTimeoutMs: 15_000,
  maxResponseBytes: 2 * 1024 * 1024,
  maxPropfindBytes: 256 * 1024,
  maxHeaderBytes: 16 * 1024,
});

function failure(code, message) {
  return new TransportError(code, message);
}

function badPath() {
  return failure('VAULT_PATH_OUTSIDE', 'The request path is outside the configured vault or invalid');
}

function partsOf(path) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /[\\\x00]/.test(path)) {
    throw badPath();
  }
  if (path === '/') return [];
  const parts = path.replace(/\/$/, '').slice(1).split('/');
  for (const part of parts) {
    const normal = part.replace(/%(?:25)*(2e|2f|5c|00)/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
    if (!part || normal === '.' || normal === '..' || /[/\\\x00]/.test(normal) || !part.isWellFormed()) throw badPath();
  }
  return parts;
}

function parseBase(baseUrl, allowLoopbackHttp) {
  if (baseUrl === NUTSTORE) return new URL(baseUrl);
  if (allowLoopbackHttp === true && typeof baseUrl === 'string' &&
      /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/[^?#\s\\]*$/.test(baseUrl)) {
    try {
      const parts = partsOf(baseUrl.slice(baseUrl.indexOf('/', 'http://'.length)));
      if (parts.some((part) => /[\x00-\x1f\x7f]/.test(part))) throw badPath();
      return new URL(baseUrl);
    } catch {
      // Never propagate a URL parser error containing the supplied input.
    }
  }
  throw failure('HTTP_ORIGIN_REFUSED', 'The configured WebDAV origin is not permitted');
}

function configureLimits(limits) {
  if (!limits || typeof limits !== 'object') throw failure('HTTP_LIMIT_INVALID', 'Invalid HTTP limits');
  for (const key of Object.keys(limits)) {
    if (!Object.hasOwn(DEFAULTS, key) || !Number.isSafeInteger(limits[key]) ||
        limits[key] < 1 || limits[key] > 0x7fffffff) {
      throw failure('HTTP_LIMIT_INVALID', 'Invalid HTTP limits');
    }
  }
  return { ...DEFAULTS, ...limits };
}

function exchange(base, options, body, limits, maxBody, setStatus) {
  const request = base.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    let req;
    let done = false;
    const totalTimer = setTimeout(() => fail('TIMEOUT', 'HTTP request exceeded its time limit'), limits.totalTimeoutMs);
    const connectTimer = setTimeout(() => fail('TIMEOUT', 'HTTP connection exceeded its time limit'), limits.connectTimeoutMs);

    function settle(error, result) {
      if (done) return;
      done = true;
      clearTimeout(totalTimer);
      clearTimeout(connectTimer);
      if (error) {
        req?.destroy();
        reject(error);
      } else {
        resolve(result);
      }
    }

    function fail(code, message) {
      settle(failure(code, message));
    }

    try {
      req = request({
        hostname: base.hostname,
        port: base.port || undefined,
        agent: false,
        maxHeaderSize: limits.maxHeaderBytes,
        ...options,
      }, (res) => {
        clearTimeout(connectTimer);
        const status = res.statusCode;
        setStatus(status);
        res.on('error', () => fail('RESET', 'HTTP response was interrupted'));
        res.on('aborted', () => fail('RESET', 'HTTP response was interrupted'));
        if (status === 401) return settle(new AuthRequiredError());
        if (status >= 300 && status < 400) return fail('HTTP_REDIRECT_REFUSED', 'HTTP redirect refused');
        if (status >= 500) return fail('5XX', 'WebDAV server returned a server error');
        if (Number(res.headers['content-length']) > maxBody) {
          return fail('BODY_TOO_LARGE', 'WebDAV response exceeds its byte limit');
        }
        let size = 0;
        const chunks = [];
        res.on('data', (chunk) => {
          if (done) return;
          size += chunk.length;
          if (size > maxBody) {
            fail('BODY_TOO_LARGE', 'WebDAV response exceeds its byte limit');
          } else {
            chunks.push(chunk);
          }
        });
        res.on('end', () => {
          if (!res.complete) return fail('RESET', 'HTTP response was incomplete');
          settle(null, { status, etag: parseETag(res.headers.etag), body: Buffer.concat(chunks) });
        });
      });
      req.on('socket', (socket) => {
        if (base.protocol === 'https:') socket.once('secureConnect', () => clearTimeout(connectTimer));
        else if (socket.connecting) socket.once('connect', () => clearTimeout(connectTimer));
        else clearTimeout(connectTimer);
      });
      req.on('error', (error) => {
        if (error.code === 'HPE_HEADER_OVERFLOW') return fail('BODY_TOO_LARGE', 'HTTP headers exceed their byte limit');
        fail('RESET', 'HTTP request failed');
      });
      req.end(body);
    } catch {
      fail('HTTP_REQUEST_INVALID', 'HTTP request could not be constructed');
    }
  });
}

function payload(bytes) {
  if (typeof bytes === 'string' || bytes instanceof Uint8Array) return Buffer.from(bytes);
  throw failure('HTTP_REQUEST_INVALID', 'PUT requires a string or bytes');
}

export function createHttpTransport({ baseUrl, vaultRoot, credentials, deviceId, logger, limits = {}, allowLoopbackHttp = false } = {}) {
  const base = parseBase(baseUrl, allowLoopbackHttp);
  const vault = partsOf(vaultRoot);
  if (vault.length !== 2 || vault[0] !== 'LMS' || !/^[A-Za-z0-9._-]{1,128}$/.test(vault[1])) throw badPath();
  if (!credentials || typeof credentials.get !== 'function') {
    throw failure('HTTP_CREDENTIALS_INVALID', 'A credential source is required');
  }
  const caps = configureLimits(limits);
  const basePath = base.pathname.replace(/\/$/, '');
  const baseParts = basePath ? partsOf(basePath).map((part) => decodeURIComponent(part)) : [];
  const origin = base.origin;

  async function call(method, path, { depth, bytes, ifMatch, ifNoneMatch } = {}) {
    const parts = partsOf(path);
    const parentMkcol = method === 'MKCOL' && path === '/LMS';
    if (!parentMkcol && (parts[0] !== vault[0] || parts[1] !== vault[1])) throw badPath();
    const target = basePath + '/' + parts.map(encodeURIComponent).join('/');
    const requestBody = method === 'PROPFIND' ? PROPFIND : method === 'PUT' ? payload(bytes) : undefined;
    if (method === 'PROPFIND' && depth !== 0 && depth !== 1) {
      throw failure('HTTP_DEPTH_INVALID', 'PROPFIND depth must be 0 or 1');
    }

    let secret;
    let user;
    try {
      const credential = await credentials.get();
      secret = typeof credential === 'string' ? credential : credential?.secret;
      user = typeof credential === 'object' && credential ? credential.user : credentials.user ?? deviceId;
    } catch {
      throw failure('HTTP_CREDENTIALS_INVALID', 'The credential provider failed');
    }
    if (typeof user !== 'string' || !user || !user.isWellFormed() || /[:\x00-\x1f\x7f]/.test(user) ||
        typeof secret !== 'string' || !secret || /[\x00-\x1f\x7f]/.test(secret) || !secret.isWellFormed()) {
      throw failure('HTTP_CREDENTIALS_INVALID', 'The credential source returned invalid credentials');
    }
    const token = Buffer.from(user + ':' + secret, 'utf8').toString('base64');
    const secrets = [secret, encodeURIComponent(secret), token];
    const containsSecret = (value) => secrets.some((item) =>
      typeof value === 'string' ? value.includes(item) : value?.includes(Buffer.from(item)));
    if ([...parts, target, ifMatch, ifNoneMatch].some((value) => typeof value === 'string' && containsSecret(value))) {
      throw failure('HTTP_CREDENTIAL_REFLECTION', 'Request metadata contains credential material');
    }
    if ([ifMatch, ifNoneMatch].some((value) => value !== undefined && typeof value !== 'string')) {
      throw failure('HTTP_REQUEST_INVALID', 'Conditional request headers must be strings');
    }
    const headers = { Authorization: 'Basic ' + token, 'User-Agent': 'LMS-WebDAV/1.0' };
    if (method === 'PROPFIND') {
      headers.Depth = String(depth);
      headers['Content-Type'] = 'application/xml; charset=utf-8';
    }
    if (requestBody) headers['Content-Length'] = requestBody.length;
    if (ifMatch !== undefined) headers['If-Match'] = ifMatch;
    if (ifNoneMatch !== undefined) headers['If-None-Match'] = ifNoneMatch;

    const start = performance.now();
    let status = null;
    try {
      const maxBody = method === 'PROPFIND' ? caps.maxPropfindBytes : caps.maxResponseBytes;
      const response = await exchange(base, { method, path: target, headers }, requestBody, caps, maxBody, (value) => {
        status = value;
      });
      const result = { status };
      if (method === 'GET' && status === 200) {
        if (containsSecret(response.body) || containsSecret(response.etag)) {
          throw failure('HTTP_CREDENTIAL_REFLECTION', 'Response contains credential material');
        }
        result.bytes = response.body;
        if (response.etag) result.etag = response.etag;
      }
      if (method === 'PROPFIND' && status === 207) {
        if (containsSecret(response.body)) throw failure('HTTP_CREDENTIAL_REFLECTION', 'Response contains credential material');
        const expected = '/' + [...baseParts, ...parts].join('/');
        const names = new Set();
        for (const entry of parseMultistatus(response.body, maxBody)) {
          if (entry.origin !== null && entry.origin !== origin) throw badPath();
          if (containsSecret(entry.path) || containsSecret(entry.etag)) {
            throw failure('HTTP_CREDENTIAL_REFLECTION', 'Response contains credential material');
          }
          if (entry.path === expected) {
            if (entry.etag) result.etag = entry.etag;
          } else if (depth === 1 && entry.path.startsWith(expected + '/') &&
                     !entry.path.slice(expected.length + 1).includes('/')) {
            names.add(entry.path.slice(expected.length + 1));
          } else {
            throw badPath();
          }
        }
        result.entries = [...names].sort();
      }
      return result;
    } finally {
      const record = { method, pathTemplate: parentMkcol ? '/LMS' : '/LMS/:vaultId/*', status, durationMs: performance.now() - start };
      try {
        if (typeof logger === 'function') logger(record);
        else if (logger) logger.log(record);
      } catch {
        // An observer must not change the result or cause credential exposure.
      }
    }
  }

  return Object.freeze({
    async propfind(path, depth = 1) { return call('PROPFIND', path, { depth }); },
    async get(path) { return call('GET', path); },
    async put(path, bytes, { ifMatch, ifNoneMatch } = {}) { return call('PUT', path, { bytes, ifMatch, ifNoneMatch }); },
    async mkcol(path) { return call('MKCOL', path); },
  });
}
