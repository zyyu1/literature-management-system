import { readFile } from 'node:fs/promises';
import { COOKIE_NAME, LIMITS } from '../../wp-01-synthetic-auth-api/src/policy.mjs';
import { listenLoopback, readBytes } from '../../ui-02-sandbox/support/http-server.mjs';

const PROJECT = /^\/api\/v1\/projects\/([A-Za-z0-9_-]{1,128})$/;
const PROJECT_PAGE = /^\/projects\/[A-Za-z0-9_-]{1,128}$/;
const PROJECT_PAPERS = /^\/api\/v1\/projects\/[A-Za-z0-9_-]{1,128}\/papers$/;
const IMPORTANT = /^\/api\/v1\/projects\/[A-Za-z0-9_-]{1,128}\/papers\/(user|group)\/[A-Za-z0-9]{1,64}\/[A-Za-z0-9]{1,32}\/important$/;
const READING = /^\/api\/v1\/papers\/(user|group)\/[A-Za-z0-9]{1,64}\/[A-Za-z0-9]{1,32}\/reading-status$/;
const NOTE = /^\/api\/v1\/papers\/(user|group)\/[A-Za-z0-9]{1,64}\/[A-Za-z0-9]{1,32}\/research-note(\/export)?$/;
const DETAIL = /^\/papers\/(user|group)\/[A-Za-z0-9]{1,64}\/[A-Za-z0-9]{1,32}$/;
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/page-strings.mjs', ['page-strings.mjs', 'text/javascript']],
  ['/project-model.mjs', ['../src/project-model.mjs', 'text/javascript']],
  ['/literature.mjs', ['literature.mjs', 'text/javascript']],
  ['/literature-model.mjs', ['../src/literature-model.mjs', 'text/javascript']],
  ['/note-editor.mjs', ['note-editor.mjs', 'text/javascript']],
  ['/note-strings.mjs', ['note-strings.mjs', 'text/javascript']],
  ['/local-ui.mjs', ['local-ui.mjs', 'text/javascript']],
  ['/local-strings.mjs', ['local-strings.mjs', 'text/javascript']],
  ['/note-model.mjs', ['../src/note-model.mjs', 'text/javascript']],
  ['/note-outline.mjs', ['note-outline.mjs', 'text/javascript']],
  ['/note-preview.mjs', ['../src/note-preview.mjs', 'text/javascript']],
  ['/note-blocks.mjs', ['../src/note-blocks.mjs', 'text/javascript']],
  ['/note-block-editor.mjs', ['note-block-editor.mjs', 'text/javascript']],
  ['/note-math.mjs', ['note-math.mjs', 'text/javascript']],
  ['/note-typography.mjs', ['note-typography.mjs', 'text/javascript']],
  ['/note-typography-panel.mjs', ['note-typography-panel.mjs', 'text/javascript']],
  ['/click-open.mjs', ['click-open.mjs', 'text/javascript']],
]);
// P-IMP (D1/D9, local mode only): import page, its modules and the import endpoints.
const localAssets = new Map([
  ['/import', ['import.html', 'text/html']],
  ['/import.mjs', ['import.mjs', 'text/javascript']],
  ['/import-model.mjs', ['import-model.mjs', 'text/javascript']],
  ['/import-strings.mjs', ['import-strings.mjs', 'text/javascript']],
  ['/import-panel.mjs', ['import-panel.mjs', 'text/javascript']],
]);
const LOCAL_IMPORT = /^\/api\/v1\/local-import\/(preview|apply)$/;
const IMPORT_INFO = /^\/api\/v1\/papers\/local\/local\/L[A-Z2-7]{7}\/import-info$/;
const TYPOGRAPHY = /^\/api\/v1\/local-settings\/typography$/;
const IMPORT_BODY_BYTES = 1024 * 1024;
// UI-8 D2: the vendored KaTeX files, read-only, local and demo mode, long cache. Nothing is ever loaded from the network.
const VENDOR = /^\/vendor\/katex-0\.16\.47\/(katex\.min\.js|katex\.min\.css|LICENSE|fonts\/KaTeX_[A-Za-z0-9_-]{1,40}\.woff2)$/;
const VENDOR_TYPES = new Map([['js', 'text/javascript; charset=utf-8'], ['css', 'text/css; charset=utf-8'], ['woff2', 'font/woff2'], ['LICENSE', 'text/plain; charset=utf-8']]);
const staticRoot = new URL('../web/', import.meta.url);
const headers = Object.freeze({
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
});

function parsedTarget(raw) {
  if (typeof raw !== 'string' || raw.length > 2048 || !raw.startsWith('/') || raw.startsWith('//') ||
      /%2f|%5c|%2e|\\/i.test(raw) || /(?:^|\/)\.{1,2}(?:\/|\?|$)/.test(raw.split('?')[0])) return null;
  let url;
  try { url = new URL(raw, 'http://loopback.invalid'); } catch { return null; }
  if (!/^\/[A-Za-z0-9/_.-]*$/.test(url.pathname) || url.pathname.includes('//') ||
      url.pathname.split('/').some((part) => part === '.' || part === '..')) return null;
  return url;
}

