import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import { call } from '../../ui-02-sandbox/support/http-client.mjs';
import { createProjectsGateway } from '../src/gateway.mjs';
import { startProjectsHome } from '../src/home.mjs';

assertPlatformEgressPrecondition();

test('U4-05 gateway enforces loopback, Host, Origin, metadata, whitelist, CSP and no-store', async (t) => {
  await assert.rejects(createProjectsGateway({ host: '0.0.0.0' }), /requires 127/);
  const home = await startProjectsHome();
  t.after(home.close);
  const origin = home.origin;
  assert.equal(home.gateway.address.address, '127.0.0.1');
  assert.equal((await call(origin, '/', { headers: { Host: 'foreign.invalid' } })).status, 421);
  for (const path of ['/', '/app.mjs', '/styles.css', '/page-strings.mjs', '/project-model.mjs']) {
    const response = await call(origin, path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers['content-security-policy'], /default-src 'self'/);
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.equal(response.headers['x-content-type-options'], 'nosniff');
  }
  for (const path of ['/%2e%2e/app.mjs', '/api%2fv1/projects', '/api/v1/projects?bad=1']) {
    assert.ok([400, 404].includes((await call(origin, path)).status), path);
  }
  const same = { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' };
  assert.equal((await call(origin, '/api/v1/projects', { method: 'POST', headers: { ...same, Origin: 'null' }, body: '{}' })).status, 403);
  assert.equal((await call(origin, '/api/v1/projects', { method: 'POST', headers: { Origin: origin }, body: '{}' })).status, 403);
  assert.equal((await call(origin, '/api/v1/projects/project_synth_alpha', { method: 'DELETE', headers: same, body: '{}' })).status, 404);
  assert.equal((await call(origin, '/api/v1/projects', { method: 'POST', headers: same, body: 'x'.repeat(65_537) })).status, 413);
  const list = await call(origin, '/api/v1/projects?state=all');
  assert.equal(list.status, 200);
  assert.equal(list.json().projects.length, 3);
  assert.ok(home.gateway.logs().every((row) => Object.keys(row).sort().join(',') === 'route,status'));
  assert.doesNotMatch(JSON.stringify(home.gateway.logs()), /session|csrf|cookie/i);
});

test('U4-05 dev CLI prints exactly one loopback URL and no secret', async () => {
  const child = spawn(process.execPath, [new URL('../scripts/dev-home.mjs', import.meta.url).pathname], {
    cwd: new URL('../../../', import.meta.url).pathname, env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('CLI did not print a URL')), 5000);
    const check = () => {
      if (/^http:\/\/127\.0\.0\.1:\d+\/\s*$/m.test(stdout)) {
        clearTimeout(timeout);
        child.kill('SIGTERM');
        resolve();
      }
    };
    child.stdout.on('data', check);
    child.once('error', reject);
  });
  await new Promise((resolve) => child.once('exit', resolve));
  assert.equal(stdout.trim().split(/\r?\n/).length, 1);
  assert.match(stdout.trim(), /^http:\/\/127\.0\.0\.1:\d+\/$/);
  assert.equal(stderr, '');
  assert.doesNotMatch(stdout, /session|csrf|secret|token/i);
});
