// P1-19 - R7 per-device single-writer probe (A115 §4, R7_PER_DEVICE_PROBE §2-§6).
//
// The R7 run is driven entirely through an in-memory, no-socket stub transport: N0-N7, the two
// writer traces merged into one main trace, the amended gate collection rules and all four verdicts.
// The R6/old-live regression reuses the same Nutstore-like stub as P1-18. Everything here is synthetic
// loopback data; no real host, credential or live request is involved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  runProbe, loadPlanFile, loadExamplePlan, loadSecret, createGate, makeGate,
  CANARY, CREDENTIAL_ENV_NAME,
} from '../support/harness.mjs';
import { LIVE_USER_ENV } from '../src/plan.mjs';
import { createTrace } from '../src/trace.mjs';

const R7_PLAN_URL = new URL('../plans/live-nutstore-plan-r7.json', import.meta.url);
const R6_PLAN_URL = new URL('../plans/live-nutstore-plan-r6.json', import.meta.url);
const OLD_LIVE_PLAN_URL = new URL('../plans/live-nutstore-plan.json', import.meta.url);
const GOOD_APPROVAL = 'P0STORE-ACCESS-02-20261127-ABCD';
const GOOD_USER = 'probe-user@example.invalid';
const GOOD_RUNTIME = { version: 'v22.23.5', arch: 'x64' };
const R7_STEP_IDS = ['N0', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7'];
const PER_DEVICE_ROOT = '/dav/LMS-P0STORE';

const sha256Hex = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

function envWithSecret() {
  return { [LIVE_USER_ENV]: GOOD_USER, [CREDENTIAL_ENV_NAME]: CANARY };
}

function response(status, headers = {}, body = Buffer.alloc(0)) {
  return {
    status, headers, body, aborted: false, redirect: false, error: null, durationMs: 1,
  };
}

function r7SegmentNames() {
  const plan = JSON.parse(fs.readFileSync(R7_PLAN_URL, 'utf8'));
  return new Map(plan.files.filter((file) => file.id.startsWith('SEG')).map((file) => [file.id, file.name]));
}

// Nutstore-like per-device stub:
//  * PUT carries no ETag; GET does;
//  * If-None-Match on PUT is ignored (Nutstore is known to ignore it - the R7 oracle must not need a
//    412 for the N1/N4 creates);
//  * If-Match is enforced on PUT and DELETE unless the corresponding ignore option is set;
//  * the ops listing is complete immediately unless `listingDelayMs` is set;
//  * collection DELETE succeeds only for an empty collection, so deepest-first cleanup is proven.
function makePerDeviceStub(options = {}) {
  const files = new Map();
  const collections = new Set([PER_DEVICE_ROOT]);
  const getCounts = new Map();
  const stats = {
    requests: 0,
    byMethod: {},
    creates: [],
    createRejections: 0,
    listings: 0,
  };
  let version = 0;
  let tornRemaining = 1;

  const normalize = (requestPath) => (requestPath.length > 1 && requestPath.endsWith('/')
    ? requestPath.slice(0, -1)
    : requestPath);
  const parentOf = (requestPath) => {
    const clean = normalize(requestPath);
    const index = clean.lastIndexOf('/');
    return index <= 0 ? '/' : clean.slice(0, index);
  };
  function childrenOf(requestPath) {
    const base = `${normalize(requestPath)}/`;
    const out = [];
    for (const collection of collections) {
      if (collection !== normalize(requestPath) && collection.startsWith(base)
        && !collection.slice(base.length).includes('/')) out.push(collection);
    }
    for (const filePath of files.keys()) {
      if (filePath.startsWith(base) && !filePath.slice(base.length).includes('/')) out.push(filePath);
    }
    return out;
  }
  function xmlEscape(value) {
    return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }
  function listingXml(requestPath, list) {
    const parts = [
      '<D:multistatus xmlns:D="DAV:">',
      `<D:response><D:href>${xmlEscape(requestPath)}/</D:href><D:propstat><D:prop>`
        + '<D:resourcetype><D:collection/></D:resourcetype>'
        + '</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>',
    ];
    for (const child of list) {
      parts.push(`<D:response><D:href>${xmlEscape(child)}</D:href><D:propstat><D:prop>`
        + '<D:resourcetype/></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>');
    }
    parts.push('</D:multistatus>');
    return Buffer.from(parts.join(''), 'utf8');
  }
  function runRoot() {
    for (const collection of collections) {
      if (collection === PER_DEVICE_ROOT) continue;
      if (!collection.startsWith(`${PER_DEVICE_ROOT}/`)) continue;
      if (!collection.slice(PER_DEVICE_ROOT.length + 1).includes('/')) return collection;
    }
    return null;
  }

  async function transport(requestOptions) {
    const headers = requestOptions.headers || {};
    const requestPath = requestOptions.path;
    const targetPath = normalize(requestPath);
    const authenticated = Boolean(headers.Authorization);
    stats.requests += 1;
    stats.byMethod[requestOptions.method] = (stats.byMethod[requestOptions.method] || 0) + 1;

    if (requestOptions.method === 'OPTIONS') return authenticated ? response(207, { dav: '1,2' }) : response(401);
    if (requestOptions.method === 'PROPFIND') {
      if (targetPath === PER_DEVICE_ROOT) return authenticated ? response(207, { dav: '1,2' }) : response(401);
      if (!authenticated) return response(401);
      if (!collections.has(targetPath)) return response(404);
      let list = childrenOf(targetPath);
      if (targetPath.endsWith('/ops')) {
        stats.listings += 1;
        // Deterministic listing delay: the first N ops listings are served incomplete. The runner's
        // own 0/2/10 s schedule then observes the completion at its 2 s round.
        if (options.incompleteListingRounds && stats.listings <= options.incompleteListingRounds) {
          list = list.slice(0, 1);
        }
        if (options.hideMatch) list = list.filter((child) => !child.endsWith(`/${options.hideMatch}`));
      }
      return response(207, { dav: '1,2' }, listingXml(targetPath, list));
    }
    if (requestOptions.method === 'MKCOL') {
      if (options.mkcol409Suffix && targetPath.endsWith(options.mkcol409Suffix)) return response(409);
      if (collections.has(targetPath)) return response(405);
      if (!collections.has(parentOf(targetPath))) return response(409);
      collections.add(targetPath);
      return response(201);
    }
    if (requestOptions.method === 'PUT') {
      if (!collections.has(parentOf(targetPath))) return response(409);
      if (!authenticated) return response(401);
      const entry = {
        path: targetPath,
        ifNoneMatch: headers['If-None-Match'] === '*',
        ifMatch: headers['If-Match'] !== undefined,
      };
      stats.creates.push(entry);
      const current = files.get(targetPath);
      if (entry.ifMatch && !options.ignorePutIfMatch) {
        if (!current || headers['If-Match'] !== current.etag) {
          if (entry.ifNoneMatch) stats.createRejections += 1;
          return response(412);
        }
      }
      version += 1;
      // No ETag on PUT: VALIDATOR_FROM_READ is an expected provider fact, not a limitation.
      files.set(targetPath, { body: Buffer.from(requestOptions.body || Buffer.alloc(0)), etag: `"v${version}"` });
      return response(current ? 204 : 201);
    }
    if (requestOptions.method === 'GET') {
      if (!authenticated) return response(401);
      const file = files.get(targetPath);
      if (!file) return response(404);
      const count = (getCounts.get(targetPath) || 0) + 1;
      getCounts.set(targetPath, count);
      let body = file.body;
      if (options.alterAtGet && count === options.alterAtGet
        && options.alterAtGetMatch && targetPath.endsWith(`/${options.alterAtGetMatch}`)) {
        body = Buffer.from('altered-segment-bytes');
      }
      if (options.tornHeadRead && targetPath.endsWith('/devices/A/HEAD.json')
        && body.length === 65536 && tornRemaining > 0) {
        tornRemaining -= 1;
        body = body.subarray(0, 1024);
      }
      return response(200, { etag: file.etag }, body);
    }
    if (requestOptions.method === 'DELETE') {
      if (collections.has(targetPath)) {
        if (childrenOf(targetPath).length > 0) return response(409);
        collections.delete(targetPath);
        return response(204);
      }
      const file = files.get(targetPath);
      if (!file) return response(404);
      if (headers['If-Match'] !== file.etag) return response(412);
      files.delete(targetPath);
      return response(204);
    }
    return response(405);
  }

  return {
    transport,
    stats,
    files,
    collections,
    childrenOf,
    runRoot,
  };
}

async function runR7(stub, extra = {}) {
  return runProbe({
    plan: loadPlanFile(R7_PLAN_URL),
    live: true,
    accessApprovalId: GOOD_APPROVAL,
    env: envWithSecret(),
    runtime: GOOD_RUNTIME,
    transport: stub.transport,
    allowTestHooks: true,
    simulateWriters: true,
    ...extra,
  });
}

function resolvedR7Plan() {
  const plan = structuredClone(loadPlanFile(R7_PLAN_URL));
  const runId = 'b'.repeat(32);
  plan.runId = runId;
  plan.pathPrefix = plan.pathPrefix.replace('{runId}', runId);
  plan.runDirectory = plan.runDirectory.replace('{runId}', runId);
  return plan;
}

function r7Gate(plan, transport) {
  return createGate({
    plan,
    secret: loadSecret(plan, { [plan.credentialUserEnvVar]: GOOD_USER, [plan.credentialEnvVar]: CANARY }),
    transport,
    allowTestHooks: true,
  });
}

// ---- X-01 -----------------------------------------------------------------------------------
test('P1-19 X-01 the ideal per-device stub gives GO with the exact 54 normal / 13 cleanup counts', async () => {
  const stub = makePerDeviceStub();
  const result = await runR7(stub);
  assert.equal(result.refused, false);
  assert.equal(result.verdict, 'GO');
  assert.equal(result.rule, 'GO_ALL_CRITERIA_PASSED');
  assert.equal(result.reasons.length, 0);
  assert.equal(result.stop, null);
  assert.equal(result.budget.normal, 54);
  assert.equal(result.budget.cleanup, 13);
  assert.equal(result.budget.total, 67);
  assert.ok(result.budget.normal <= 84, `normal ${result.budget.normal} > 84`);
  assert.ok(result.budget.cleanup <= 16, `cleanup ${result.budget.cleanup} > 16`);
  assert.equal(result.gateStats.egress, 67);
  assert.equal(stub.stats.requests, 67);
  assert.equal(result.cleanup.length, 13);
  assert.ok(result.cleanup.every((entry) => entry.result === 'DELETED'));
  assert.deepEqual(result.steps.map((step) => step.step), R7_STEP_IDS);
  assert.ok(result.steps.every((step) => step.status === 'PASS'), JSON.stringify(result.steps));
  assert.equal(result.r7.n3.completeAt, 0);
  assert.equal(result.r7.n4.staleStatus, 412);
  assert.equal(result.r7.n4.staleAccepted, false);
  assert.equal(result.r7.n7.cleanupVerified, true);
  // N1's six creates and N4's two first HEAD creates carry If-None-Match: * and no If-Match; the
  // oracle never needed a 412 for them.
  const creates = stub.stats.creates.filter((entry) => entry.ifNoneMatch);
  assert.equal(creates.length, 8);
  assert.ok(creates.every((entry) => entry.ifMatch === false));
  assert.equal(stub.stats.createRejections, 0);
});

// ---- X-02 -----------------------------------------------------------------------------------
test('P1-19 X-02 a 2 s listing delay gives PARTIAL and the delay is recorded', async () => {
  const stub = makePerDeviceStub({ incompleteListingRounds: 2 });
  const result = await runR7(stub);
  assert.equal(result.verdict, 'PARTIAL');
  assert.equal(result.rule, 'PARTIAL_LIMITING_CONDITION');
  assert.equal(result.stop, null);
  assert.ok(result.reasons.includes('PARTIAL_LISTING_DELAY@N3'), `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.r7.n3.complete, true);
  assert.equal(result.r7.n3.completeAt, 2000);
  assert.equal(result.steps.find((step) => step.step === 'N3').status, 'PASS');
  assert.equal(result.budget.normal, 56);
  assert.equal(result.budget.cleanup, 13);
});

// ---- X-03 -----------------------------------------------------------------------------------
test('P1-19 X-03 a segment missing at the 10 s listing bound gives NO-GO', async () => {
  const names = r7SegmentNames();
  const stub = makePerDeviceStub({ hideMatch: names.get('SEGA2') });
  const result = await runR7(stub);
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.rule, 'NO_GO_EVIDENCE');
  assert.ok(result.reasons.includes('NO_GO_SEGMENT_MISSING@N3'), `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.r7.n3.complete, false);
  assert.equal(result.r7.n3.completeAt, null);
  assert.equal(result.steps.find((step) => step.step === 'N3').status, 'FAIL');
  // Three listing rounds x two directories prove the full 0 / 2 s / 10 s schedule was exercised.
  assert.equal(stub.stats.listings, 6);
});

// ---- X-04 -----------------------------------------------------------------------------------
test('P1-19 X-04 segment bytes altered at N6 give NO-GO', async () => {
  const names = r7SegmentNames();
  const stub = makePerDeviceStub({ alterAtGet: 3, alterAtGetMatch: names.get('SEGA2') });
  const result = await runR7(stub);
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.rule, 'NO_GO_EVIDENCE');
  assert.ok(result.reasons.includes('NO_GO_SEGMENT_CHANGED@N6'), `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.r7.n2.pass, true, 'the segment is intact at N2 and altered only at N6');
  assert.equal(result.r7.n6.changed, true);
  assert.equal(result.steps.find((step) => step.step === 'N6').status, 'FAIL');
});

// ---- X-05 -----------------------------------------------------------------------------------
test('P1-19 X-05 a torn or partial N5 body gives NO-GO', async () => {
  const stub = makePerDeviceStub({ tornHeadRead: true });
  const result = await runR7(stub);
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.rule, 'NO_GO_EVIDENCE');
  assert.ok(result.reasons.includes('NO_GO_TORN_READ@N5'), `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.r7.n5.torn, true);
  assert.equal(result.r7.n5.pass, false);
  assert.equal(result.steps.find((step) => step.step === 'N5').status, 'FAIL');
});

