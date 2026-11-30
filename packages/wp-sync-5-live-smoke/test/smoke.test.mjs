import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import { dryWorld, DRY_ENV, HEAD, VAULT, USER, PASSWORD } from '../support/dry-run.mjs';
import { checkGate } from '../src/gate.mjs';
import { createBudget } from '../src/budget.mjs';
import { createTrace, summarizeSteps } from '../src/trace.mjs';
import { countLeaks } from '../scripts/scan-smoke-output.mjs';

assertPlatformEgressPrecondition();

async function world(t, options) {
  const value = await dryWorld(options);
  t.after(() => value.server.close());
  return value;
}

test('S5-01 approval, checkout and credential rules refuse before a connection', { timeout: 5000 }, async (t) => {
  const { server, run, vaults } = await world(t);
  const rejected = [
    [{ dryEnvironment: { ...DRY_ENV, LMS_LIVE_APPROVAL_ID: '' } }, 'GATE_APPROVAL'],
    [{ dryEnvironment: { ...DRY_ENV, LMS_LIVE_APPROVAL_ID: 'invalid' } }, 'GATE_APPROVAL'],
    [{ head: '0' + HEAD.slice(1) }, 'GATE_HEAD'],
    [{ clean: false }, 'GATE_DIRTY'],
    [{ baseUrl: 'http://127.0.0.2:1/dav/' }, 'GATE_ORIGIN'],
    [{ baseUrl: 'https://dav.jianguoyun.com/dav/' }, 'GATE_ORIGIN'],
    [{ vaultId: 'smoke-invalid' }, 'GATE_VAULT'],
    [{ dryEnvironment: { ...DRY_ENV, LMS_WEBDAV_USER: '' } }, 'GATE_CREDENTIALS'],
    [{ dryEnvironment: { ...DRY_ENV, LMS_WEBDAV_PASSWORD: '' } }, 'GATE_CREDENTIALS'],
  ];
  for (const [override, code] of rejected) {
    await assert.rejects(run(override), { code }, 'S5_GATE_' + code);
    assert.deepEqual(server.connections(), []);
  }
  vaults.add(VAULT);
  await assert.rejects(run(), { code: 'GATE_VAULT_REUSED' }, 'S5_VAULT_REPLAY_REFUSED');
  assert.equal(server.connections().length, 0);
});

test('S5-02 delayed loopback dry run is GO and traces exact shape without secrets', { timeout: 8000 }, async (t) => {
  const { run, server, sleeps } = await world(t);
  const result = await run({
    beforeStep(step) {
      if (step === 'S3') {
        const href = '/dav/LMS/' + VAULT + '/devices/';
        server.enqueue({ method: 'PROPFIND', kind: 'reply', status: 207, body:
          '<D:multistatus xmlns:D="DAV:"><D:response><D:href>' + href +
          '</D:href><D:propstat><D:prop><D:resourcetype><D:collection/></D:resourcetype></D:prop>' +
          '<D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response></D:multistatus>' });
      }
    },
  });
  assert.equal(result.verdict, 'GO', JSON.stringify(result.steps));
  assert.equal(result.steps.length, 8);
  assert.ok(result.steps.every((row) => row.status === 'PASS'));
  assert.ok(sleeps.length >= 1 && sleeps[0] === 100);
  assert.ok(result.trace.length > 0);
  assert.equal(result.trace.length, result.budget.requests);
  assert.equal(server.requests().length, result.budget.requests);
  assert.ok(result.budget.uploadBytes > 0);
  for (const [index, row] of result.trace.entries()) {
    assert.deepEqual(Object.keys(row), ['seq', 'device', 'method', 'pathTemplate', 'status', 'ms', 'step'], 'S5_TRACE_SHAPE');
    assert.equal(row.seq, index + 1);
    assert.ok(row.pathTemplate.includes('<vault>') || row.pathTemplate === '/LMS');
    assert.ok(!row.pathTemplate.includes(VAULT));
    assert.ok(['A', 'B'].includes(row.device));
  }
  const output = JSON.stringify(result);
  assert.deepEqual(countLeaks(output, USER, PASSWORD), { raw: 0, urlEncoded: 0, base64: 0 }, 'S5_TRACE_SECRET_FREE');
  assert.doesNotMatch(output, /Markdown|owner_smoke_test/);
  assert.equal(server.mock.deleteAttempts, 0);
  assert.ok(result.trace.every((row) => row.method !== 'DELETE'));
  assert.ok(server.connections().every(({ remoteAddress }) => remoteAddress === '127.0.0.1'));
  console.log('S5_DRY_RUN=GO steps=8 requests=' + result.budget.requests + ' uploadBytes=' + result.budget.uploadBytes + ' zeroDelete=true');
});

test('S5-03 interrupted/non-complete run is PARTIAL', { timeout: 5000 }, async (t) => {
  const { run } = await world(t);
  const result = await run({ beforeStep(step) { if (step === 'S1') throw new Error(PASSWORD); } });
  assert.equal(result.verdict, 'PARTIAL');
  assert.equal(result.steps[1].reason, 'SCENARIO_INTERRUPTED');
  assert.equal(result.steps[2].status, 'NOT_REACHED');
  assert.doesNotMatch(JSON.stringify(result), new RegExp(PASSWORD));
  assert.equal(summarizeSteps([{ step: 'S0', status: 'PASS' }]), 'PARTIAL');
});

test('S5-03 a 120-second visibility timeout is INCONCLUSIVE', { timeout: 8000 }, async (t) => {
  const { run, sleeps } = await world(t);
  const result = await run({ beforeStep(step, { devices }) {
    if (step === 'S3') devices[1].notes.read = () => ({ exists: false });
  } });
  assert.equal(result.verdict, 'INCONCLUSIVE', 'S5_TIMEOUT_NOT_GO');
  assert.equal(result.steps[3].reason, 'VISIBILITY_TIMEOUT');
  assert.equal(sleeps.reduce((total, value) => total + value, 0), 120_000);
  assert.ok(sleeps.every((value) => value <= 2000));
});

