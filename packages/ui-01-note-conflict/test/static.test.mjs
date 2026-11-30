import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { createRawClient } from '../../wp-04-research-notes-r1/support/harness.mjs';
import { startDemoServer } from '../scripts/serve-demo.mjs';
import { checkImports } from '../scripts/import-audit.mjs';
import en from '../src/i18n/en.mjs';
import zh from '../src/i18n/zh-CN.mjs';

test('U1-07 both languages cover all keys and render through localized text', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  assert.ok(Object.values(en).every(Boolean) && Object.values(zh).every(Boolean));
  const components = readFileSync(new URL('../src/ui/components.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(components, /\btextContent\s*=\s*['"][^'"]{2,}/);
  const demo = readFileSync(new URL('../demo/index.html', import.meta.url), 'utf8');
  for (const [, body] of demo.matchAll(/<label>([\s\S]*?)<\/label>/g)) {
    assert.match(body, /<span id="[^"]+-label"><\/span><select id="[^"]+"><\/select>/);
  }
  assert.match(demo, /aria-labelledby="note-title"/);
  assert.match(components, /aria-labelledby.*conflict-title/);
  assert.match(components, /label.*strings\.manual.*for.*manual-merge/);
  assert.match(components, /element\('button', label,/);
});

test('U1-08 serves only loopback, with CSP and traversal refusal', { timeout: 5000 }, async (t) => {
  let server;
  await assert.doesNotReject(async () => { server = await startDemoServer(); }, 'U1_BIND_LOOPBACK');
  t.after(() => server.close());
  assert.equal(server.host, '127.0.0.1', 'U1_BIND_LOOPBACK');
  const client = createRawClient({ baseUrl: 'http://' + server.host + ':' + server.port });
  const demo = await client.request('GET', '/demo/');
  assert.equal(demo.status, 200);
  assert.match(demo.headers['content-security-policy'], /^default-src 'self'/);
  assert.match(demo.headers['content-type'], /^text\/html/);
  assert.equal((await client.request('GET', '/src/ui/styles.css')).status, 200);
  for (const path of ['/demo/../src/ui/styles.css', '/demo/%2e%2e/src/ui/styles.css', '/demo%2findex.html',
    '/demo/%252findex.html', '/demo/%5cindex.html', '/package.json', '/scripts/serve-demo.mjs']) {
    assert.equal((await client.request('GET', path)).status, 404, 'U1_TRAVERSAL');
  }
  assert.equal((await client.request('POST', '/demo/')).status, 405);
});

test('U1-09 import boundary, no external URLs and no HTML interpolation', () => {
  assert.deepEqual(checkImports(fileURLToPath(new URL('../', import.meta.url))), []);
  const components = readFileSync(new URL('../src/ui/components.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(components, /\b(?:innerHTML|outerHTML|insertAdjacentHTML)\b/);
});