function apiRoute(method, url, localMode) {
  if(localMode&&url.search===''){
    if(method==='GET'&&url.pathname==='/api/v1/local-info')return url.pathname;
    if(method==='POST'&&url.pathname==='/api/v1/local-export')return url.pathname;
    if((method==='GET'||method==='PUT')&&TYPOGRAPHY.test(url.pathname))return url.pathname;
    if(method==='POST'&&LOCAL_IMPORT.test(url.pathname))return url.pathname;
    if(method==='GET'&&IMPORT_INFO.test(url.pathname))return url.pathname;
    if(method==='POST'&&PROJECT_PAPERS.test(url.pathname))return url.pathname;
    if(method==='PATCH'&&/^\/api\/v1\/papers\/local\/local\/L[A-Z2-7]{7}$/.test(url.pathname))return url.pathname;
    if(/^\/api\/v1\/papers\/local\/local\/L[A-Z2-7]{7}\/research-note(\/export)?$/.test(url.pathname)&&
      (method==='GET'||(method==='PUT'&&!url.pathname.endsWith('/export'))))return url.pathname;
    if(method==='PATCH'&&/^\/api\/v1\/(papers\/local\/local\/L[A-Z2-7]{7}\/reading-status|projects\/[A-Za-z0-9_-]+\/papers\/local\/local\/L[A-Z2-7]{7}\/important)$/.test(url.pathname))return url.pathname;
  }
  if (url.pathname === '/api/v1/projects') {
    if (method === 'GET') {
      const keys = [...url.searchParams.keys()];
      const state = url.searchParams.get('state');
      if (keys.length > 1 || (keys.length === 1 && keys[0] !== 'state') ||
          (state !== null && !['active', 'archived', 'all'].includes(state))) return null;
      return '/api/v1/projects' + (state ? '?state=' + state : '');
    }
    if (method === 'POST' && url.search === '') return '/api/v1/projects';
  }
  if (method === 'PATCH' && url.search === '' && PROJECT.test(url.pathname)) return url.pathname;
  if (url.search === '' && NOTE.test(url.pathname) &&
      (method === 'GET' || (method === 'PUT' && !url.pathname.endsWith('/export')))) return url.pathname;
  if (url.search === '' && method === 'GET' && PROJECT_PAPERS.test(url.pathname)) return url.pathname;
  if (url.search === '' && method === 'PATCH' && (IMPORTANT.test(url.pathname) || READING.test(url.pathname))) return url.pathname;
  return null;
}