test('S5-03 reset storm is INCONCLUSIVE with no second bootstrap', { timeout: 5000 }, async (t) => {
  const { server, run } = await world(t);
  for (let index = 0; index < 10; index += 1) server.enqueue({ kind: 'reset' });
  const result = await run();
  assert.equal(result.verdict, 'INCONCLUSIVE');
  assert.equal(result.steps[0].reason, 'RESET');
  assert.equal(server.requests().length, 1);
});

for (const [step, reason] of [
  ['S3', 'NOTE_BYTES_DIFFER'],
  ['S5', 'CONFLICT_NOT_SHARED'],
  ['S7', 'NOTE_DID_NOT_CONVERGE'],
]) {
  test('S5-03 semantic failure ' + step + ' is NO-GO', { timeout: 5000 }, async (t) => {
    const { run } = await world(t);
    const result = await run({ visibilityMs: 100, beforeStep(current, { devices }) {
      if (current !== step) return;
      const notes = devices[1].notes;
      const read = notes.read.bind(notes);
      notes.read = (tuple) => {
        const actual = read(tuple);
        if (!actual.exists) return actual;
        if (step === 'S3') {
          const name = Object.keys(actual.fields)[0];
          return { ...actual, fields: { ...actual.fields, [name]: 'unexpected bytes' } };
        }
        if (step === 'S5') return { ...actual, versions: [] };
        return { ...actual, revision: 'different-revision' };
      };
    } });
    assert.equal(result.verdict, 'NO-GO', 'S5_SEMANTIC_' + step);
    assert.equal(result.steps[Number(step.slice(1))].reason, reason, 'S5_SEMANTIC_' + step);
  });
}

test('S5-04 caps stop before the next request and reserve upload bytes exactly', { timeout: 5000 }, async (t) => {
  const { run, server } = await world(t);
  const result = await run({ limits: { requests: 3 } });
  assert.equal(result.verdict, 'INCONCLUSIVE');
  assert.equal(result.steps[0].reason, 'BUDGET_REQUESTS', 'S5_REQUEST_CAP');
  assert.equal(result.budget.requests, 3, 'S5_REQUEST_CAP');
  assert.equal(server.requests().length, 3);

  let elapsed = 0;
  const budget = createBudget({ clock: () => elapsed, limits: { uploadBytes: 10 } });
  assert.equal(budget.authorize(6).seq, 1);
  assert.equal(budget.authorize(4).seq, 2);
  assert.throws(() => budget.authorize(1), { code: 'BUDGET_UPLOAD' });
  assert.equal(budget.snapshot().requests, 2);
  assert.equal(budget.snapshot().uploadBytes, 10);

  const timer = createBudget({ clock: () => elapsed, limits: { elapsedMs: 10 } });
  assert.equal(timer.authorize(0).time, 10);
  elapsed = 10;
  assert.throws(() => timer.authorize(0), { code: 'BUDGET_TIME' });
  assert.equal(timer.snapshot().requests, 1);
});

test('S5-06 trace rejects DELETE and strips arbitrary keys', () => {
  const trace = createTrace('/LMS/' + VAULT);
  const row = { seq: 1, device: 'A', method: 'GET', path: '/LMS/' + VAULT, status: 200, ms: 1, step: 'S3' };
  assert.throws(() => trace.add({ ...row, method: 'DELETE' }));
  trace.add({ ...row, user: USER, header: PASSWORD });
  const result = JSON.stringify(trace.records());
  assert.deepEqual(countLeaks(result, USER, PASSWORD), { raw: 0, urlEncoded: 0, base64: 0 }, 'S5_TRACE_ALLOWLIST');
});

test('S5-01 live origin is exact and checked without HTTP', async (t) => {
  const { server } = await world(t);
  const saved = Object.fromEntries(Object.keys(DRY_ENV).map((key) => [key, process.env[key]]));
  Object.assign(process.env, DRY_ENV);
  try {
    const input = { head: HEAD, clean: true, vaultId: VAULT, claimVault: () => true };
    for (const baseUrl of [server.baseUrl, 'https://dav.jianguoyun.com/dav/?', 'https://other.invalid/dav/']) {
      assert.throws(() => checkGate({ ...input, baseUrl }), { code: 'GATE_ORIGIN' }, 'S5_LIVE_ORIGIN_REFUSED');
    }
    assert.equal(checkGate({ ...input, baseUrl: 'https://dav.jianguoyun.com/dav/' }).dryRun, false);
    assert.deepEqual(server.connections(), []);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('S5-01 a remote collision stops after MKCOL without touching vault contents', { timeout: 5000 }, async (t) => {
  const { server, run } = await world(t);
  server.mock.seedCollection('/LMS/' + VAULT);
  const result = await run();
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.steps[0].reason, 'VAULT_ALREADY_EXISTS');
  assert.deepEqual(server.requests().map(({ method, path }) => [method, path]), [
    ['MKCOL', '/LMS'], ['MKCOL', '/LMS/' + VAULT],
  ]);
});

test('S5-04 a transport refusal before connection does not consume a request', { timeout: 5000 }, async (t) => {
  const { server, run } = await world(t);
  server.enqueue({ kind: 'reply', status: 409, method: 'MKCOL', path: '/LMS' });
  const result = await run();
  assert.equal(result.verdict, 'PARTIAL');
  assert.equal(result.budget.requests, 1);
  assert.equal(result.trace.length, server.requests().length);
});
