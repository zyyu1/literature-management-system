import { readFile } from 'node:fs/promises';
import { COOKIE_NAME, LIMITS } from '../../wp-01-synthetic-auth-api/src/policy.mjs';
import { listenLoopback, readBytes } from '../support/http-server.mjs';

const NOTE = /^\/api\/v1\/papers\/(?:user|group)\/[A-Za-z0-9]{1,64}\/[A-Za-z0-9]{1,32}\/research-note(?:\/(resolve|versions\/[a-f0-9]{32}))?$/;
const DEV = /^\/dev\/(write|delete|unreadable|offline|online|revoke|restore)$/;
const NOTE_TEMPLATE = '/api/v1/papers/{t}/{l}/{k}/research-note';

function route(method, path) {
  switch (method + ' ' + path) {
    case 'GET /api/v1/health':
    case 'GET /api/v1/sync/status':
    case 'POST /api/v1/sync/now':
      return path;
  }
  const note = NOTE.exec(path);
  if (!note) return null;
  if (!note[1] && (method === 'GET' || method === 'PUT')) return NOTE_TEMPLATE;
  if (note[1] === 'resolve' && method === 'POST') return NOTE_TEMPLATE + '/resolve';
  if (note[1]?.startsWith('versions/') && method === 'GET') return NOTE_TEMPLATE + '/versions/{revision}';
  return null;
}

function safePath(path) {
  return typeof path === 'string' && /^\/[a-zA-Z0-9/_.-]*$/.test(path) &&
    !path.includes('//') && !path.split('/').some((part) => part === '.' || part === '..');
}

const assets = new Map([
  ['/page-strings.mjs', ['web', 'page-strings.mjs', 'text/javascript']],
  ['/ui-01-note-conflict/src/i18n/en.mjs', ['ui1', 'i18n/en.mjs', 'text/javascript']],
  ['/ui-01-note-conflict/src/i18n/zh-CN.mjs', ['ui1', 'i18n/zh-CN.mjs', 'text/javascript']],
  ['/', ['web', 'index.html', 'text/html']],
  ['/app.mjs', ['web', 'app.mjs', 'text/javascript']],
  ['/styles.css', ['web', 'styles.css', 'text/css']],
  ['/papers.mjs', ['web', '../src/papers.mjs', 'text/javascript']],
  ...['api/client', 'i18n/en', 'i18n/zh-CN', 'model/conflict-model', 'model/status-model', 'model/manual-text', 'ui/components']
    .map((file) => ['/ui-1/' + file + '.mjs', ['ui1', file + '.mjs', 'text/javascript']]),
]);

const defaults = {
  web: new URL('../web/', import.meta.url),
  ui1: new URL('../../ui-01-note-conflict/src/', import.meta.url),
};

const responseHeaders = {
  'Content-Security-Policy': "default-src 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

export async function createDeviceGateway({
  noteServer, appOrigin, device, devActions, staticRoots = defaults, host = '127.0.0.1', port = 0,
} = {}) {
  if (host !== '127.0.0.1') throw new Error('Gateway requires 127.0.0.1');
  const upstream = noteServer.address();
  if (upstream?.address !== '127.0.0.1' || upstream.family !== 'IPv4' ||
      !Number.isInteger(upstream.port) || upstream.port < 1 || upstream.port > 65535) {
    throw new Error('Note server requires an in-process 127.0.0.1 address');
  }
  const upstreamOrigin = 'http://127.0.0.1:' + upstream.port;
  const owner = noteServer.control.tokenFor('synthetic_session_owner_a');
  const audit = [];
  let origin;
  let authority;

  async function forward(method, path, body, input = {}) {
    if (!route(method, path)) throw new Error('API route outside gateway whitelist');
    const headers = { Cookie: COOKIE_NAME + '=' + owner.cookieValue };
    if (method !== 'GET') {
      headers.Origin = appOrigin;
      headers['X-CSRF-Token'] = owner.csrfToken;
      headers['Sec-Fetch-Site'] = 'same-origin';
      for (const name of ['if-match', 'if-none-match', 'content-type']) {
        if (typeof input[name] === 'string') headers[name] = input[name];
      }
    }
    const result = await fetch(upstreamOrigin + path, {
      method, headers, body: body?.length ? body : undefined, redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    return { status: result.status, bytes: Buffer.from(await result.arrayBuffer()),
      type: result.headers.get('content-type'), etag: result.headers.get('etag') };
  }

  async function handle(request, response) {
    const { method, url: path, headers } = request;
    let template = 'unmatched';
    function send(status, value, type = 'application/json; charset=utf-8', etag) {
      request.resume();
      const bytes = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value));
      response.writeHead(status, { ...responseHeaders, 'Content-Type': type,
        'Content-Length': bytes.length, ...(etag ? { ETag: etag } : {}) }).end(bytes);
      audit.push({ route: template, status });
    }
    if (headers.host !== authority) return send(421, { error: 'HOST_REQUIRED' });
    if (!safePath(path)) return send(400, { error: 'INVALID_PATH' });
    if (method !== 'GET' && (headers.origin !== origin || headers['sec-fetch-site'] !== 'same-origin')) {
      return send(403, { error: 'SAME_ORIGIN_REQUIRED' });
    }
    const api = route(method, path);
    const dev = method === 'POST' && DEV.exec(path);
    if (api || dev) {
      template = api || '/dev/' + dev[1];
      try {
        const body = method === 'GET' ? undefined : await readBytes(request, LIMITS.maxRequestBodyBytes);
        if (body === null) return send(413, { error: 'BODY_TOO_LARGE' });
        if (dev) {
          const result = await devActions(dev[1], body, forward);
          return send(result.status, result.body);
        }
        const result = await forward(method, path, body, headers);
        return send(result.status, result.bytes, result.type, result.etag);
      } catch {
        return send(502, { error: 'SANDBOX_REQUEST_FAILED' });
      }
    }
    if (method === 'GET' && path === '/device.json') {
      template = path;
      return send(200, { name: device.name, color: device.color, url: origin });
    }
    if (method === 'GET' && assets.has(path)) {
      template = path;
      const [root, file, type] = assets.get(path);
      return send(200, await readFile(new URL(file, staticRoots[root])), type + '; charset=utf-8');
    }
    return send(404, { error: 'NO_ROUTE' });
  }

  const listener = await listenLoopback(host, port, handle);
  authority = '127.0.0.1:' + listener.address.port;
  origin = 'http://' + authority;
  return { origin, address: listener.address, close: listener.close, logs: () => audit.map((row) => ({ ...row })) };
}
