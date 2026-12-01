import { createMockNutstore } from '../../wp-sync-2-sync-cycle/src/mock-nutstore.mjs';
import { credentialFingerprint } from '../../wp-sync-2-sync-cycle/src/transport.mjs';
import { listenLoopback, readBytes } from '../support/http-server.mjs';

const escapeXml = (text) => text.replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);

function multistatus(path, entries, mock) {
  const describe = (name, folder) => {
    const href = ('/dav' + name).split('/').map(encodeURIComponent).join('/') + (folder ? '/' : '');
    return '<D:response><D:href>' + escapeXml(href) +
      '</D:href><D:propstat><D:prop><D:resourcetype>' + (folder ? '<D:collection/>' : '') +
      '</D:resourcetype></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';
  };
  return '<?xml version="1.0" encoding="UTF-8"?><D:multistatus xmlns:D="DAV:">' +
    describe(path, true) + entries.map((name) => {
      const child = path + '/' + name;
      return describe(child, mock.rawType(child) === 'collection');
    }).join('') + '</D:multistatus>';
}

function davPath(target) {
  if (!target.startsWith('/dav/') || /[?#]/.test(target)) return null;
  try {
    const parts = target.slice(5).split('/').map(decodeURIComponent);
    if (parts.some((part) => !part || part === '.' || part === '..' || /[/\\\x00]/.test(part))) return null;
    return '/' + parts.join('/');
  } catch {
    return null;
  }
}

export async function createSandboxWebdav({ host = '127.0.0.1', accounts } = {}) {
  if (host !== '127.0.0.1') throw new Error('WebDAV requires 127.0.0.1');
  const mock = createMockNutstore();
  const identities = new Map();
  for (const { id, user, secret } of accounts) {
    identities.set(user, { id, fingerprint: credentialFingerprint(secret) });
    mock.registerDevice(id, secret);
  }
  const revoked = new Set();
  const peers = [];
  let refusedDeletes = 0;

  async function handle(request, response) {
    const { method, headers } = request;
    if (method === 'DELETE') {
      refusedDeletes += 1;
      request.resume();
      return response.writeHead(405).end();
    }
    const path = davPath(request.url);
    if (!path) {
      request.resume();
      return response.writeHead(400).end();
    }
    const basic = /^Basic ([A-Za-z0-9+/]+={0,2})$/.exec(headers.authorization ?? '');
    const decoded = basic ? Buffer.from(basic[1], 'base64').toString('utf8') : '';
    const separator = decoded.indexOf(':');
    const account = identities.get(decoded.slice(0, separator));
    const credential = decoded.slice(separator + 1);
    if (!account || revoked.has(account.id) || credentialFingerprint(credential) !== account.fingerprint) {
      request.resume();
      return response.writeHead(401).end();
    }
    const context = { deviceId: account.id, credential };
    const body = await readBytes(request, 3 * 1024 * 1024);
    if (!body) {
      request.resume();
      return response.writeHead(413, { Connection: 'close' }).end();
    }
    let result;
    switch (method) {
      case 'GET':
        result = mock.get(path, context);
        break;
      case 'PUT':
        result = mock.put(path, body, { ifMatch: headers['if-match'], ifNoneMatch: headers['if-none-match'] }, context);
        break;
      case 'MKCOL':
        result = mock.mkcol(path, context);
        break;
      case 'PROPFIND':
        result = mock.propfind(path, Number(headers.depth), context);
        if (result.status === 207) {
          return response.writeHead(207, { 'Content-Type': 'application/xml; charset=utf-8' })
            .end(multistatus(path, result.entries, mock));
        }
        break;
      default:
        result = { status: 405 };
    }
    response.writeHead(result.status, result.etag ? { ETag: result.etag } : {}).end(result.bytes);
  }

  const listener = await listenLoopback(host, 0, handle, (socket) => {
    peers.push({ local: socket.localAddress, remote: socket.remoteAddress });
  });
  return Object.freeze({
    baseUrl: 'http://127.0.0.1:' + listener.address.port + '/dav/',
    address: listener.address,
    close: listener.close,
    setRevoked(id, value) { if (value) revoked.add(id); else revoked.delete(id); },
    connections() { return peers.map((peer) => ({ ...peer })); },
    refusedDeletes() { return refusedDeletes; },
  });
}
