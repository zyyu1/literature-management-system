import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { run } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

const L = 'web/page-strings.mjs';
const G = 'src/gateway.mjs';
const S = 'src/sandbox.mjs';
const W = 'src/sandbox-webdav.mjs';
const gateway = 'U2-01 gateway Host';
const upstream = 'U2-01 upstream receives';
const webdav = 'U2-01 WebDAV bind';
const e2e = 'U2-02 real timer';
const mutants = [
  ['default-en', L, "value === 'en' ? 'en' : 'zh-CN'", "value === 'en' ? 'en' : 'en'", 'U3-03 default'],
  ['storage-failure', L, "return 'zh-CN';", "throw new Error('Storage unavailable');", 'U3-03 default'],
  ['missing-page-key', L, "title: 'UI-2 同步沙盒',", "", 'U3-01 strings'],
  ['dialog-not-reconfigured', L, 'if (model) dialog.configure', 'if (false) dialog.configure', 'U3-04 real gateway'],

  ['caller-cookie', G, 'const headers = { Cookie: COOKIE_NAME', 'const headers = { Cookie: input.cookie ?? COOKIE_NAME', upstream],
  ['skip-host', G, 'if (headers.host !== authority)', 'if (false)', gateway],
  ['skip-origin', G, "headers.origin !== origin || headers['sec-fetch-site']", "false || headers['sec-fetch-site']", gateway],
  ['skip-metadata', G, "headers.origin !== origin || headers['sec-fetch-site'] !== 'same-origin'", 'headers.origin !== origin', gateway],
  ['allow-export', G, 'switch (method +', "if (method === 'GET' && path.endsWith('/export')) return '/api/v1/export';\n  switch (method +", gateway],
  ['gateway-wildcard', G, 'listenLoopback(host, port, handle)', "listenLoopback('0.0.0.0', port, handle)", gateway],
  ['trust-nonloopback-upstream', G, "upstream?.address !== '127.0.0.1' ||", 'false ||', upstream],
  ['omit-csp', G, "'Content-Security-Policy': \"default-src 'self'\",", '', gateway],
  ['disable-timer', S, '      engine.startTimer();\n    }', '      // Timer disabled by mutation.\n    }', e2e],
  ['dev-bypasses-check', G, "method !== 'GET' && (headers.origin", "method !== 'GET' && !path.startsWith('/dev/') && (headers.origin", gateway],
  ['resolve-omits-based-on', G, 'const result = await fetch(upstreamOrigin + path, {',
    "if (path.endsWith('/resolve')) {\n      const { basedOn, ...remaining } = JSON.parse(body.toString('utf8'));\n      body = Buffer.from(JSON.stringify(remaining));\n    }\n    const result = await fetch(upstreamOrigin + path, {", e2e],
  ['webdav-wildcard', W, 'listenLoopback(host, 0, handle', "listenLoopback('0.0.0.0', 0, handle", webdav],
  ['skip-transport-self-check', S, 'if (baseUrl !== webdav.baseUrl)', 'if (false)', webdav],
  ['remote-delete-allowed', W, "if (method === 'DELETE')", 'if (false)', webdav],
];

assertPlatformEgressPrecondition();
const pkg = new URL('../', import.meta.url);

if (isMainThread) {
  for (const [name, file, before, after, label] of mutants) {
    const target = new URL(file, pkg);
    const original = readFileSync(target, 'utf8');
    assert.ok(original.includes(before), name + ' edit must match');
    const source = original.replace(before, () => after);
    const fileName = label.startsWith('U3-') ? 'language.test.mjs' : label.startsWith('U2-02') ? 'sandbox.test.mjs' : 'gateway.test.mjs';
    const result = await new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), {
        workerData: { target: target.href, source, label, fileName, enforceLoopback: name.endsWith('wildcard') },
      });
      const timeout = setTimeout(() => {
        void worker.terminate();
        reject(new Error(name + ' timed out'));
      }, 12_000);
      let result;
      worker.on('message', (message) => { result = message; });
      worker.once('error', (error) => { clearTimeout(timeout); reject(error); });
      worker.once('exit', (code) => {
        clearTimeout(timeout);
        if (code !== 0 || !result) reject(new Error(name + ' did not report a test result'));
        else resolve(result);
      });
    });
    const detected = result.find((failure) => failure.name.startsWith(label));
    assert.ok(detected, name + ' did not fail its targeted test: ' + JSON.stringify(result));
    assert.match(detected.reason, /AssertionError|Mutation refused a non-loopback listen/, name + ' failure reason');
    const patch = createHash('sha256').update(JSON.stringify({ file, before, after })).digest('hex');
    console.log('MUTANT=KILLED ' + name + ' patchSha256=' + patch + ' test=' + detected.name);
  }
  console.log('MUTATION_SUMMARY killed=' + mutants.length + '/' + mutants.length);
} else {
  const { target, source, label, fileName, enforceLoopback } = workerData;
  const socketSupport = new URL('support/http-server.mjs', pkg).href;
  registerHooks({
    load(url, context, next) {
      if (url === target) return { format: 'module', source, shortCircuit: true };
      if (enforceLoopback && url === socketSupport) {
        const original = readFileSync(new URL(url), 'utf8');
        const guarded = original.replace('  const server = createServer', "  if (host !== '127.0.0.1') throw new Error('Mutation refused a non-loopback listen');\n  const server = createServer");
        return { format: 'module', source: guarded, shortCircuit: true };
      }
      return next(url, context);
    },
  });
  const result = [];
  for await (const event of run({
    files: [new URL('test/' + fileName, pkg).pathname],
    isolation: 'none', concurrency: 1, testNamePatterns: [new RegExp('^' + label)],
  })) {
    if (event.type === 'test:fail') result.push({ name: event.data.name, reason: String(event.data.details.error.cause) });
  }
  parentPort.postMessage(result);
}
