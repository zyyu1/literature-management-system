import { SyncEngine } from '../../wp-sync-2-sync-cycle/src/sync-engine.mjs';
import { LocalStore } from '../../wp-sync-2-sync-cycle/src/local-store.mjs';
import { NoteService, NOTE_KEYS } from '../../wp-sync-3-notes-bridge/src/note-service.mjs';
import { createHttpTransport } from '../../wp-sync-4-http-transport/src/http-transport.mjs';
import { createMemoryCredentialStore, credentialSourceFromStore } from '../../wp-sync-4-http-transport/src/credential-store.mjs';
import { checkGate } from './gate.mjs';
import { BudgetError, createBudget } from './budget.mjs';
import { createTrace, STEPS, summarizeSteps } from './trace.mjs';

const TUPLE = Object.freeze(['owner_smoke_test', 'user', 'smokeLib', 'SMOKE001']);
const DEVICE_IDS = ['a'.repeat(32), 'b'.repeat(32)];
const TEXT = ' \t研究 🧪 e\u0301\r\n**Markdown**\r第二行\n ';
const ORIGINAL = Object.freeze(Object.fromEntries(NOTE_KEYS.map((key) => [key, key + ':' + TEXT])));
const MERGED = Object.freeze(Object.fromEntries(NOTE_KEYS.map((key) => [key, 'merged:' + ORIGINAL[key]])));
// WP-SYNC-4 sends this fixed control body for every PROPFIND. The upload cap includes it.
const PROPFIND_BYTES = Buffer.byteLength('<?xml version="1.0" encoding="UTF-8"?><D:propfind xmlns:D="DAV:"><D:prop><D:resourcetype/><D:getetag/></D:prop></D:propfind>');
const TRANSPORT_FAILURES = new Set([
  'TIMEOUT', 'RESET', '5XX', 'BODY_TOO_LARGE', 'AUTH_REQUIRED', 'HTTP_REDIRECT_REFUSED',
  'TRANSPORT_HTTP_5XX', 'SYNC_PUSH_RETRY_EXHAUSTED',
]);

class SemanticError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function requireEvidence(condition, code) {
  if (!condition) throw new SemanticError(code);
}

function sameBytes(left, right) {
  return left !== null && right !== null && left !== undefined && right !== undefined &&
    NOTE_KEYS.every((key) => typeof left[key] === 'string' && typeof right[key] === 'string' &&
      Buffer.from(left[key]).equals(Buffer.from(right[key])));
}

function sameConflict(left, right) {
  return Array.isArray(left.versions) && Array.isArray(right.versions) &&
    left.versions.length === 2 && right.versions.length === 2 &&
    left.versions.every((item, index) => item.versionId === right.versions[index].versionId &&
      sameBytes(item.fields, right.versions[index].fields));
}

function errorClass(error) {
  if (error instanceof BudgetError || TRANSPORT_FAILURES.has(error?.code)) return 'OPERATIONAL';
  if (error instanceof SemanticError) return 'SEMANTIC';
  return 'PARTIAL';
}

