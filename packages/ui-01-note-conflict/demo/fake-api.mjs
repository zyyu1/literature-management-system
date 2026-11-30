import { FIELDS } from '../src/model/conflict-model.mjs';

export const SCENARIOS = Object.freeze(['two', 'delete', 'unreadable', 'stale', 'status', 'long', 'bothDeleted']);
export const NOTE_PATH = '/api/v1/papers/user/fakeLib01/FAKENOTE/research-note';
const RUN = 'run_ui_conflict_synthetic_01';
const id = (number) => number.toString(16).padStart(32, '0');
const record = (index, kind, fields) => ({
  revision: id(index), kind, deviceLabel: 'Device ' + index, thisDevice: index === 1,
  hlc: { wall: 1_790_000_000_000 + index * 1000, counter: 0 }, readable: fields !== null, fields,
});
const text = (value) => Object.fromEntries(FIELDS.map((field, index) => [field, index === 2 ? 'Same notes / 共同笔记' : value + ' ' + (index + 1)]));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const sha256 = async (value) => Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
  (byte) => byte.toString(16).padStart(2, '0')).join('');

export async function makeFakeApi(scenario, { deviceLabel = (index) => 'Device ' + index } = {}) {
  const local = record(1, 'edit', text('Initial analysis / 初步分析'));
  const other = record(2, 'edit', text('Revised analysis / 修订分析'));
  let versions = [local, other];
  if (scenario === 'delete') versions.push(record(3, 'delete', null));
  if (scenario === 'unreadable') versions.push(record(3, 'edit', null));
  if (scenario === 'bothDeleted') versions = [record(1, 'delete', null), record(2, 'delete', null)];
  if (scenario === 'long') {
    local.fields.researchQuestion = ('### Method\n\n- Markdown \`code\`\n- $$x^2 + y^2 = z^2$$\n\n').repeat(240);
    const sizes = [16_384, 16_384, 8_192, 4_096, 4_096];
    FIELDS.forEach((key, index) => { other.fields[key] = '\u0001'.repeat(sizes[index]); });
  }
  let resolved = null;
  let changed = false;
  let retryPending = scenario === 'long';
  let summary;
  let state = scenario === 'status' ? 'idle-synced' : 'pending';

  async function updateSummary() {
    summary = await Promise.all(versions.map(async ({ fields, deviceLabel: _, ...metadata }) => ({
      ...metadata, deviceLabel: deviceLabel(Number.parseInt(metadata.revision, 16)),
      fieldDigests: fields ? Object.fromEntries(await Promise.all(FIELDS.map(async (key) => [key, await sha256(fields[key])]))) : null,
    })));
  }
  await updateSummary();

  function view() {
    if (resolved) return { exists: true, fields: resolved.fields, revision: resolved.revision, syncState: 'saved-local', runId: RUN };
    if (scenario === 'status') return { exists: false, runId: RUN };
    return {
      exists: true, conflict: true, revision: null, runId: RUN, defaultRevision: versions.findLast(({ readable }) => readable)?.revision ?? null,
      versions: summary, summary: {
        versions: summary.map(({ fieldDigests, ...metadata }) => metadata),
        fields: FIELDS.map((name) => {
          const digests = summary.map(({ revision, fieldDigests }) => ({ revision, sha256: fieldDigests?.[name] ?? null }));
          return { name, differs: new Set(digests.map(({ sha256 }) => sha256).filter(Boolean)).size > 1, digests };
        }),
      },
    };
  }

  return async function fakeFetch(path, options = {}) {
    if (options.method === 'GET') {
      if (path === NOTE_PATH) return json(view());
      if (path === '/api/v1/sync/status') return json({ state, pendingOps: state === 'pending' ? 1 : 0, conflicts: view().conflict ? 1 : 0, lastSyncedHlc: null });
      const prefix = NOTE_PATH + '/versions/';
      if (path.startsWith(prefix)) {
        const revision = path.slice(prefix.length);
        const row = versions.find((version) => version.revision === revision);
        if (!row) return json({ error: { code: 'NOT_A_CURRENT_VERSION' } }, 404);
        if (retryPending && revision === other.revision) {
          retryPending = false;
          return json({ error: { code: 'TEMPORARY' } }, 503);
        }
        return json({ ...row, deviceLabel: deviceLabel(Number.parseInt(revision, 16)) });
      }
    }
    if (path === NOTE_PATH + '/resolve' && options.method === 'POST') {
      if (!options.headers?.['X-CSRF-Token']) return json({ error: { code: 'CSRF_DENIED' } }, 403);
      const body = JSON.parse(options.body);
      if (scenario === 'stale' && !changed) {
        changed = true;
        versions = [local, record(7, 'resolve', text('Other device resolved / 另一台设备已经合并'))];
        await updateSummary();
        return json({ ...view(), error: { code: 'CONFLICT_CHANGED' } }, 412);
      }
      if (resolved) return json({ error: { code: 'NO_CONFLICT' } }, 409);
      const expected = versions.map(({ revision }) => revision).sort().join(',');
      if ([...body.basedOn].sort().join(',') !== expected) return json({ ...view(), error: { code: 'CONFLICT_CHANGED' } }, 412);
      const fields = body.fields ?? versions.find((version) => version.revision === body.keep && version.readable)?.fields;
      if (!fields) return json({ error: { code: 'INVALID_FIELDS' } }, 422);
      resolved = { revision: id(9), fields };
      state = 'pending';
      return json({ revision: resolved.revision, syncState: 'saved-local' });
    }
    return json({ error: { code: 'NO_ROUTE' } }, 404);
  };
}
