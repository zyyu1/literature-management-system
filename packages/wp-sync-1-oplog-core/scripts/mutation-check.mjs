#!/usr/bin/env node
// WP-SYNC-1 mutation driver (Execution self-check; NOT independent QA). Node builtins only.
//
// The package is self-contained, so each mutant is a copy of `packages/wp-sync-1-oplog-core` in the
// OS temp directory with one exact text replacement. The driver runs the named test files and
// requires (a) a non-zero exit and (b) a failing test whose title matches the mutant's `expect`.
// The repository itself is never written to.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = fileURLToPath(new URL('../', import.meta.url));
const REPO = path.resolve(PKG, '../..');
const ALL_TESTS = [
  'test/s1-01-codecs.test.mjs',
  'test/s1-02-hlc.test.mjs',
  'test/s1-03-segment-head.test.mjs',
  'test/s1-04-graph.test.mjs',
  'test/s1-05-resolve.test.mjs',
  'test/s1-06-convergence.test.mjs',
  'test/s1-07-isolation.test.mjs',
];

// Scratch trees live outside the repository: the OS temp dir when it is writable, otherwise the
// clone's parent directory. No repository file is created or modified.
function scratchBase() {
  for (const base of [os.tmpdir(), path.resolve(REPO, '..')]) {
    try {
      const probe = fs.mkdtempSync(path.join(base, 'wp-sync-1-probe-'));
      fs.rmSync(probe, { recursive: true, force: true });
      return base;
    } catch { /* try the next candidate */ }
  }
  throw new Error('no writable scratch base for the mutation driver');
}
const SCRATCH = scratchBase();

