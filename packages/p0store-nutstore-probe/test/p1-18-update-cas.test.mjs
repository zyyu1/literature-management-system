// P1-18 - R6 update-CAS supplementary probe: create-exclusivity waiver, read-after-write
// validators, cleanup with the read validator, and the Nutstore-like stub matrix. No socket.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  runProbe, loadPlanFile, readExamplePlanObject, validatePlan, PlanError,
  CANARY, CREDENTIAL_ENV_NAME,
} from '../support/harness.mjs';
import { LIVE_USER_ENV, LIVE_CREATE_WAIVER, LIVE_VALIDATOR_SOURCE } from '../src/plan.mjs';

const R6_PLAN_URL = new URL('../plans/live-nutstore-plan-r6.json', import.meta.url);
const OLD_LIVE_PLAN_URL = new URL('../plans/live-nutstore-plan.json', import.meta.url);
const GOOD_APPROVAL = 'P0STORE-ACCESS-02-20261127-ABCD';
const GOOD_USER = 'probe-user@example.invalid';
const GOOD_RUNTIME = { version: 'v22.23.5', arch: 'x64' };

const sha256Hex = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

function envWithSecret() {
  return { [LIVE_USER_ENV]: GOOD_USER, [CREDENTIAL_ENV_NAME]: CANARY };
}

function response(status, headers = {}, body = Buffer.alloc(0)) {
  return {
    status, headers, body, aborted: false, redirect: false, error: null, durationMs: 1,
  };
}

// Nutstore-like in-memory WebDAV stub:
// - ignores If-None-Match on PUT;
// - PUT has no ETag by default (W-07 adds one);
// - GET/HEAD/PROPFIND return a strong ETag that changes on each content change;
// - If-Match is enforced on PUT and DELETE unless the corresponding ignore flag is set.
function makeNutstoreStub(options = {}) {
  const files = new Map();
  const collections = new Set(['/dav/LMS-P0STORE/']);
  const stats = { guessed: false, corruptEtag: null, putEtagResponses: 0 };
  let version = 0;
  let corruptPending = false;

  function write(path, body) {
    version += 1;
    files.set(path, { body: Buffer.from(body), etag: `"v${version}"` });
  }

  function xmlEscape(value) {
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }

  function fileXml(path) {
    const file = files.get(path);
    return `<D:response><D:href>${xmlEscape(path)}</D:href><D:propstat><D:prop>`
      + `<D:resourcetype/><D:getetag>${xmlEscape(file.etag)}</D:getetag></D:prop>`
      + '<D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';
  }

  function directoryXml(path, depth) {
    let body = '<D:multistatus xmlns:D="DAV:">';
    body += `<D:response><D:href>${xmlEscape(path)}</D:href><D:propstat><D:prop>`
      + '<D:resourcetype><D:collection/></D:resourcetype>'
      + '<D:getlastmodified>Thu, 01 Jan 2026 00:00:00 GMT</D:getlastmodified>'
      + '</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';
    if (depth === '1') {
      for (const [filePath] of files) {
        if (filePath.startsWith(`${path}/`)) body += fileXml(filePath);
      }
    }
    return `${body}</D:multistatus>`;
  }

  async function transport(request) {
    const headers = request.headers || {};
    const path = request.path;
    const authenticated = Boolean(headers.Authorization);

    if (request.method === 'OPTIONS') return authenticated ? response(207, { dav: '1,2' }) : response(401);
    if (request.method === 'MKCOL') {
      collections.add(path);
      return response(201);
    }
    if (request.method === 'GET' || request.method === 'HEAD') {
      const file = files.get(path);
      if (!file) return response(404);
      let body = file.body;
      if (request.method === 'GET' && options.corruptRead && corruptPending) {
        body = Buffer.from('corrupt-read-after-write');
        stats.corruptEtag = file.etag;
        corruptPending = false;
      }
      return response(200, { etag: file.etag }, request.method === 'GET' ? body : Buffer.alloc(0));
    }
    if (request.method === 'DELETE') {
      const file = files.get(path);
      if (!file) return response(404);
      if (!options.ignoreDeleteIfMatch && headers['If-Match'] && headers['If-Match'] !== file.etag) {
        return response(412);
      }
      files.delete(path);
      return response(204);
    }
    if (request.method === 'PROPFIND') {
      if (path === '/dav/LMS-P0STORE/') return authenticated ? response(207, { dav: '1,2' }) : response(401);
      if (collections.has(path)) {
        return response(207, { dav: '1,2' }, Buffer.from(directoryXml(path, headers.Depth)));
      }
      const file = files.get(path);
      if (!file) return response(404);
      return response(207, { dav: '1,2' }, Buffer.from(`<D:multistatus xmlns:D="DAV:">${fileXml(path)}</D:multistatus>`));
    }
    if (request.method === 'PUT') {
      const body = request.body || Buffer.alloc(0);
      if (request.abortMode === 'before-body') {
        return {
          status: null, headers: {}, body: Buffer.alloc(0), aborted: true, redirect: false, error: null, durationMs: 1,
        };
      }
      if (path.includes('/missing-XFM/')) return response(409);
      if (headers['If-Match'] && stats.corruptEtag && headers['If-Match'] === stats.corruptEtag) {
        stats.guessed = true;
      }
      if (!options.ignorePutIfMatch && headers['If-Match']) {
        const current = files.get(path);
        if (!current || headers['If-Match'] !== current.etag) return response(412);
      }
      const existed = files.has(path);
      if (options.corruptRead && path.endsWith('/a-XFA.json') && !existed) corruptPending = true;
      write(path, body);
      if (request.abortMode === 'after-body') {
        return {
          status: null, headers: {}, body: Buffer.alloc(0), aborted: true, redirect: false, error: null, durationMs: 1,
        };
      }
      if (options.putEtag) {
        stats.putEtagResponses += 1;
        return response(existed ? 204 : 201, { etag: files.get(path).etag });
      }
      return response(existed ? 204 : 201, {});
    }
    return response(500);
  }

  return { transport, stats };
}

