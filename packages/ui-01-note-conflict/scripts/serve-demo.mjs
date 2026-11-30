import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = '127.0.0.1';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CSP = "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'";
const TYPE = new Map([['.html', 'text/html; charset=utf-8'], ['.mjs', 'text/javascript; charset=utf-8'], ['.css', 'text/css; charset=utf-8']]);

function requestPath(raw) {
  if (!raw?.startsWith('/') || raw.startsWith('//') || /[\\?#\x00]|%(?:25)*(?:2f|5c|00)/i.test(raw)) return null;
  let path;
  try { path = decodeURIComponent(raw); } catch { return null; }
  if (path.split('/').some((part) => part.startsWith('.'))) return null;
  if (path.endsWith('/')) path += 'index.html';
  if (!/^\/(?:demo|src)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:html|mjs|css)$/.test(path)) return null;
  return path.slice(1);
}

export async function startDemoServer({ port = 0 } = {}) {
  if (HOST !== '127.0.0.1' || !Number.isInteger(port) || port < 0 || port > 65_535) throw new RangeError('Invalid demo binding');
  const root = await realpath(ROOT);
  const server = createServer({ headersTimeout: 5000, requestTimeout: 10_000 }, async (request, response) => {
    const common = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
    const finish = (status, headers = {}, body) => {
      response.writeHead(status, { ...common, ...headers });
      response.end(body);
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') return finish(405, { Allow: 'GET, HEAD' });
    if (request.url === '/') return finish(302, { Location: '/demo/' });
    const path = requestPath(request.url);
    if (!path) return finish(404);
    try {
      const file = await realpath(resolve(root, path));
      const actual = relative(root, file);
      if (!(actual.startsWith('demo' + sep) || actual.startsWith('src' + sep))) return finish(404);
      if (!(await stat(file)).isFile()) return finish(404);
      const body = await readFile(file);
      const type = TYPE.get(path.slice(path.lastIndexOf('.')));
      return finish(200, { 'Content-Type': type, 'Content-Length': body.length }, request.method === 'HEAD' ? undefined : body);
    } catch { return finish(404); }
  });
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(port, HOST, () => { server.off('error', reject); done(); });
  });
  return { host: server.address().address, port: server.address().port,
    async close() {
      const closed = new Promise((done, reject) => server.close((error) => error ? reject(error) : done()));
      server.closeAllConnections();
      await closed;
    },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await startDemoServer({ port: process.argv[2] === undefined ? 0 : Number(process.argv[2]) });
  console.log('http://' + server.host + ':' + server.port + '/demo/');
}