export async function createProjectsGateway({ projectServer, noteServer, appOrigin, localMode=false, host = '127.0.0.1', port = 0,
  roots = { web: staticRoot } } = {}) {
  if (host !== '127.0.0.1') throw new Error('Gateway requires 127.0.0.1');
  const upstream = projectServer?.address?.();
  if (upstream?.address !== '127.0.0.1' || upstream.family !== 'IPv4' ||
      !Number.isInteger(upstream.port) || upstream.port < 1 || upstream.port > 65535) {
    throw new Error('Project server requires an in-process 127.0.0.1 address');
  }
  const credentials = projectServer.control.tokenFor('synthetic_session_owner_a');
  const upstreamOrigin = 'http://127.0.0.1:' + upstream.port;
  const noteAddress = noteServer?.address?.();
  if (noteAddress && (noteAddress.address !== '127.0.0.1' || noteAddress.family !== 'IPv4' ||
      !Number.isInteger(noteAddress.port) || noteAddress.port < 1 || noteAddress.port > 65535)) {
    throw new Error('Note server requires an in-process 127.0.0.1 address');
  }
  const audit = [];
  let origin;
  let authority;

  async function forward(method, path, body, requestHeaders) {
    const isNote = NOTE.test(path) || (localMode&&path.includes('/research-note'));
    if (isNote && !noteAddress) throw new Error('Note server unavailable');
    const secret = isNote ? noteServer.control.tokenFor('synthetic_session_owner_a') : credentials;
    const destination = isNote ? 'http://127.0.0.1:' + noteAddress.port : upstreamOrigin;
    const outgoing = { Cookie: COOKIE_NAME + '=' + secret.cookieValue };
    if (method !== 'GET') {
      outgoing.Origin = appOrigin;
      outgoing['Sec-Fetch-Site'] = 'same-origin';
      outgoing['X-CSRF-Token'] = secret.csrfToken;
      outgoing['Content-Type'] = 'application/json';
      for (const name of ['if-match', 'if-none-match']) {
        if (typeof requestHeaders[name] === 'string') outgoing[name] = requestHeaders[name];
      }
    }
    const timeout = localMode && LOCAL_IMPORT.test(path) ? 600_000 : 10_000;
    const response = await fetch(destination + path, { method, headers: outgoing,
      body: body?.length ? body : undefined, redirect: 'error', signal: AbortSignal.timeout(timeout) });
    return { status: response.status, bytes: Buffer.from(await response.arrayBuffer()),
      type: response.headers.get('content-type') ?? 'application/json; charset=utf-8' };
  }

  async function handle(request, response) {
    let template = 'unmatched';
    const send = (status, value, type = 'application/json; charset=utf-8', extra = {}) => {
      request.resume();
      const bytes = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value));
      response.writeHead(status, { ...headers, ...extra, 'Content-Type': type, 'Content-Length': bytes.length }).end(bytes);
      audit.push({ route: template, status });
    };
    if (request.headers.host !== authority) return send(421, { error: 'HOST_REQUIRED' });
    const url = parsedTarget(request.url);
    if (!url) return send(400, { error: 'INVALID_PATH' });
    if (request.method !== 'GET' &&
        (request.headers.origin !== origin || request.headers['sec-fetch-site'] !== 'same-origin')) {
      return send(403, { error: 'SAME_ORIGIN_REQUIRED' });
    }
    const route = apiRoute(request.method, url, localMode);
    if (route) {
      if (NOTE.test(url.pathname)) template = '/api/v1/papers/{tuple}/research-note';
      else if (PROJECT_PAPERS.test(url.pathname)) template = '/api/v1/projects/{id}/papers';
      else if (IMPORTANT.test(url.pathname)) template = '/api/v1/projects/{id}/papers/{tuple}/important';
      else if (READING.test(url.pathname)) template = '/api/v1/papers/{tuple}/reading-status';
      else if (localMode && TYPOGRAPHY.test(url.pathname)) template = '/api/v1/local-settings/typography';
      else if (localMode && LOCAL_IMPORT.test(url.pathname)) template = '/api/v1/local-import/{action}';
      else if (localMode && IMPORT_INFO.test(url.pathname)) template = '/api/v1/papers/{tuple}/import-info';
      else template = request.method === 'PATCH' ? '/api/v1/projects/{id}' : '/api/v1/projects';
      try {
        const limit = localMode && LOCAL_IMPORT.test(url.pathname) ? IMPORT_BODY_BYTES : LIMITS.maxRequestBodyBytes;
        const body = request.method === 'GET' ? undefined : await readBytes(request, limit);
        if (body === null) return send(413, { error: 'BODY_TOO_LARGE' });
        const result = await forward(request.method, route, body, request.headers);
        return send(result.status, result.bytes, result.type);
      } catch {
        return send(502, { error: 'PROJECT_REQUEST_FAILED' });
      }
    }
    const projectPage = PROJECT_PAGE.test(url.pathname);
    if (request.method === 'GET' && (DETAIL.test(url.pathname)||(localMode&&/^\/papers\/local\/local\/L[A-Z2-7]{7}$/.test(url.pathname))) &&
        [...url.searchParams.keys()].every((key) => key === 'from') &&
        url.searchParams.getAll('from').length === 1 && /^[A-Za-z0-9_-]{1,128}$/.test(url.searchParams.get('from'))) {
      template = '/papers/{tuple}';
      return send(200, await readFile(new URL('note.html', roots.web)), 'text/html; charset=utf-8');
    }
    if (localMode && request.method === 'GET' && url.search === '' && localAssets.has(url.pathname)) {
      template = url.pathname;
      const [file, type] = localAssets.get(url.pathname);
      return send(200, await readFile(new URL(file, roots.web)), type + '; charset=utf-8');
    }
    if (request.method === 'GET' && url.search === '' && (projectPage || assets.has(url.pathname))) {
      template = projectPage ? '/projects/{id}' : url.pathname;
      const [file, type] = projectPage ? ['literature.html', 'text/html'] : assets.get(url.pathname);
      return send(200, await readFile(new URL(file, roots.web)), type + '; charset=utf-8');
    }
    if (request.method === 'GET' && url.search === '' && VENDOR.test(url.pathname)) {
      template = '/vendor/katex-0.16.47/{file}';
      const bytes = await readFile(new URL(url.pathname.slice(1), roots.web)).catch(() => null);
      if (!bytes) return send(404, { error: 'NO_ROUTE' });
      return send(200, bytes, VENDOR_TYPES.get(url.pathname.endsWith('LICENSE') ? 'LICENSE' : url.pathname.split('.').at(-1)), { 'Cache-Control': 'public, max-age=31536000, immutable' });
    }
    return send(404, { error: 'NO_ROUTE' });
  }

  const listener = await listenLoopback(host, port, handle, (socket) => {
    if (!['127.0.0.1', '::ffff:127.0.0.1'].includes(socket.remoteAddress)) socket.destroy();
  });
  authority = '127.0.0.1:' + listener.address.port;
  origin = 'http://' + authority;
  return { origin, address: listener.address, close: listener.close,
    logs: () => audit.map((entry) => ({ ...entry })) };
}