export async function runSmoke(options) {
  const gate = checkGate(options);
  const { dryRun, baseUrl, vaultId } = gate;
  const clock = dryRun && options.clock ? options.clock : () => performance.now();
  const sleep = dryRun && options.sleep ? options.sleep : (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const maxWaitMs = dryRun ? Math.min(options.visibilityMs ?? 120_000, 120_000) : 120_000;
  const budget = createBudget({ limits: dryRun ? options.limits : undefined, clock });
  const vaultRoot = '/LMS/' + vaultId;
  const trace = createTrace(vaultRoot);
  const credentials = createMemoryCredentialStore();
  let step = 'S0';
  let waitDeadline = Infinity;
  let reservedVault = false;
  const steps = STEPS.map((name) => ({ step: name, status: 'NOT_REACHED' }));
  const signal = options.signal;

  function checkStop() {
    if (signal?.aborted) throw new Error('SMOKE_INTERRUPTED');
    budget.remainingMs();
  }

  const devices = DEVICE_IDS.map((id, index) => {
    const device = index === 0 ? 'A' : 'B';
    credentials.set(id, gate.secret);
    const source = credentialSourceFromStore(credentials, id);
    const requestCredentials = { user: gate.user, get: () => source.get() };

    async function send(method, path, args, bodyBytes = 0) {
      checkStop();
      const { seq, time, release } = budget.authorize(bodyBytes, waitDeadline - clock());
      const start = clock();
      const stepIssued = step;
      let status = null;
      let attempted = false;
      const http = createHttpTransport({
        baseUrl, vaultRoot, credentials: requestCredentials, deviceId: id, allowLoopbackHttp: dryRun,
        limits: { totalTimeoutMs: Math.min(time, 15_000), connectTimeoutMs: Math.min(time, 5_000) },
        logger: (row) => {
          attempted = true;
          status = row.status;
        },
      });
      try {
        const result = await http[method](path, ...args);
        if (method === 'mkcol' && path === vaultRoot && !reservedVault) {
          requireEvidence(result.status !== 405, 'VAULT_ALREADY_EXISTS');
          reservedVault = result.status === 201;
        }
        return result;
      } finally {
        if (attempted) trace.add({ seq, device, method: method.toUpperCase(), path, status, ms: clock() - start, step: stepIssued });
        else release();
      }
    }

    const transport = Object.freeze({
      async propfind(path, depth) { return send('propfind', path, [depth], PROPFIND_BYTES); },
      async get(path) { return send('get', path, []); },
      async put(path, bytes, conditional) { return send('put', path, [bytes, conditional], Buffer.byteLength(bytes)); },
      async mkcol(path) { return send('mkcol', path, []); },
    });
    const store = new LocalStore({ deviceId: id, vaultId });
    // The smoke driver owns every sync trigger. Suppress background saves and retries.
    const scheduler = { now: clock, setTimeout: () => 0, clearTimeout() {} };
    const engine = new SyncEngine({ deviceId: id, vaultId, store, transport, credentials: source, scheduler });
    return { engine, notes: new NoteService({ engine }) };
  });
  const [a, b] = devices;
  const edit = (prefix) => Object.fromEntries(NOTE_KEYS.map((key) => [key, prefix + ':' + ORIGINAL[key]]));
  let original;
  let resolved;

  async function visibility(check, onDeadline) {
    waitDeadline = clock() + maxWaitMs;
    let pause = 100;
    try {
      while (clock() < waitDeadline) {
        checkStop();
        await check.sync();
        if (check.ready()) return;
        const wait = Math.min(pause, waitDeadline - clock(), budget.remainingMs());
        if (wait > 0) await sleep(wait);
        pause = Math.min(pause * 2, 2_000);
      }
      throw onDeadline();
    } finally {
      waitDeadline = Infinity;
    }
  }

  async function syncBoth() {
    const outcomes = await Promise.allSettled(devices.map(({ engine }) => engine.syncNow()));
    const rejected = outcomes.find((result) => result.status === 'rejected');
    if (rejected) throw rejected.reason;
  }

  const actions = [
    async () => {
      await a.engine.bootstrap();
      await b.engine.bootstrap();
    },
    () => { original = a.notes.write(TUPLE, ORIGINAL, { create: true }).revision; },
    () => a.engine.syncNow(),
    async () => {
      await visibility({
        sync: () => b.engine.syncNow(),
        ready: () => b.notes.read(TUPLE).exists,
      }, () => new BudgetError('VISIBILITY_TIMEOUT'));
      const left = a.notes.read(TUPLE);
      const right = b.notes.read(TUPLE);
      requireEvidence(sameBytes(left.fields, ORIGINAL) && sameBytes(right.fields, ORIGINAL), 'NOTE_BYTES_DIFFER');
      requireEvidence(left.revision === original && right.revision === original, 'NOTE_REVISION_DIFFERS');
    },
    async () => {
      a.notes.write(TUPLE, edit('A'), { ifRevision: original });
      b.notes.write(TUPLE, edit('B'), { ifRevision: original });
      await syncBoth();
    },
    () => visibility({
      sync: syncBoth,
      ready: () => sameConflict(a.notes.read(TUPLE), b.notes.read(TUPLE)),
    }, () => new SemanticError('CONFLICT_NOT_SHARED')),
    () => { resolved = b.notes.resolve(TUPLE, { fields: MERGED }).revision; },
    () => visibility({
      sync: syncBoth,
      ready: () => devices.every(({ notes }) => {
        const note = notes.read(TUPLE);
        return note.exists && !note.conflict && note.revision === resolved && sameBytes(note.fields, MERGED);
      }),
    }, () => new SemanticError('NOTE_DID_NOT_CONVERGE')),
  ];

  try {
    for (const [index, row] of steps.entries()) {
      step = row.step;
      try {
        checkStop();
        if (dryRun) await options.beforeStep?.(step, { devices, tuple: TUPLE });
        await actions[index]();
        checkStop();
        budget.checkCaps();
        row.status = 'PASS';
      } catch (error) {
        row.status = 'FAIL';
        row.kind = errorClass(error);
        row.reason = row.kind === 'PARTIAL' ? 'SCENARIO_INTERRUPTED' : error.code;
        break;
      }
    }
    return { verdict: summarizeSteps(steps), steps, budget: budget.snapshot(), trace: trace.records() };
  } finally {
    for (const { engine, notes } of devices) {
      engine.stop();
      credentials.clear(notes.deviceId);
    }
  }
}
