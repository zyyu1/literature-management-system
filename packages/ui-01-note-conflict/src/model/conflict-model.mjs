export const FIELDS = Object.freeze([
  'researchQuestion', 'argumentsAndContent', 'theoriesAndMethods', 'contributionsAndInnovations', 'limitations',
]);
const DIGEST = /^[0-9a-f]{64}$/;
export const REVISION = /^[0-9a-f]{32}$/;

function readSummary(body) {
  const versions = body?.versions;
  if (body?.conflict !== true || typeof body.runId !== 'string' || !Array.isArray(versions) ||
      versions.length < 2 || versions.length > 64) throw new TypeError('Invalid conflict summary');
  const seen = new Set();
  return versions.map((item, index) => {
    if (!REVISION.test(item?.revision ?? '') || seen.has(item.revision) || typeof item.readable !== 'boolean' ||
        typeof item.deviceLabel !== 'string' || !['create', 'edit', 'resolve', 'delete'].includes(item.kind)) {
      throw new TypeError('Invalid conflict version');
    }
    seen.add(item.revision);
    const readable = item.readable && item.kind !== 'delete';
    if (readable && FIELDS.some((field) => !DIGEST.test(item.fieldDigests?.[field] ?? ''))) {
      throw new TypeError('Invalid conflict digest');
    }
    return Object.freeze({
      revision: item.revision, label: index + 1, device: item.deviceLabel, thisDevice: item.thisDevice === true,
      time: Number.isSafeInteger(item.hlc?.wall) ? item.hlc.wall : null,
      kind: item.kind, readable, shownByDefault: body.defaultRevision === item.revision,
      digests: readable ? Object.freeze(Object.fromEntries(FIELDS.map((field) => [field, item.fieldDigests[field]]))) : null,
    });
  });
}

function needsChoice(versions, field) {
  const digests = versions.map((version) => version.digests?.[field]);
  return digests.includes(undefined) || new Set(digests).size > 1;
}

function fieldSignature(versions, field) {
  return [...new Set(versions.map((version) => version.digests?.[field] ?? 'unavailable'))].sort().join(',');
}

export function createConflictModel(input, { operationId = () => 'op_' + globalThis.crypto.randomUUID().replaceAll('-', '') } = {}) {
  let runId = input?.runId;
  let versions = readSummary(input);
  let choices = new Map();
  let loads = new Map();
  let changed = new Set();
  let whole = null;
  let requestGeneration = 0;

  const getVersion = (revision) => versions.find((candidate) => candidate.revision === revision);
  const loaded = (revision) => loads.get(revision)?.state === 'ready';

  function install(body) {
    const next = readSummary(body);
    const previous = versions;
    changed = new Set(FIELDS.filter((field) => fieldSignature(previous, field) !== fieldSignature(next, field)));
    const dropped = new Set(next.filter(({ readable }) => !readable).map(({ revision }) => revision));
    for (const { revision } of previous) {
      if (!next.some((version) => version.revision === revision)) dropped.add(revision);
    }
    for (const [field, choice] of choices) {
      if (choice.type === 'version' && dropped.has(choice.revision)) {
        choices.delete(field);
        changed.add(field);
      }
    }
    for (const revision of dropped) loads.delete(revision);
    if (dropped.has(whole)) whole = null;
    versions = next;
    runId = body.runId;
  }

  function completeness() {
    if (versions.some((version) => version.readable && !loaded(version.revision))) return [...FIELDS];
    if (whole !== null) return [];
    return FIELDS.filter((field) => needsChoice(versions, field) && !choices.has(field));
  }

  function choose(field, choice) {
    if (!FIELDS.includes(field)) throw new TypeError('Invalid note field');
    choices.set(field, choice);
    whole = null;
  }

  return Object.freeze({
    view() {
      return FIELDS.map((name) => ({
        name, differs: needsChoice(versions, name), changed: changed.has(name),
        choice: choices.has(name) ? { ...choices.get(name) } : null,
        versions: versions.map(({ digests, ...version }) => {
          const load = loads.get(version.revision);
          return {
            ...version, load: version.readable ? load?.state ?? 'waiting' : 'unavailable',
            text: load?.state === 'ready' ? load.fields[name] : null,
            selectable: version.readable && load?.state === 'ready',
          };
        }),
      }));
    },
    revisionToLoad() {
      return versions.filter(({ readable, revision }) => readable && !loads.has(revision)).map(({ revision }) => revision);
    },
    startVersion(revision) {
      const current = getVersion(revision);
      if (!current?.readable || ['loading', 'ready'].includes(loads.get(revision)?.state)) return null;
      const generation = ++requestGeneration;
      loads.set(revision, { state: 'loading', generation });
      return generation;
    },
    finishVersion(revision, generation, response) {
      const ongoing = loads.get(revision);
      if (ongoing?.state !== 'loading' || ongoing.generation !== generation) return;
      const body = response?.value;
      if (response?.ok !== true || body?.revision !== revision || body.readable !== true ||
          FIELDS.some((field) => typeof body.fields?.[field] !== 'string')) {
        loads.set(revision, { state: 'failed' });
        return;
      }
      loads.set(revision, { state: 'ready', fields: Object.fromEntries(FIELDS.map((field) => [field, body.fields[field]])) });
    },
    chooseVersion(field, revision) {
      if (!getVersion(revision)?.readable || !loaded(revision)) throw new Error('Version cannot be selected');
      choose(field, { type: 'version', revision });
    },
    chooseManual(field, text) {
      if (typeof text !== 'string') throw new TypeError('Manual text is required');
      choose(field, { type: 'manual', text });
    },
    keepWhole(revision) {
      if (!getVersion(revision)?.readable || !loaded(revision)) throw new Error('Version cannot be kept');
      whole = revision;
      for (const field of FIELDS) choices.set(field, { type: 'version', revision });
    },
    completeness,
    canResolve() { return completeness().length === 0; },
    buildResolveRequest() {
      if (completeness().length) throw new Error('Resolution incomplete');
      const request = { operationId: operationId(), modelRunId: runId, basedOn: versions.map(({ revision }) => revision) };
      if (whole !== null) return { ...request, keep: whole };
      const fields = Object.fromEntries(FIELDS.map((field) => {
        const choice = choices.get(field);
        if (choice?.type === 'manual') return [field, choice.text];
        const revision = choice?.revision ?? versions[0].revision;
        return [field, loads.get(revision).fields[field]];
      }));
      return { ...request, fields };
    },
    applyConflictChanged: install,
  });
}