export const MUTANTS = [
  {
    id: 'M01',
    what: 'drop every losing head and keep only the newest version',
    edits: [{
      file: 'src/graph.mjs',
      from: '  const heads = versions.filter((version) => !parented.has(version.op.opId));\n  return sortRecords(heads);\n',
      to: '  const heads = versions.filter((version) => !parented.has(version.op.opId));\n  return sortRecords(heads).slice(-1);\n',
    }],
    files: ['test/s1-04-graph.test.mjs'],
    expect: /S1-04 two devices editing the same parent keep both head bodies/,
  },
  {
    id: 'M02',
    what: 'silently pick a head and never report the conflict',
    edits: [{
      file: 'src/graph.mjs',
      from: '      conflict: heads.length > 1,',
      to: '      conflict: false,',
    }],
    files: ['test/s1-04-graph.test.mjs'],
    expect: /S1-04 two devices editing the same parent keep both head bodies/,
  },
  {
    id: 'M03',
    what: 'resolve closes the conflict without covering every head',
    edits: [{
      file: 'src/graph.mjs',
      from: 'function computeHeads(versions) {\n  const parented = new Set();',
      to: "function computeHeads(versions) {\n  if (versions.some((version) => version.op.kind === 'resolve')) {\n    return sortRecords(versions.filter((version) => version.op.kind === 'resolve'));\n  }\n  const parented = new Set();",
    }],
    files: ['test/s1-05-resolve.test.mjs'],
    expect: /S1-05 a resolve that covers only some heads leaves the uncovered head in the conflict/,
  },
  {
    id: 'M04',
    what: 'accept keep:<versionId> even when its body differs from the kept head',
    edits: [{
      file: 'src/graph.mjs',
      from: "      if (canonicalJson(op.body) !== canonicalJson(target.op.body)) {\n        fail('GRAPH_KEEP_BODY_MISMATCH', 'keep:<versionId> must copy that head body byte-for-byte', {\n          target: targetId,\n        });\n      }\n",
      to: '',
    }],
    files: ['test/s1-05-resolve.test.mjs'],
    expect: /S1-05 keep:<versionId> with a different body is refused and changes nothing/,
  },
  {
    id: 'M05',
    what: 'ignore the segment sha256 check during ingest',
    edits: [{
      file: 'src/replica.mjs',
      from: '    const actualSha = segmentSha256(raw);\n    if (actualSha !== entry.sha256) {',
      to: '    const actualSha = segmentSha256(raw);\n    if (false) {',
    }],
    files: ['test/s1-07-isolation.test.mjs'],
    expect: /S1-07 tampered segment bytes are refused and leave state unchanged/,
  },
  {
    id: 'M06',
    what: 'accept an op that carries the reserved enc field',
    edits: [{
      file: 'src/op.mjs',
      from: '  if (Object.hasOwn(raw, RESERVED_ENC_KEY)) {',
      to: '  if (false && Object.hasOwn(raw, RESERVED_ENC_KEY)) {',
    }],
    files: ['test/s1-01-codecs.test.mjs'],
    expect: /S1-01 enc is reserved and any op carrying it is refused in v1/,
  },
  {
    id: 'M07',
    what: 'let a delete beat a concurrent edit for the default display head',
    edits: [{
      file: 'src/graph.mjs',
      from: '  const pool = withBody.length > 0 ? withBody : heads;',
      to: '  const pool = heads;',
    }],
    files: ['test/s1-04-graph.test.mjs'],
    expect: /S1-04 delete versus edit is a conflict whose default display is the edit while both are retained/,
  },
  {
    id: 'M08',
    what: 'expose heads in segment arrival order instead of total order',
    edits: [{
      file: 'src/graph.mjs',
      from: '  return sortRecords(heads);',
      to: '  return heads;',
    }],
    files: ['test/s1-06-convergence.test.mjs'],
    expect: /S1-06 3 replicas converge under 200 seeded random segment-delivery interleavings/,
  },
  {
    id: 'M09',
    what: 'drop an op whose parent has not arrived instead of holding it pending',
    edits: [{
      file: 'src/graph.mjs',
      from: '    this.pending.set(op.opId, op);\n    const cycleNodes = findCycleNodes(this.pending);',
      to: '    const cycleNodes = findCycleNodes(this.pending);',
    }],
    files: ['test/s1-04-graph.test.mjs'],
    expect: /S1-04 an op with an unknown parent is pending until the parent arrives/,
  },
  {
    id: 'M10',
    what: 'accept a duplicate opId inside one segment instead of refusing it',
    edits: [{
      file: 'src/segment.mjs',
      from: "    if (opIds.has(op.opId)) fail('SEGMENT_DUPLICATE_OPID', `duplicate opId ${op.opId}`, { at: index });\n",
      to: '',
    }],
    files: ['test/s1-03-segment-head.test.mjs'],
    expect: /S1-03 a segment is one device with contiguous seqs and no duplicate opId/,
  },
  {
    id: 'M11',
    what: 'silently ignore a different op delivered under an already applied opId',
    edits: [{
      file: 'src/graph.mjs',
      from: "      if (canonicalJson(existing.op) !== canonicalJson(op)) {\n        fail('GRAPH_OPID_CONFLICT', 'the same opId was already applied with different content', { opId: op.opId });\n      }\n      return { status: 'duplicate', opId: op.opId };",
      to: "      return { status: 'duplicate', opId: op.opId };",
    }],
    files: ['test/s1-04-graph.test.mjs'],
    expect: /S1-04 duplicate delivery is idempotent but reusing an opId with different content is refused/,
  },
  {
    id: 'M12',
    what: 'accept a segment that carries another device\'s ops',
    edits: [{
      file: 'src/replica.mjs',
      from: "    for (const op of ops) {\n      if (op.deviceId !== deviceId) {\n        fail('REPLICA_FOREIGN_SEGMENT', 'segment ops belong to a different device than the one requested', {\n          requested: deviceId, actual: op.deviceId,\n        });\n      }\n    }",
      to: "    for (const op of ops) {\n      if (false && op.deviceId !== deviceId) {\n        fail('REPLICA_FOREIGN_SEGMENT', 'segment ops belong to a different device than the one requested', {\n          requested: deviceId, actual: op.deviceId,\n        });\n      }\n    }",
    }],
    files: ['test/s1-07-isolation.test.mjs'],
    expect: /S1-07 a replica refuses a segment carrying another device's ops and changes no state/,
  },
  {
    id: 'M13',
    what: 'accept keep:<versionId> that does not name a parent',
    edits: [{
      file: 'src/op.mjs',
      from: '  if (!parents.includes(target)) {',
      to: '  if (false && !parents.includes(target)) {',
    }],
    files: ['test/s1-01-codecs.test.mjs'],
    expect: /S1-01 resolve choice must be merge or keep:<versionId> naming a parent/,
  },
  {
    id: 'M14',
    what: 'accept non-contiguous per-device seq numbers inside one segment',
    edits: [{
      file: 'src/segment.mjs',
      from: '    if (previousSeq !== null && op.seq !== previousSeq + 1) {',
      to: '    if (false && previousSeq !== null && op.seq !== previousSeq + 1) {',
    }],
    files: ['test/s1-03-segment-head.test.mjs'],
    expect: /S1-03 a segment is one device with contiguous seqs and no duplicate opId/,
  },
];

