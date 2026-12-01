import { request } from 'node:http';

export function call(origin, path, { method = 'GET', headers = {}, body } = {}) {
  const requestHeaders = { ...headers };
  if (body !== undefined) requestHeaders['Content-Length'] = Buffer.byteLength(body);
  return new Promise((resolve, reject) => {
    const client = request(origin, { path, method, headers: requestHeaders, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, headers: res.headers, text,
          json: () => JSON.parse(text) });
      });
    });
    client.on('error', reject);
    client.setTimeout(3000, () => client.destroy(new Error('Local request timeout')));
    client.end(body);
  });
}
