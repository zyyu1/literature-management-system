import http from 'node:http';
import { isUtf8 } from 'node:buffer';
import { randomBytes } from 'node:crypto';
import { API_VERSION, COOKIE_NAME, Denial, hasForbiddenKey, LIMITS, LOOPBACK_BIND, OUTCOME,
  parseTarget, SAFE_FETCH_SITES } from '../../wp-01-synthetic-auth-api/src/policy.mjs';
import { createStore } from '../../wp-01-synthetic-auth-api/src/store.mjs';
import { createCatalog } from '../../wp-02-project-paper-read/src/catalog.mjs';
import { isId128 } from '../../wp-sync-1-oplog-core/src/ids.mjs';
import { parseFrozenFixtures } from '../../wp-04-research-notes-r1/src/fixtures.mjs';
import { parseStrictJson, StrictJsonError } from '../../wp-04-research-notes-r1/src/strict-json.mjs';
import { createRoutes, matchRoute, METHODS, validParams } from './routes.mjs';

export const NOTE_BODY_RESPONSE_LIMIT = 307_200;
const UNSAFE = new Set(['PUT', 'POST']);
const ALLOWED_HEADERS = ['content-type', 'x-csrf-token', 'if-match', 'if-none-match'];

function errorBody(code, extra = {}) {
  return {
    apiVersion: API_VERSION, error: { code }, outcome: OUTCOME.DEFINITE_FAILURE,
    dispatched: false, saved: false, durable: false, simulated: true, ...extra,
  };
}

function readCookie(req) {
  const values = (req.headers.cookie ?? '').split(';').flatMap((piece) => {
    const index = piece.indexOf('=');
    return index >= 0 && piece.slice(0, index).trim() === COOKIE_NAME ? [piece.slice(index + 1).trim()] : [];
  });
  if (values.length > 1) throw new Denial(401, 'SESSION_INVALID');
  return values[0] ?? null;
}

async function parseBody(req) {
  if (Number(req.headers['content-length']) > LIMITS.maxRequestBodyBytes) throw new Denial(413, 'BODY_TOO_LARGE');
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > LIMITS.maxRequestBodyBytes) throw new Denial(413, 'BODY_TOO_LARGE');
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof Denial) throw error;
    throw new Denial(400, 'BAD_REQUEST');
  }
  if (size === 0) return null;
  const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new Denial(415, 'UNSUPPORTED_MEDIA_TYPE');
  const raw = Buffer.concat(chunks);
  if (!isUtf8(raw)) throw new Denial(422, 'INVALID_TEXT');
  let body;
  try {
    body = parseStrictJson(raw.toString('utf8'));
  } catch (error) {
    if (error instanceof StrictJsonError && error.code === 'DUPLICATE_FIELD') throw new Denial(422, 'DUPLICATE_FIELD');
    throw new Denial(400, 'BAD_JSON');
  }
  if (hasForbiddenKey(body)) throw new Denial(400, 'FORBIDDEN_KEY');
  return body;
}

function checkLimit(value, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) throw new RangeError('UNSAFE_CONFIG: invalid limit');
}

