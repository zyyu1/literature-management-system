import { createServer } from 'node:http';
import { createMockNutstore } from '../../wp-sync-2-sync-cycle/src/mock-nutstore.mjs';
import { credentialFingerprint } from '../../wp-sync-2-sync-cycle/src/transport.mjs';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

const escapeXML = (text) => text.replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);

function multistatus(path, result, mock) {
  const full = '/dav' + path;
  const describe = (href, folder) => '<D:response><D:href>' + escapeXML(href) +
    '</D:href><D:propstat><D:prop><D:resourcetype>' + (folder ? '<D:collection/>' : '') +
    '</D:resourcetype></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';
  const encode = (value) => value.split('/').map(encodeURIComponent).join('/');
  const children = result.entries.map((name) => {
    const folder = mock.rawType(path + '/' + name) === 'collection';
    return describe(encode(full + '/' + name) + (folder ? '/' : ''), folder);
  });
  return Buffer.from('<?xml version="1.0" encoding="UTF-8"?><D:multistatus xmlns:D="DAV:">' +
    describe(encode(full) + '/', true) + children.join('') + '</D:multistatus>');
}

function readPath(url) {
  if (!url.startsWith('/dav/') || /[?#]/.test(url)) throw new Error('Invalid fake path');
  const parts = url.slice(5).split('/').map(decodeURIComponent);
  if (parts.some((part) => part === '.' || part === '..' || !part || /[/\\\x00]/.test(part))) {
    throw new Error('Invalid fake path');
  }
  return '/' + parts.join('/');
}

async function readBody(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 3 * 1024 * 1024) throw new Error('Fake upload exceeds its byte limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function send(response, status, bytes, headers = {}) {
  if (bytes) headers = { 'Content-Length': bytes.length, ...headers };
  response.writeHead(status, headers);
  response.end(bytes);
}

export async function createFakeNutstoreServer({
  devices = {}, users = {}, visibilityDelay = 0, faultFor = null,
} = {}) {
  assertPlatformEgressPrecondition();
  const mock = createMockNutstore({ devices, visibilityDelay });
  const digestByDevice = new Map();
  const audit = [];
  const connections = [];
  const sockets = new Set();
  const timers = new Set();
  const faults = [];

  function setDevice(deviceId, secret, user = users[deviceId] ?? deviceId) {
    mock.registerDevice(deviceId, secret);
    digestByDevice.set(deviceId, { user, fingerprint: credentialFingerprint(secret) });
  }
  for (const [deviceId, secret] of Object.entries(devices)) setDevice(deviceId, secret);

  function authenticate(header) {
    if (typeof header !== 'string' || !/^Basic [A-Za-z0-9+/]+={0,2}$/.test(header)) return {};
    const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
    const separator = decoded.indexOf(':');
    if (separator < 1) return {};
    const user = decoded.slice(0, separator);
    const credential = decoded.slice(separator + 1);
    const fingerprint = credentialFingerprint(credential);
    const match = [...digestByDevice].find(([, value]) => value.user === user && value.fingerprint === fingerprint);
    return { deviceId: match?.[0] ?? null, credential };
  }

  function delay(fn, ms) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      fn();
    }, ms);
    timers.add(timer);
  }

  function handleFault(fault, response) {
    switch (fault.kind) {
      case 'reset':
        response.destroy();
        return true;
      case 'delay':
        delay(() => {
          if (!response.destroyed) send(response, 504);
        }, fault.ms ?? 500);
        return true;
      case '5xx':
        send(response, 503);
        return true;
      case 'truncate':
        response.writeHead(200, { 'Content-Length': 8 });
        response.write('x');
        delay(() => response.destroy(), 15);
        return true;
      case 'oversize':
        response.writeHead(200, { 'Content-Type': 'application/octet-stream' });
        response.write(Buffer.alloc(fault.bytes ?? 1024, 'x'));
        response.end(Buffer.alloc(fault.bytes ?? 1024, 'y'));
        return true;
      case 'redirect':
        send(response, 302, undefined, { Location: fault.location ?? '/dav/forbidden-redirect' });
        return true;
      case 'reply':
        send(response, fault.status ?? 200, Buffer.from(fault.body ?? ''), fault.headers ?? {});
        return true;
      default:
        return false;
    }
  }

  async function handle(request, response) {
    const method = request.method;
    const wirePath = request.url;
    const path = readPath(wirePath);
    const context = authenticate(request.headers.authorization);
    const row = {
      method, path, wirePath, deviceId: context.deviceId ?? null,
      hasBasicAuth: Boolean(request.headers.authorization?.startsWith('Basic ')),
      depth: request.headers.depth,
      ifMatch: request.headers['if-match'], ifNoneMatch: request.headers['if-none-match'],
      userAgent: request.headers['user-agent'], cookie: Boolean(request.headers.cookie), expect: Boolean(request.headers.expect),
    };
    audit.push(row);
    const body = await readBody(request);
    const queued = faults.findIndex((fault) =>
      (!fault.method || fault.method === method) && (!fault.path || fault.path === path));
    const fault = queued >= 0 ? faults.splice(queued, 1)[0] : faultFor?.({ method, path, index: audit.length });
    if (fault && handleFault(fault, response)) {
      row.fault = fault.kind;
      return;
    }
    let result;
    switch (method) {
      case 'GET':
        result = mock.get(path, context);
        break;
      case 'PUT':
        result = mock.put(path, body, { ifMatch: row.ifMatch, ifNoneMatch: row.ifNoneMatch }, context);
        break;
      case 'MKCOL':
        result = mock.mkcol(path, context);
        break;
      case 'PROPFIND':
        result = mock.propfind(path, Number(row.depth), context);
        if (result.status === 207) {
          send(response, 207, multistatus(path, result, mock), { 'Content-Type': 'application/xml; charset=utf-8' });
          row.status = 207;
          return;
        }
        break;
      case 'DELETE':
        result = mock.delete(path, context);
        break;
      default:
        result = { status: 405 };
    }
    row.status = result.status;
    send(response, result.status, result.bytes, result.etag ? { ETag: result.etag } : {});
  }

  const server = createServer((request, response) => {
    handle(request, response).catch(() => {
      if (!response.headersSent && !response.destroyed) send(response, 400);
      else response.destroy();
    });
  });
  server.on('connection', (socket) => {
    connections.push({ localAddress: socket.localAddress, remoteAddress: socket.remoteAddress });
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  return Object.freeze({
    baseUrl: 'http://127.0.0.1:' + server.address().port + '/dav/',
    mock,
    setDevice,
    enqueue(fault) { faults.push(fault); },
    requests() { return audit.map((row) => ({ ...row })); },
    connections() { return connections.map((record) => ({ ...record })); },
    async close() {
      for (const timer of timers) clearTimeout(timer);
      const closed = new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      for (const socket of sockets) socket.destroy();
      await closed;
    },
  });
}
