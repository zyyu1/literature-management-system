// P1-17 - R5 live preconditions: parent PROPFIND and run-directory MKCOL stop immediately on a
// non-auth precondition failure (404/409), while expected unauthenticated 401s and local/mock runs keep
// their existing behavior. Stub transport only; no socket.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  runProbe, loadPlanFile, loadExamplePlan, CANARY, CREDENTIAL_ENV_NAME,
} from '../support/harness.mjs';
import { LIVE_USER_ENV } from '../src/plan.mjs';

const LIVE_PLAN_URL = new URL('../plans/live-nutstore-plan.json', import.meta.url);
const GOOD_APPROVAL = 'P0STORE-ACCESS-02-20261127-ABCD';
const GOOD_USER = 'probe-user@example.invalid';
const GOOD_RUNTIME = { version: 'v22.23.5', arch: 'x64' };

function livePlan() {
  return loadPlanFile(LIVE_PLAN_URL);
}

function envWithSecret() {
  return { [LIVE_USER_ENV]: GOOD_USER, [CREDENTIAL_ENV_NAME]: CANARY };
}

function response(status, headers = {}, body = Buffer.alloc(0)) {
  return {
    status, headers, body, aborted: false, redirect: false, error: null, durationMs: 1,
  };
}

function authHeaderOf(options) {
  return options.headers && (options.headers.Authorization || options.headers.authorization);
}

function record(seen, options) {
  seen.push({
    method: options.method,
    path: options.path,
    authenticated: authHeaderOf(options) !== undefined,
  });
}

function parentStatus(options, authenticatedStatus) {
  if (options.method === 'OPTIONS') return 401;
  if (options.method === 'PROPFIND' && (options.path === '/dav/LMS-P0STORE/' || options.path === '/LMS-P0STORE/')) {
    return authHeaderOf(options) === undefined ? 401 : authenticatedStatus;
  }
  return null;
}

async function runLive(transport) {
  return runProbe({
    plan: livePlan(),
    live: true,
    accessApprovalId: GOOD_APPROVAL,
    env: envWithSecret(),
    runtime: GOOD_RUNTIME,
    transport,
    allowTestHooks: true,
  });
}

test('P1-17 V-01 parent authenticated PROPFIND 404 stops with PRECONDITION_PARENT_MISSING@L0', async () => {
  const seen = [];
  const transport = async (options) => {
    record(seen, options);
    const parent = parentStatus(options, 404);
    if (parent !== null) return response(parent, parent === 404 ? {} : {});
    return response(500, {});
  };
  const result = await runLive(transport);
  assert.equal(result.refused, false);
  assert.equal(seen.length, 3, 'two unauthenticated 401s + authenticated 404, and no MKCOL');
  assert.deepEqual(seen.map((call) => call.authenticated), [false, false, true]);
  assert.equal(seen.some((call) => call.method === 'MKCOL'), false);
  assert.equal(result.verdict, 'INCONCLUSIVE');
  assert.equal(result.stop.rule, 'PRECONDITION_PARENT_MISSING');
  assert.equal(result.stop.step, 'L0');
  assert.equal(result.reasons[0], 'STOP_PRECONDITION_PARENT_MISSING@L0');
  assert.equal(result.cleanup.length, 0);
  assert.equal(result.gateStats.egress, 3);
  assert.equal(result.trace.filter((event) => event.type === 'request').length, 3);
  assert.equal(result.trace.some((event) => event.type === 'cleanup'), false);
});

test('P1-17 V-02 parent 207 and MKCOL 409 stops with PRECONDITION_RUN_DIR@L1 before PUT', async () => {
  const seen = [];
  const transport = async (options) => {
    record(seen, options);
    const parent = parentStatus(options, 207);
    if (parent !== null) return response(parent, parent === 207 ? { dav: '1,2' } : {});
    if (options.method === 'MKCOL') return response(409, {});
    return response(500, {});
  };
  const result = await runLive(transport);
  assert.equal(result.refused, false);
  assert.equal(seen.length, 4, 'L0 three calls + one failed MKCOL');
  assert.deepEqual(seen.map((call) => call.authenticated), [false, false, true, true]);
  assert.equal(seen.some((call) => call.method === 'PUT'), false);
  assert.equal(result.verdict, 'INCONCLUSIVE');
  assert.equal(result.stop.rule, 'PRECONDITION_RUN_DIR');
  assert.equal(result.stop.step, 'L1');
  assert.equal(result.reasons[0], 'STOP_PRECONDITION_RUN_DIR@L1');
  assert.equal(result.cleanup.length, 0);
  assert.equal(result.gateStats.egress, 4);
  assert.equal(result.trace.filter((event) => event.type === 'request').length, 4);
  assert.equal(result.trace.some((event) => event.type === 'cleanup'), false);
});