export function createSyncedNoteServer({
  wp01Raw, wp02Raw, noteService, engine, host = LOOPBACK_BIND, port = 0,
  deviceLabels = {}, offline = () => false, requireFetchMetadata = true,
  requestBudget = LIMITS.maxRequestsPerRun, responseBudgetBytes = LIMITS.maxResponseBodyBytes,
  noteBodyResponseBudgetBytes = NOTE_BODY_RESPONSE_LIMIT,
} = {}) {
  if (host !== LOOPBACK_BIND || port !== 0) throw new Error('UNSAFE_CONFIG: loopback ephemeral port required');
  checkLimit(requestBudget, 1, LIMITS.maxRequestsPerRun);
  checkLimit(responseBudgetBytes, 256, LIMITS.maxResponseBodyBytes);
  checkLimit(noteBodyResponseBudgetBytes, 256, NOTE_BODY_RESPONSE_LIMIT);
  if (typeof requireFetchMetadata !== 'boolean' || typeof offline !== 'function' ||
      !isId128(engine?.deviceId) || noteService?.deviceId !== engine.deviceId) {
    throw new Error('UNSAFE_CONFIG: invalid device or safety configuration');
  }
  const labels = new Map(Object.entries(deviceLabels));
  for (const [id, label] of labels) {
    if (!isId128(id) || typeof label !== 'string' || !label || label.length > 64 ||
        !label.isWellFormed() || /[\u0000-\u001f\u007f-\u009f]/.test(label)) {
      throw new Error('UNSAFE_CONFIG: invalid device label');
    }
  }
  const { wp01, wp02, verified } = parseFrozenFixtures({ wp01Raw, wp02Raw });
  const sessions = createStore(wp01);
  const catalog = createCatalog(wp02);
  const runId = 'run_' + randomBytes(16).toString('hex');
  const origin = wp01.environment.frontendOrigin;
  const dispatch = createRoutes({ engine, noteService, catalog, runId, labels, errorBody, offline });
  const stats = { requests: 0, responses: 0, denials: 0 };
  const logs = [];

  function cors(req) {
    return req.headers.origin === origin
      ? { Vary: 'Origin', 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' }
      : { Vary: 'Origin' };
  }

  function send(req, res, name, response) {
    let { status, body, headers = {}, markdown = false } = response;
    const cap = response.noteBody || response.replay ? noteBodyResponseBudgetBytes : responseBudgetBytes;
    let bytes = Buffer.from(markdown ? body : JSON.stringify(body));
    if (bytes.length > cap) {
      status = 500;
      body = errorBody('RESPONSE_TOO_LARGE');
      bytes = Buffer.from(JSON.stringify(body));
      headers = {};
      markdown = false;
    }
    res.writeHead(status, {
      'Content-Type': markdown ? 'text/markdown; charset=utf-8' : 'application/json; charset=utf-8',
      'Content-Length': bytes.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      ...cors(req), ...headers,
    });
    res.end(bytes);
    stats.responses += 1;
    logs.push({ t: sessions.control.nowIso(), method: req.method, route: name, status, code: body?.error?.code ?? null });
  }

  function preflight(req, res, name) {
    const requestMethod = req.headers['access-control-request-method'];
    const headers = String(req.headers['access-control-request-headers'] ?? '').split(',')
      .map((item) => item.trim().toLowerCase()).filter(Boolean);
    if (req.headers.origin !== origin || !METHODS[name].includes(requestMethod) ||
        headers.some((item) => !ALLOWED_HEADERS.includes(item))) throw new Denial(403, 'PREFLIGHT_DENIED');
    res.writeHead(204, {
      ...cors(req), 'Access-Control-Allow-Methods': METHODS[name].join(', '),
      'Access-Control-Allow-Headers': ALLOWED_HEADERS.join(', '), 'Access-Control-Max-Age': '600',
      'Cache-Control': 'no-store',
    });
    res.end();
    stats.responses += 1;
    logs.push({ t: sessions.control.nowIso(), method: 'OPTIONS', route: name, status: 204, code: null });
  }

  async function handle(req, res) {
    let name = 'internal';
    try {
      stats.requests += 1;
      if (stats.requests > requestBudget) throw new Denial(429, 'REQUEST_BUDGET_EXHAUSTED');
      const target = parseTarget(req.url);
      if (!target) throw new Denial(400, 'INVALID_PATH');
      const route = matchRoute(target.segs);
      if (!route) { name = 'none'; throw new Denial(404, 'NO_ROUTE'); }
      ({ name } = route);
      if (!validParams(route.params)) throw new Denial(400, 'INVALID_RESOURCE_ID');
      if (req.url.includes('?')) throw new Denial(400, 'INVALID_QUERY');
      if (req.method === 'OPTIONS') { req.resume(); return preflight(req, res, name); }
      if (!METHODS[name].includes(req.method)) {
        req.resume();
        return send(req, res, name, { status: 405, body: errorBody('METHOD_NOT_ALLOWED'), headers: { Allow: METHODS[name].join(', ') } });
      }
      let principal;
      let body = null;
      if (UNSAFE.has(req.method)) {
        if (req.headers.origin !== origin) throw new Denial(403, 'ORIGIN_DENIED');
        const site = req.headers['sec-fetch-site'];
        if (site === undefined ? requireFetchMetadata : !SAFE_FETCH_SITES.has(site)) {
          throw new Denial(403, 'FETCH_METADATA_DENIED');
        }
        body = await parseBody(req);
        const auth = sessions.authenticate(readCookie(req));
        sessions.checkCsrf(auth.session, req.headers['x-csrf-token']);
        principal = auth.principal;
      } else {
        req.resume();
        if (name !== 'health') {
          const cookie = readCookie(req);
          if (cookie === null) throw new Denial(403, 'NOT_AVAILABLE');
          principal = sessions.authenticate(cookie).principal;
          if (!['OWNER', 'WORKSPACE_READONLY'].includes(principal.role)) throw new Denial(403, 'NOT_AVAILABLE');
        }
      }
      send(req, res, name, dispatch({ ...route, method: req.method, principal, body, headers: req.headers }));
    } catch (error) {
      req.resume();
      if (res.headersSent) { res.destroy(); return; }
      if (error instanceof Denial) {
        stats.denials += 1;
        send(req, res, name, {
          status: error.status, body: errorBody(error.code, error.extra),
          headers: error.status === 413 || error.status === 429 ? { Connection: 'close' } : {},
        });
      } else {
        send(req, res, name, { status: 500, body: errorBody('INTERNAL') });
      }
    }
  }

  const server = http.createServer({ maxHeaderSize: 16_384, headersTimeout: 5000, requestTimeout: 10_000 }, handle);
  server.on('connection', (socket) => {
    if (socket.remoteAddress !== '127.0.0.1' && socket.remoteAddress !== '::ffff:127.0.0.1') socket.destroy();
  });
  server.on('clientError', (_error, socket) => socket.destroy());
  return Object.freeze({
    async listen() {
      if (server.listening) throw new Error('already listening');
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen({ host, port, exclusive: true }, () => { server.off('error', reject); resolve(); });
      });
      const address = server.address();
      if (!address || address.address !== LOOPBACK_BIND) throw new Error('UNSAFE_CONFIG: not bound to loopback');
      return { host, port: address.port, baseUrl: 'http://127.0.0.1:' + address.port };
    },
    async close() {
      if (!server.listening) return;
      const closed = new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      server.closeAllConnections();
      await closed;
    },
    address: () => server.address(),
    control: Object.freeze({ ...sessions.control, runId: () => runId }),
    get logs() { return logs.map((row) => ({ ...row })); },
    get stats() { return { ...stats }; },
    fixtures: verified,
  });
}