function copyPackage(root) {
  const destination = path.join(root, 'packages/wp-sync-1-oplog-core');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(PKG, destination, { recursive: true });
  return destination;
}

function applyEdits(packageDir, edits) {
  for (const edit of edits) {
    const target = path.join(packageDir, edit.file);
    const source = fs.readFileSync(target, 'utf8');
    const occurrences = source.split(edit.from).length - 1;
    if (occurrences !== 1) return `PATTERN_NOT_UNIQUE(${edit.file}:${occurrences})`;
    fs.writeFileSync(target, source.replace(edit.from, edit.to));
  }
  return null;
}

function runSuite(cwd, files) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...files], {
    cwd, encoding: 'utf8', timeout: 240000, env,
  });
  const failed = [];
  for (const match of (result.stdout || '').matchAll(/^\s*not ok \d+ - (.*)$/gm)) {
    failed.push(match[1].trim());
  }
  return {
    status: result.status,
    failed,
    timedOut: Boolean(result.error && result.error.code === 'ETIMEDOUT'),
  };
}

function runOne(label, files) {
  const root = fs.mkdtempSync(path.join(SCRATCH, `wp-sync-1-${label}-`));
  try {
    const packageDir = copyPackage(root);
    return { packageDir, result: runSuite(packageDir, files) };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function main() {
  const baseline = runOne('baseline', ALL_TESTS);
  console.log(`BASELINE exit=${baseline.result.status} failing=${baseline.result.failed.length} files=${ALL_TESTS.length}`);
  if (baseline.result.status !== 0) {
    console.log('BASELINE_NOT_GREEN');
    for (const title of baseline.result.failed) console.log(`  baseline failing: ${title}`);
    process.exit(2);
  }

  const results = [];
  for (const mutant of MUTANTS) {
    const root = fs.mkdtempSync(path.join(SCRATCH, `wp-sync-1-${mutant.id}-`));
    let verdict;
    let detail = '';
    try {
      const packageDir = copyPackage(root);
      const patchError = applyEdits(packageDir, mutant.edits);
      if (patchError) {
        verdict = 'PATTERN_NOT_UNIQUE';
        detail = patchError;
      } else {
        const result = runSuite(packageDir, mutant.files);
        const named = result.failed.find((title) => mutant.expect.test(title));
        verdict = result.timedOut ? 'TIMEOUT'
          : result.status !== 0 && named ? 'KILLED'
            : result.status !== 0 ? 'KILLED_WRONG_REASON'
              : 'SURVIVED';
        detail = `exit=${result.status} failing=${result.failed.length} by="${named || result.failed[0] || ''}"`;
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
    results.push({ ...mutant, verdict });
    console.log(`${mutant.id} ${verdict} — ${mutant.what} — ${detail}`);
  }
  const killed = results.filter((result) => result.verdict === 'KILLED').length;
  console.log(`MUTATION_SUMMARY killed=${killed}/${results.length}`);
  process.exit(killed === results.length ? 0 : 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