test('P1-17 V-03 parent 207 and MKCOL 201 continue to the L1 PROPFIND and beyond, with no precondition STOP', async () => {
  const seen = [];
  const transport = async (options) => {
    record(seen, options);
    const parent = parentStatus(options, 207);
    if (parent !== null) return response(parent, parent === 207 ? { dav: '1,2' } : {});
    if (options.method === 'MKCOL') return response(201, {});
    if (options.method === 'PROPFIND') return response(207, { dav: '1,2' });
    if (options.method === 'PUT') return response(429, {});
    return response(500, {});
  };
  const result = await runLive(transport);
  assert.equal(result.refused, false);
  assert.equal(result.steps.find((step) => step.step === 'L0').status, 'PASS');
  assert.equal(seen.some((call) => call.method === 'MKCOL'), true);
  assert.equal(seen.filter((call) => call.method === 'PROPFIND').length, 3, 'two L0 + one L1 PROPFIND');
  assert.equal(seen.some((call) => call.method === 'PUT'), true);
  assert.notEqual(result.stop && result.stop.rule, 'PRECONDITION_PARENT_MISSING');
  assert.notEqual(result.stop && result.stop.rule, 'PRECONDITION_RUN_DIR');
  assert.equal(result.reasons.some((reason) => reason.startsWith('STOP_PRECONDITION_')), false);
});

test('P1-17 V-04 an authenticated parent 401 keeps R4.1 UNEXPECTED_401, not the new precondition rule', async () => {
  const seen = [];
  const transport = async (options) => {
    record(seen, options);
    const parent = parentStatus(options, 401);
    if (parent !== null) return response(parent, {});
    return response(500, {});
  };
  const result = await runLive(transport);
  assert.equal(result.refused, false);
  assert.equal(seen.length, 3);
  assert.deepEqual(seen.map((call) => call.authenticated), [false, false, true]);
  assert.equal(result.verdict, 'INCONCLUSIVE');
  assert.equal(result.stop.rule, 'UNEXPECTED_401');
  assert.equal(result.stop.step, 'L0');
  assert.equal(result.reasons[0], 'STOP_UNEXPECTED_401@L0');
  assert.notEqual(result.stop.rule, 'PRECONDITION_PARENT_MISSING');
  assert.equal(result.cleanup.length, 0);
});

test('P1-17 V-05 local/mock parent 404 and MKCOL 409 keep the existing non-precondition behavior', async () => {
  const seen = [];
  const transport = async (options) => {
    record(seen, options);
    const parent = parentStatus(options, 404);
    if (parent !== null) return response(parent, parent === 404 ? {} : {});
    if (options.method === 'MKCOL') return response(409, {});
    if (options.method === 'PROPFIND') return response(207, { dav: '1,2' });
    if (options.method === 'PUT') return response(429, {});
    return response(500, {});
  };
  const result = await runProbe({
    plan: loadExamplePlan(),
    env: { [CREDENTIAL_ENV_NAME]: CANARY },
    transport,
    allowTestHooks: true,
  });
  assert.equal(result.refused, false);
  assert.equal(result.mode, 'local-mock');
  assert.equal(seen.some((call) => call.method === 'MKCOL'), true);
  assert.equal(seen.some((call) => call.method === 'PUT'), true);
  assert.notEqual(result.stop && result.stop.rule, 'PRECONDITION_PARENT_MISSING');
  assert.notEqual(result.stop && result.stop.rule, 'PRECONDITION_RUN_DIR');
  assert.equal(result.reasons.some((reason) => reason.startsWith('STOP_PRECONDITION_')), false);
});