// ---- X-06 -----------------------------------------------------------------------------------
test('P1-19 X-06 an accepted stale HEAD write gives NO-GO', async () => {
  const stub = makePerDeviceStub({ ignorePutIfMatch: true });
  const result = await runR7(stub);
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.rule, 'NO_GO_EVIDENCE');
  assert.ok(result.reasons.includes('NO_GO_STALE_HEAD_ACCEPTED@N4'), `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.r7.n4.staleAccepted, true);
  assert.equal(result.r7.n4.staleStatus, 204);
  assert.equal(result.steps.find((step) => step.step === 'N4').status, 'FAIL');
});

// ---- X-07 -----------------------------------------------------------------------------------
test('P1-19 X-07 a 409 on devices/A/ stops at N0 with PRECONDITION_RUN_DIR and no PUT', async () => {
  const stub = makePerDeviceStub({ mkcol409Suffix: '/devices/A' });
  const result = await runR7(stub);
  assert.equal(result.refused, false);
  assert.equal(result.verdict, 'INCONCLUSIVE');
  assert.equal(result.rule, 'INCONCLUSIVE_BEFORE_N5_COMPLETE');
  assert.equal(result.stop.rule, 'PRECONDITION_RUN_DIR');
  assert.equal(result.stop.step, 'N0');
  assert.ok(result.reasons.includes('STOP_PRECONDITION_RUN_DIR@N0'), `reasons: ${result.reasons.join(',')}`);
  assert.equal(result.r7.n0.pass, false);
  assert.equal(stub.stats.byMethod.PUT || 0, 0, 'a stopped N0 must send no PUT');
  assert.equal(stub.stats.byMethod.GET || 0, 0);
  assert.equal(result.steps.find((step) => step.step === 'N0').status, 'UNRESOLVABLE');
});

// ---- X-08 -----------------------------------------------------------------------------------
const R7_EVENT_KEYS = Object.freeze({
  run: new Set(['type', 'planId', 'mode', 'phase']),
  step: new Set(['type', 'step', 'status', 'reason', 'anomalies']),
  request: new Set([
    'type', 'step', 'seq', 'method', 'pathTemplate', 'syntheticId', 'status',
    'validatorHashPrefix', 'bodySha256', 'bytesSent', 'aborted', 'redirect', 'durationMs', 'budget',
    'writer', 'pid',
  ]),
  refusal: new Set(['type', 'step', 'method', 'code', 'pathTemplate']),
  stop: new Set(['type', 'rule', 'step', 'detail']),
  cleanup: new Set(['type', 'fileId', 'action', 'status', 'identity', 'result']),
  quarantine: new Set(['type', 'fileId', 'reason']),
  verdict: new Set(['type', 'verdict', 'rule', 'reasons']),
});

const traceBudget = Object.freeze({
  normal: 1, cleanup: 0, total: 1, maxRequests: 100, reservedCleanup: 16, nonReservedCeiling: 84,
});

test('P1-19 X-08 the merged trace contains every writer request with writer/pid/status and still rejects any other new field', async () => {
  const result = await runR7(makePerDeviceStub());
  const requests = result.trace.filter((event) => event.type === 'request');
  const writerEvents = requests.filter((event) => event.writer !== undefined);
  const writerOne = writerEvents.filter((event) => event.writer === 1);
  const writerTwo = writerEvents.filter((event) => event.writer === 2);
  assert.equal(requests.length, 67);
  assert.equal(writerEvents.length, 29, 'every writer request appears exactly once in the merged trace');
  assert.equal(writerOne.length, 16, 'writer 1: N1 6 + N4 9 + N5 1');
  assert.equal(writerTwo.length, 13, 'writer 2: N1 6 + N4 2 + N5 5');
  assert.equal(requests.length - writerEvents.length, 38);
  for (const event of writerEvents) {
    assert.ok(Number.isInteger(event.pid) && event.pid > 0, `writer pid: ${event.pid}`);
    assert.ok(Number.isInteger(event.status), `writer status: ${event.status}`);
    assert.equal(typeof event.method, 'string');
    assert.equal(typeof event.pathTemplate, 'string');
    if (event.bodySha256 !== null) assert.match(event.bodySha256, /^[0-9a-f]{64}$/);
    if (event.validatorHashPrefix !== null) assert.match(event.validatorHashPrefix, /^[0-9a-f]{12}$/);
  }
  assert.equal(new Set(writerOne.map((event) => event.pid)).size, 1);
  assert.equal(new Set(writerTwo.map((event) => event.pid)).size, 1);
  assert.notEqual(writerOne[0].pid, writerTwo[0].pid);
  for (const event of requests) {
    if (event.writer === undefined) {
      assert.equal(event.pid, undefined, 'main-process request events carry no writer pid');
    }
  }
  // Every merged event still obeys the closed trace schema.
  for (const event of result.trace) {
    const allowed = R7_EVENT_KEYS[event.type];
    assert.ok(allowed, `unexpected trace event type ${event.type}`);
    for (const key of Object.keys(event)) {
      assert.ok(allowed.has(key), `trace ${event.type}.${key} is outside the closed schema`);
    }
  }
  // A third optional field (or an out-of-range writer/pid) is still refused by the frozen schema.
  const trace = createTrace({});
  const base = {
    type: 'request',
    step: 'N1',
    seq: 1,
    method: 'PUT',
    pathTemplate: '/template',
    status: 201,
    validatorHashPrefix: null,
    bodySha256: null,
    bytesSent: 1,
    aborted: false,
    redirect: false,
    durationMs: 1,
    budget: traceBudget,
  };
  trace.record({ ...base, writer: 1, pid: process.pid });
  assert.throws(() => trace.record({ ...base, writerId: 1 }), (error) => error.code === 'TRACE_EVENT_FIELD_UNKNOWN');
  assert.throws(() => trace.record({ ...base, round: 1 }), (error) => error.code === 'TRACE_EVENT_FIELD_UNKNOWN');
  assert.throws(() => trace.record({ ...base, writer: 3 }), (error) => error.code === 'TRACE_WRITER_INVALID');
  assert.throws(() => trace.record({ ...base, pid: 0 }), (error) => error.code === 'TRACE_PID_INVALID');
});

// ---- X-09 -----------------------------------------------------------------------------------
test('P1-19 X-09 gate negatives: unlisted subdirectories, non-cleanup collection DELETEs and old plans stay refused', async () => {
  const plan = resolvedR7Plan();
  const prefix = plan.pathPrefix;
  let calls = 0;
  const okTransport = async () => {
    calls += 1;
    return response(204);
  };
  const gate = r7Gate(plan, okTransport);
  async function refused(request, code) {
    calls = 0;
    await assert.rejects(() => gate.request(request), (error) => error.code === code,
      `${request.method} ${request.path || request.target} expected ${code}`);
    assert.equal(calls, 0, 'a refused request must never reach the transport');
  }
  await refused({ method: 'MKCOL', path: `${prefix}devices/C/` }, 'MKCOL_NOT_RUN_DIRECTORY');
  // Another writer's unlisted subdirectory is refused too (M33 target).
  await refused({ method: 'MKCOL', path: `${prefix}devices/A/other/` }, 'MKCOL_NOT_RUN_DIRECTORY');
  await refused({ method: 'PROPFIND', path: `${prefix}devices/A/other`, depth: '1' }, 'R7_DIRECTORY_NOT_LISTED');
  await refused({ method: 'PROPFIND', path: `${prefix}devices/B/other`, depth: '1' }, 'R7_DIRECTORY_NOT_LISTED');
  await refused({ method: 'PROPFIND', path: `${prefix}devices/A/ops`, depth: '0' }, 'R7_DIRECTORY_DEPTH');
  await refused({ method: 'DELETE', path: `${prefix}devices/A/ops` }, 'R7_COLLECTION_DELETE_NOT_CLEANUP');
  await refused({ method: 'DELETE', path: `${prefix}devices/B/ops` }, 'R7_COLLECTION_DELETE_NOT_CLEANUP');
  await refused({ method: 'DELETE', path: `${prefix}devices/A/other`, cleanup: true }, 'DELETE_NOT_PERMITTED_PATH');
  await refused({ method: 'DELETE', path: plan.runDirectory, cleanup: true }, 'DELETE_NOT_PERMITTED_PATH');

  const statefulCalls = [];
  const stateful = r7Gate(plan, async (requestOptions) => {
    statefulCalls.push(requestOptions.method);
    return requestOptions.method === 'MKCOL' ? response(201) : response(204);
  });
  await stateful.request({ method: 'MKCOL', target: 'run-directory' });
  for (const directory of plan.directories) await stateful.request({ method: 'MKCOL', path: `${prefix}${directory}` });
  await stateful.request({ method: 'DELETE', path: `${prefix}devices/A/ops`, cleanup: true });
  await assert.rejects(
    () => stateful.request({ method: 'DELETE', path: `${prefix}devices/B`, cleanup: true }),
    (error) => error.code === 'R7_COLLECTION_DELETE_ORDER',
    'a collection may only be deleted after its listed descendants',
  );
  await stateful.request({ method: 'DELETE', path: `${prefix}devices/A`, cleanup: true });

  const local = loadExamplePlan();
  const localCalls = [];
  const localGate = makeGate(local, {
    transport: async () => {
      localCalls.push(1);
      return response(201);
    },
  });
  await assert.rejects(
    () => localGate.request({ method: 'MKCOL', path: `${local.pathPrefix}sub/` }),
    (error) => error.code === 'MKCOL_NOT_RUN_DIRECTORY',
    'the old plans still refuse collection MKCOL beyond the run directory',
  );
  assert.equal(localCalls.length, 0);
});

// ---- X-10 -----------------------------------------------------------------------------------
test('P1-19 X-10 cleanup leaves the run directory empty and every created file gone', async () => {
  const stub = makePerDeviceStub();
  const result = await runR7(stub);
  assert.equal(result.verdict, 'GO');
  assert.equal(result.r7.n7.cleanupVerified, true);
  assert.equal(result.r7.n7.cleanupOk, true);
  assert.equal(result.r7.n7.finalStatus, 207);
  assert.equal(result.r7.n7.children, 0);
  assert.equal(result.cleanup.length, 13);
  assert.ok(result.cleanup.filter((entry) => entry.action === 'DELETE').length === 8);
  assert.ok(result.cleanup.filter((entry) => entry.action === 'DELETE_COLLECTION').length === 5);
  assert.equal(stub.files.size, 0);
  const root = stub.runRoot();
  assert.notEqual(root, null);
  assert.deepEqual(stub.childrenOf(root), []);
  assert.equal(stub.collections.size, 2, 'only the parent and the now-empty run directory remain');
  assert.equal(result.trace.filter((event) => event.type === 'cleanup').length, 13);
});

// ---- R6 / old-live regression ----------------------------------------------------------------
// The R6/old-live path is unchanged; this reuses the P1-18 Nutstore-like stub shape.
function makeLegacyNutstoreStub(options = {}) {
  const files = new Map();
  const collections = new Set(['/dav/LMS-P0STORE/']);
  const stats = { guessed: false, corruptEtag: null, putEtagResponses: 0 };
  let version = 0;
  let corruptPending = false;

  function write(filePath, body) {
    version += 1;
    files.set(filePath, { body: Buffer.from(body), etag: `"v${version}"` });
  }
  function xmlEscape(value) {
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }
  function fileXml(filePath) {
    const file = files.get(filePath);
    return `<D:response><D:href>${xmlEscape(filePath)}</D:href><D:propstat><D:prop>`
      + `<D:resourcetype/><D:getetag>${xmlEscape(file.etag)}</D:getetag></D:prop>`
      + '<D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';
  }
  function directoryXml(dirPath, depth) {
    let body = '<D:multistatus xmlns:D="DAV:">';
    body += `<D:response><D:href>${xmlEscape(dirPath)}</D:href><D:propstat><D:prop>`
      + '<D:resourcetype><D:collection/></D:resourcetype>'
      + '<D:getlastmodified>Thu, 01 Jan 2026 00:00:00 GMT</D:getlastmodified>'
      + '</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';
    if (depth === '1') {
      for (const [filePath] of files) {
        if (filePath.startsWith(`${dirPath}/`)) body += fileXml(filePath);
      }
    }
    return `${body}</D:multistatus>`;
  }

  async function transport(requestOptions) {
    const headers = requestOptions.headers || {};
    const requestPath = requestOptions.path;
    const authenticated = Boolean(headers.Authorization);
    if (requestOptions.method === 'OPTIONS') return authenticated ? response(207, { dav: '1,2' }) : response(401);
    if (requestOptions.method === 'MKCOL') {
      collections.add(requestPath);
      return response(201);
    }
    if (requestOptions.method === 'GET' || requestOptions.method === 'HEAD') {
      const file = files.get(requestPath);
      if (!file) return response(404);
      let body = file.body;
      if (requestOptions.method === 'GET' && options.corruptRead && corruptPending) {
        body = Buffer.from('corrupt-read-after-write');
        stats.corruptEtag = file.etag;
        corruptPending = false;
      }
      return response(200, { etag: file.etag }, requestOptions.method === 'GET' ? body : Buffer.alloc(0));
    }
    if (requestOptions.method === 'DELETE') {
      const file = files.get(requestPath);
      if (!file) return response(404);
      if (!options.ignoreDeleteIfMatch && headers['If-Match'] && headers['If-Match'] !== file.etag) {
        return response(412);
      }
      files.delete(requestPath);
      return response(204);
    }
    if (requestOptions.method === 'PROPFIND') {
      if (requestPath === '/dav/LMS-P0STORE/') return authenticated ? response(207, { dav: '1,2' }) : response(401);
      if (collections.has(requestPath)) {
        return response(207, { dav: '1,2' }, Buffer.from(directoryXml(requestPath, headers.Depth)));
      }
      const file = files.get(requestPath);
      if (!file) return response(404);
      return response(207, { dav: '1,2' }, Buffer.from(`<D:multistatus xmlns:D="DAV:">${fileXml(requestPath)}</D:multistatus>`));
    }
    if (requestOptions.method === 'PUT') {
      const body = requestOptions.body || Buffer.alloc(0);
      if (requestOptions.abortMode === 'before-body') {
        return {
          status: null, headers: {}, body: Buffer.alloc(0), aborted: true, redirect: false, error: null, durationMs: 1,
        };
      }
      if (requestPath.includes('/missing-XFM/')) return response(409);
      if (!options.ignorePutIfMatch && headers['If-Match']) {
        const current = files.get(requestPath);
        if (!current || headers['If-Match'] !== current.etag) return response(412);
      }
      const existed = files.has(requestPath);
      if (options.corruptRead && requestPath.endsWith('/a-XFA.json') && !existed) corruptPending = true;
      write(requestPath, body);
      if (requestOptions.abortMode === 'after-body') {
        return {
          status: null, headers: {}, body: Buffer.alloc(0), aborted: true, redirect: false, error: null, durationMs: 1,
        };
      }
      if (options.putEtag) {
        stats.putEtagResponses += 1;
        return response(existed ? 204 : 201, { etag: files.get(requestPath).etag });
      }
      return response(existed ? 204 : 201, {});
    }
    return response(500);
  }

  return { transport, stats };
}

async function runLegacy(plan, options = {}) {
  const stub = makeLegacyNutstoreStub(options);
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

test('P1-19 regression: the old live plan still stops with CREATE_OVERWRITE at L2', async () => {
  const { result } = await runLegacy(loadPlanFile(OLD_LIVE_PLAN_URL));
  assert.equal(result.refused, false);
  assert.equal(result.verdict, 'NO-GO');
  assert.equal(result.rule, 'NO_GO_EVIDENCE');
  assert.equal(result.stop.rule, 'CREATE_OVERWRITE');
  assert.equal(result.stop.step, 'L2');
  assert.equal(result.reasons[0], 'NO_GO_CREATE_OVERWRITE@L2');
});

test('P1-19 regression: the R6 plan still produces its PARTIAL stub result (86 normal / 6 cleanup)', async () => {
  const { result } = await runLegacy(loadPlanFile(R6_PLAN_URL));
  assert.equal(result.refused, false);
  assert.equal(result.verdict, 'PARTIAL');
  assert.equal(result.rule, 'PARTIAL_LIMITING_CONDITION');
  assert.equal(result.stop, null);
  assert.equal(result.reasons.includes('CREATE_EXCLUSIVITY_WAIVED@L2'), true);
  assert.equal(result.reasons.some((reason) => reason.startsWith('VALIDATOR_FROM_READ@')), true);
  assert.equal(result.reasons.some((reason) => reason.startsWith('NO_GO_')), false);
  assert.equal(result.steps.find((step) => step.step === 'L12').status, 'PASS');
  assert.equal(result.raceRounds.length, 5);
  assert.equal(result.budget.normal, 86);
  assert.equal(result.budget.cleanup, 6);
  assert.equal(result.budget.total, 92);
});