async function runPlan(plan, options = {}) {
  const stub = makeNutstoreStub(options);
  const result = await runProbe({
    plan,
    live: plan.mode === 'live',
    accessApprovalId: GOOD_APPROVAL,
    env: envWithSecret(),
    runtime: GOOD_RUNTIME,
    transport: stub.transport,
    allowTestHooks: true,
    simulateRace: true,
  });
  return { result, stats: stub.stats };
}

test('P1-18 W-01 Nutstore-like R6 run reaches L12 as PARTIAL with the two R6 anomalies and 86 normal / 6 cleanup', async () => {
  const { result } = await runPlan(loadPlanFile(R6_PLAN_URL));
  assert.equal(result.refused, false);
  assert.equal(result.verdict, 'PARTIAL');
  assert.equal(result.rule, 'PARTIAL_LIMITING_CONDITION');
  assert.equal(result.stop, null);
  assert.equal(result.reasons.includes('CREATE_EXCLUSIVITY_WAIVED@L2'), true, `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.reasons.some((reason) => reason.startsWith('VALIDATOR_FROM_READ@')), true,
    `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.reasons.some((reason) => reason.startsWith('NO_GO_')), false);
  assert.equal(result.steps.find((step) => step.step === 'L12').status, 'PASS');
  assert.equal(result.raceRounds.length, 5);
  assert.equal(result.budget.normal, 86);
  assert.equal(result.budget.cleanup, 6);
  assert.equal(result.budget.total, 92);
  assert.ok(result.budget.normal <= 88);
  assert.ok(result.budget.cleanup <= 12);
  assert.equal(result.cleanup.length, 6);
  assert.equal(result.gateStats.egress, 92);
});

test('P1-18 W-02 a stub that ignores If-Match on PUT yields NO_GO_STALE_WRITE_ACCEPTED', async () => {
  const { result } = await runPlan(loadPlanFile(R6_PLAN_URL), { ignorePutIfMatch: true });
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.rule, 'NO_GO_EVIDENCE');
  assert.equal(result.stop.rule, 'LOST_UPDATE');
  assert.equal(result.reasons.some((reason) => reason.startsWith('NO_GO_STALE_WRITE_ACCEPTED@')), true,
    `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.steps.find((step) => step.step === 'L5').status, 'FAIL');
});

test('P1-18 W-03 a stub that ignores If-Match on DELETE yields NO_GO_STALE_DELETE_ACCEPTED', async () => {
  const { result } = await runPlan(loadPlanFile(R6_PLAN_URL), { ignoreDeleteIfMatch: true });
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.rule, 'NO_GO_EVIDENCE');
  assert.equal(result.stop.rule, 'LOST_UPDATE');
  assert.equal(result.reasons.some((reason) => reason.startsWith('NO_GO_STALE_DELETE_ACCEPTED@')), true,
    `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.steps.find((step) => step.step === 'L7').status, 'FAIL');
});

test('P1-18 W-04 a mismatched read-after-write body adopts no validator and the run is INCONCLUSIVE', async () => {
  const { result, stats } = await runPlan(loadPlanFile(R6_PLAN_URL), { corruptRead: true });
  assert.equal(result.verdict, 'INCONCLUSIVE');
  assert.equal(result.stop, null);
  assert.notEqual(stats.corruptEtag, null);
  assert.equal(stats.guessed, false, 'no If-Match request may use a guessed ETag');
  assert.equal(result.steps.find((step) => step.step === 'L3').status, 'UNRESOLVABLE');
  assert.equal(result.steps.find((step) => step.step === 'L4').status, 'UNRESOLVABLE');
  assert.equal(result.steps.find((step) => step.step === 'L5').status, 'UNRESOLVABLE');
  assert.equal(result.steps.find((step) => step.step === 'L6').status, 'FAIL');
  assert.equal(result.reasons.some((reason) => reason.startsWith('VALIDATOR_FROM_READ')), false);
});

test('P1-18 W-05 the old live plan with the Nutstore-like stub remains NO-GO CREATE_OVERWRITE at L2', async () => {
  const { result } = await runPlan(loadPlanFile(OLD_LIVE_PLAN_URL));
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.rule, 'NO_GO_EVIDENCE');
  assert.equal(result.stop.rule, 'CREATE_OVERWRITE');
  assert.equal(result.stop.step, 'L2');
  assert.equal(result.reasons[0], 'NO_GO_CREATE_OVERWRITE@L2');
});

test('P1-18 W-06 the waiver keys are live-only and must appear together with the exact values', () => {
  const r6 = JSON.parse(JSON.stringify(loadPlanFile(R6_PLAN_URL)));
  const local = readExamplePlanObject();
  local.createExclusivity = LIVE_CREATE_WAIVER;
  local.validatorSource = LIVE_VALIDATOR_SOURCE;
  assert.throws(() => validatePlan(local), (error) => error instanceof PlanError && error.code === 'PLAN_REJECTED');

  const oneKey = JSON.parse(JSON.stringify(r6));
  delete oneKey.validatorSource;
  assert.throws(() => validatePlan(oneKey), (error) => error instanceof PlanError && error.code === 'PLAN_REJECTED');

  const wrongCreate = JSON.parse(JSON.stringify(r6));
  wrongCreate.createExclusivity = 'required';
  assert.throws(() => validatePlan(wrongCreate), (error) => error instanceof PlanError && error.code === 'PLAN_REJECTED');

  const wrongValidator = JSON.parse(JSON.stringify(r6));
  wrongValidator.validatorSource = 'head';
  assert.throws(() => validatePlan(wrongValidator), (error) => error instanceof PlanError && error.code === 'PLAN_REJECTED');

  assert.equal(validatePlan(r6).createExclusivity, LIVE_CREATE_WAIVER);
  assert.equal(loadPlanFile(OLD_LIVE_PLAN_URL).createExclusivity, undefined);
});

test('P1-18 W-07 a PUT ETag suppresses read-after-write and VALIDATOR_FROM_READ', async () => {
  const { result, stats } = await runPlan(loadPlanFile(R6_PLAN_URL), { putEtag: true });
  assert.equal(result.refused, false);
  assert.equal(result.verdict, 'PARTIAL');
  assert.equal(result.reasons.includes('CREATE_EXCLUSIVITY_WAIVED@L2'), true);
  assert.equal(result.reasons.some((reason) => reason.startsWith('VALIDATOR_FROM_READ')), false);
  assert.ok(stats.putEtagResponses > 0);
  assert.equal(result.steps.find((step) => step.step === 'L12').status, 'PASS');
  assert.equal(result.budget.normal, 80);
  assert.equal(result.budget.cleanup, 6);
});
