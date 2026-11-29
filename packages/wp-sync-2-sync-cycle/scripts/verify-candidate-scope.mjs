#!/usr/bin/env node
// WP-SYNC-2 candidate-scope audit (same pattern as WP-SYNC-1, explicit allowlists, read-only).
//
// It proves, using Git plumbing/read commands and Node builtins only:
//   1. the immutable Base 513168de7cdad096a9d3ab6645caa2b14747e1f9 resolves, this branch is
//      exec/WP-SYNC-2-sync-cycle and HEAD is Base or a descendant that only touches allowed paths;
//   2. every Base path still exists in the working tree and is byte-identical, except the two
//      explicitly allowed additive replacements (the WP-SYNC-1 replica method and its tests, proven
//      line-additive: no existing line may change);
//   3. the only new paths are the 17 enumerated package files plus the optional QA handoff;
//   4. the package declares no dependencies and imports only node: builtins or relative modules;
//      net/http/https/dns are never imported;
//   5. status contains only the allowed untracked additions and the allowed modified replacements.
//
// Ordering matters: every per-path check runs BEFORE any count check, so an extra path or an
// over-broad replacement allowlist is reported with its own dedicated reason, never as a count.
// `--self-test` / `--negative` builds four mutated copies of the observed candidate model (one
// modified replacement, one extra path, one extra approved replacement, one modified protected path)
// and asserts each fails with its own dedicated reason. Those negative checks are count-neutral for
// the modified/replacement/protected cases and path-level for the extra-path case.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const BASE = '513168de7cdad096a9d3ab6645caa2b14747e1f9';
const BRANCH = 'exec/WP-SYNC-2-sync-cycle';
const PACKAGE_PREFIX = 'packages/wp-sync-2-sync-cycle/';
const BASE_TREE_PATHS = 349;
const PACKAGE_MJS_COUNT = 15;
const DECLARED_ADDITION_COUNT = 17;
const DECLARED_REPLACEMENT_COUNT = 2;

export const APPROVED_ADDITIONS = Object.freeze([
  'packages/wp-sync-2-sync-cycle/README.md',
  'packages/wp-sync-2-sync-cycle/package.json',
  'packages/wp-sync-2-sync-cycle/scripts/mutation-check.mjs',
  'packages/wp-sync-2-sync-cycle/scripts/verify-candidate-scope.mjs',
  'packages/wp-sync-2-sync-cycle/src/local-store.mjs',
  'packages/wp-sync-2-sync-cycle/src/mock-nutstore.mjs',
  'packages/wp-sync-2-sync-cycle/src/sync-engine.mjs',
  'packages/wp-sync-2-sync-cycle/src/transport.mjs',
  'packages/wp-sync-2-sync-cycle/support/helpers.mjs',
  'packages/wp-sync-2-sync-cycle/test/s2-01-mock.test.mjs',
  'packages/wp-sync-2-sync-cycle/test/s2-02-bootstrap.test.mjs',
  'packages/wp-sync-2-sync-cycle/test/s2-03-push.test.mjs',
  'packages/wp-sync-2-sync-cycle/test/s2-04-pull.test.mjs',
  'packages/wp-sync-2-sync-cycle/test/s2-05-crash.test.mjs',
  'packages/wp-sync-2-sync-cycle/test/s2-06-convergence.test.mjs',
  'packages/wp-sync-2-sync-cycle/test/s2-07-triggers.test.mjs',
  'packages/wp-sync-2-sync-cycle/test/s2-08-auth-security.test.mjs',
]);

// Authorized by the dispatch but explicitly not created by this Execution step; allowed to be
// absent now and allowed (byte-unconstrained, new file) when the parent later adds it.
export const OPTIONAL_ADDITIONS = Object.freeze([
  'docs/handoffs/WP-SYNC-2/QA_HANDOFF.md',
]);

// The one dispatch-authorized exception: one additive WP-SYNC-1 method and its new tests.
export const APPROVED_REPLACEMENTS = Object.freeze([
  'packages/wp-sync-1-oplog-core/src/replica.mjs',
  'packages/wp-sync-1-oplog-core/test/s1-07-isolation.test.mjs',
]);

const COUNT_CODES = Object.freeze([
  'BASE_TREE_PATH_COUNT',
  'APPROVED_ADDITION_COUNT',
  'APPROVED_ADDITION_PRESENT_COUNT',
  'APPROVED_REPLACEMENT_COUNT',
  'PACKAGE_MJS_COUNT',
  'WORKTREE_PATH_COUNT',
]);
const FORBIDDEN_MODULES = Object.freeze(['net', 'http', 'https', 'dns']);
// Static `import`/`export ... from` a quoted specifier (may span lines) and dynamic import with a
// quoted specifier.
const STATIC_IMPORT_RE = /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]/gm;
const DYNAMIC_IMPORT_RE = /\bimport\s*\(\s*['"]([^'"]+)['"]/g;

class ScopeError extends Error {
  constructor(code, detail = '') {
    super(detail === '' ? code : `${code}: ${detail}`);
    this.name = 'ScopeError';
    this.code = code;
  }
}

function fail(code, detail = '') {
  throw new ScopeError(code, detail);
}

function git(args, { buffer = false } = {}) {
  return spawnSync('git', args, {
    cwd: REPO,
    encoding: buffer ? 'buffer' : 'utf8',
    timeout: 120000,
    maxBuffer: 64 * 1024 * 1024,
  });
}

function gitOk(args, label, options = {}) {
  const result = git(args, options);
  if (result.error) fail(`${label}_GIT_ERROR`, result.error.message);
  if (result.status !== 0) {
    const detail = (result.stderr?.toString() ?? result.stdout?.toString() ?? '').trim().split(/\r?\n/)[0] ?? '';
    fail(`${label}_GIT_FAILED`, `git ${args.join(' ')} exited ${result.status}${detail ? `: ${detail}` : ''}`);
  }
  return result.stdout;
}

function resolveCommit(sha, label) {
  const result = git(['rev-parse', '--verify', '--quiet', `${sha}^{commit}`]);
  if (result.error) fail(`${label}_GIT_ERROR`, result.error.message);
  if (result.status !== 0) fail(`${label}_NOT_A_COMMIT`, sha);
  return result.stdout.trim();
}

function readTree(treeish, label) {
  const stdout = gitOk(['ls-tree', '-r', '-z', treeish], label);
  const files = new Map();
  for (const record of stdout.split('\0')) {
    if (!record) continue;
    const tab = record.indexOf('\t');
    if (tab < 0) fail(`${label}_MALFORMED_RECORD`);
    const meta = record.slice(0, tab).split(' ');
    if (meta.length !== 3) fail(`${label}_MALFORMED_METADATA`);
    const [mode, type, sha] = meta;
    const rel = record.slice(tab + 1);
    if (type !== 'blob') fail(`${label}_NON_REGULAR_ENTRY`, `${rel} (${type})`);
    if (mode !== '100644' && mode !== '100755') fail(`${label}_NON_REGULAR_MODE`, `${rel} (${mode})`);
    if (files.has(rel)) fail(`${label}_DUPLICATE_PATH`, rel);
    files.set(rel, { mode, sha });
  }
  return files;
}

function walkWorktree() {
  const out = [];
  const walk = (absolute, prefix, isRoot) => {
    for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
      if (isRoot && entry.name === '.git') continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(absolute, entry.name), rel, false);
      else if (entry.isFile()) out.push(rel);
      else fail('WORKTREE_NON_REGULAR_PATH', rel);
    }
  };
  walk(REPO, '', true);
  return out;
}

function hashBatch(relativePaths) {
  const hashes = [];
  for (let index = 0; index < relativePaths.length; index += 40) {
    const chunk = relativePaths.slice(index, index + 40);
    const stdout = gitOk(['hash-object', '--no-filters', '--', ...chunk], `HASH_OBJECT_${index}`);
    const lines = stdout.trim().split('\n').filter(Boolean);
    if (lines.length !== chunk.length) fail('HASH_OBJECT_COUNT', `expected ${chunk.length}, got ${lines.length}`);
    hashes.push(...lines);
  }
  return hashes;
}

function readBlob(sha, label) {
  return gitOk(['cat-file', 'blob', sha], label, { buffer: true });
}

function parseStatusCode(error) {
  return error instanceof ScopeError ? error.code : null;
}

/**
 * True when every line of `baseBytes` still appears, in order, in `workBytes`: insertions are
 * allowed anywhere, but changing or deleting an existing line is not. This is the proof that the one
 * dispatch-authorized WP-SYNC-1 method/test change is purely additive.
 */
export function isLineAdditive(baseBytes, workBytes) {
  const baseLines = baseBytes.toString('utf8').split(/\r?\n/);
  const workLines = workBytes.toString('utf8').split(/\r?\n/);
  let matched = 0;
  for (const line of workLines) {
    if (matched < baseLines.length && line === baseLines[matched]) matched += 1;
  }
  return matched === baseLines.length;
}

// --------------------------------------------------------------------------------- candidate model

function buildModel() {
  const baseTree = readTree(BASE, 'BASE_TREE');
  const head = gitOk(['rev-parse', 'HEAD'], 'HEAD').trim();
  const workPaths = walkWorktree();
  const workSet = new Set(workPaths);
  const basePaths = [...baseTree.keys()].sort();
  const present = basePaths.filter((rel) => workSet.has(rel));
  const hashes = hashBatch(present);
  const workHashes = new Map(present.map((rel, index) => [rel, hashes[index]]));
  const baseBytes = new Map();
  const workBytes = new Map();
  for (const rel of APPROVED_REPLACEMENTS) {
    if (baseTree.has(rel)) baseBytes.set(rel, readBlob(baseTree.get(rel).sha, 'BASE_BLOB'));
    if (workSet.has(rel)) workBytes.set(rel, fs.readFileSync(path.join(REPO, rel)));
  }
  return {
    baseTree,
    head,
    workPaths,
    workHashes,
    baseBytes,
    workBytes,
    replacements: [...APPROVED_REPLACEMENTS],
  };
}

function cloneModel(model) {
  return {
    baseTree: new Map([...model.baseTree].map(([rel, meta]) => [rel, { ...meta }])),
    head: model.head,
    workPaths: [...model.workPaths],
    workHashes: new Map(model.workHashes),
    baseBytes: new Map([...model.baseBytes].map(([rel, bytes]) => [rel, Buffer.from(bytes)])),
    workBytes: new Map([...model.workBytes].map(([rel, bytes]) => [rel, Buffer.from(bytes)])),
    replacements: [...model.replacements],
  };
}

/**
 * Pure model verification. Per-path checks (A additions, B replacement allowlist, C Base byte
 * identity, D additive replacements) all run before any count check (E).
 */
export function verifyModel(model) {
  const workSet = new Set(model.workPaths);
  if (workSet.size !== model.workPaths.length) fail('WORKTREE_DUPLICATE_PATH');
  const approvedSet = new Set(APPROVED_ADDITIONS);
  const optionalSet = new Set(OPTIONAL_ADDITIONS);

  // A. Additions and unexpected paths, one path at a time.
  for (const rel of APPROVED_ADDITIONS) {
    if (model.baseTree.has(rel)) fail('APPROVED_ADDITION_EXISTS_IN_BASE', rel);
  }
  for (const rel of model.workPaths) {
    if (model.baseTree.has(rel)) continue;
    if (approvedSet.has(rel) || optionalSet.has(rel)) continue;
    if (rel.startsWith(PACKAGE_PREFIX)) fail('UNAPPROVED_PACKAGE_PATH', rel);
    fail('UNEXPECTED_WORKTREE_PATH', rel);
  }
  for (const rel of APPROVED_ADDITIONS) {
    if (!workSet.has(rel)) fail('MISSING_APPROVED_ADDITION', rel);
  }

  // B. The replacement allowlist is closed and explicit. An over-broad replacement is a path-level
  // failure, even when every count is unchanged.
  const observedReplacements = new Set(model.replacements);
  for (const rel of observedReplacements) {
    if (!APPROVED_REPLACEMENTS.includes(rel)) fail('APPROVED_REPLACEMENT_PATH_NOT_ALLOWED', rel);
  }
  for (const rel of APPROVED_REPLACEMENTS) {
    if (!model.baseTree.has(rel)) fail('APPROVED_REPLACEMENT_NOT_IN_BASE', rel);
    if (!workSet.has(rel)) fail('APPROVED_REPLACEMENT_MISSING', rel);
  }

  // C. Every Base path is byte-identical unless it is an allowed replacement.
  for (const [rel, meta] of model.baseTree) {
    if (!workSet.has(rel)) fail('BASE_PATH_MISSING', rel);
    if (model.workHashes.get(rel) === meta.sha) continue;
    if (observedReplacements.has(rel)) continue;
    fail('PROTECTED_PATH_MODIFIED', rel);
  }

  // D. Allowed replacements are additive only: no existing line changed or removed.
  for (const rel of APPROVED_REPLACEMENTS) {
    const baseBytes = model.baseBytes.get(rel);
    const workBytes = model.workBytes.get(rel);
    if (baseBytes === undefined || workBytes === undefined) fail('APPROVED_REPLACEMENT_BYTES_MISSING', rel);
    if (!isLineAdditive(baseBytes, workBytes)) fail('APPROVED_REPLACEMENT_NOT_ADDITIVE', rel);
  }

  // E. Counts, only after every per-path check has passed.
  const optionalPresent = model.workPaths.filter((rel) => optionalSet.has(rel));
  if (model.baseTree.size !== BASE_TREE_PATHS) {
    fail('BASE_TREE_PATH_COUNT', `${model.baseTree.size} (expected ${BASE_TREE_PATHS})`);
  }
  if (APPROVED_ADDITIONS.length !== DECLARED_ADDITION_COUNT) {
    fail('APPROVED_ADDITION_COUNT', `${APPROVED_ADDITIONS.length}`);
  }
  if (approvedSet.size !== APPROVED_ADDITIONS.length) fail('APPROVED_ADDITION_DUPLICATE');
  if (APPROVED_REPLACEMENTS.length !== DECLARED_REPLACEMENT_COUNT) fail('APPROVED_REPLACEMENT_COUNT');
  if (new Set(APPROVED_REPLACEMENTS).size !== APPROVED_REPLACEMENTS.length) fail('APPROVED_REPLACEMENT_DUPLICATE');
  const presentApproved = model.workPaths.filter((rel) => approvedSet.has(rel));
  if (presentApproved.length !== APPROVED_ADDITIONS.length) {
    fail('APPROVED_ADDITION_PRESENT_COUNT', `${presentApproved.length} (expected ${APPROVED_ADDITIONS.length})`);
  }
  const expectedWorkCount = model.baseTree.size + APPROVED_ADDITIONS.length + optionalPresent.length;
  if (model.workPaths.length !== expectedWorkCount) {
    fail('WORKTREE_PATH_COUNT', `${model.workPaths.length} (expected ${expectedWorkCount})`);
  }
  return { optionalPresent };
}

// ---------------------------------------------------------------------------------- real-repo audit

function verifyIdentity() {
  const base = resolveCommit(BASE, 'BASE');
  const head = gitOk(['rev-parse', 'HEAD'], 'HEAD').trim();
  const branch = gitOk(['symbolic-ref', '--quiet', '--short', 'HEAD'], 'BRANCH').trim();
  if (branch !== BRANCH) fail('BRANCH_MISMATCH', `${branch} (expected ${BRANCH})`);
  if (head !== base) {
    const ancestor = git(['merge-base', '--is-ancestor', BASE, head]);
    if (ancestor.error) fail('BASE_ANCESTRY_GIT_ERROR', ancestor.error.message);
    if (ancestor.status !== 0) fail('HEAD_NOT_DESCENDANT_OF_BASE', head);
  }
  return { base, head, branch };
}

function verifyCommittedScope(baseTree) {
  const head = gitOk(['rev-parse', 'HEAD'], 'HEAD').trim();
  if (head === BASE) return [];
  const committed = gitOk(['diff', '--name-only', BASE, head], 'COMMITTED_DIFF')
    .split('\n').map((line) => line.trim()).filter(Boolean);
  const allowed = new Set([...APPROVED_ADDITIONS, ...OPTIONAL_ADDITIONS, ...APPROVED_REPLACEMENTS]);
  for (const rel of committed) {
    if (!allowed.has(rel)) fail('UNEXPECTED_COMMITTED_PATH', rel);
  }
  const headTree = readTree(head, 'HEAD_TREE');
  for (const rel of APPROVED_REPLACEMENTS) {
    if (!committed.includes(rel)) continue;
    const entry = headTree.get(rel);
    if (!entry) fail('COMMITTED_REPLACEMENT_MISSING', rel);
    if (!isLineAdditive(readBlob(baseTree.get(rel).sha, 'BASE_BLOB'), readBlob(entry.sha, 'HEAD_BLOB'))) {
      fail('COMMITTED_REPLACEMENT_NOT_ADDITIVE', rel);
    }
  }
  return committed;
}

function verifyStatus() {
  const status = gitOk(['status', '--porcelain=v1', '-uall'], 'STATUS');
  const lines = status.split('\n').filter(Boolean);
  const allowed = new Set([...APPROVED_ADDITIONS, ...OPTIONAL_ADDITIONS, ...APPROVED_REPLACEMENTS]);
  for (const line of lines) {
    const code = line.slice(0, 2);
    const rel = line.slice(3).trim();
    if (!allowed.has(rel)) fail('STATUS_PATH_NOT_IN_SCOPE', rel);
    if (code === '??') continue;
    if (!APPROVED_REPLACEMENTS.includes(rel)) fail('TRACKED_OR_STAGED_CHANGE', line);
    if (!APPROVED_REPLACEMENTS.includes(rel)) fail('UNEXPECTED_TRACKED_CHANGE', line);
  }
  return lines;
}

function verifyPackageMetadataAndImports() {
  const files = [];
  const walk = (relative) => {
    const absolute = path.join(REPO, relative);
    for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
      const child = `${relative}/${entry.name}`;
      if (entry.isDirectory()) walk(child);
      else if (entry.isFile() && entry.name.endsWith('.mjs')) files.push(child);
      else if (!entry.isFile()) fail('PACKAGE_NON_REGULAR_PATH', child);
    }
  };
  for (const directory of ['src', 'scripts', 'support', 'test']) walk(`${PACKAGE_PREFIX}${directory}`);
  if (files.length !== PACKAGE_MJS_COUNT) {
    fail('PACKAGE_MJS_COUNT', `${files.length} (expected ${PACKAGE_MJS_COUNT})`);
  }
  for (const relative of files) {
    const source = fs.readFileSync(path.join(REPO, relative), 'utf8');
    const specifiers = [
      ...source.matchAll(STATIC_IMPORT_RE),
      ...source.matchAll(DYNAMIC_IMPORT_RE),
    ].map((match) => match[1]);
    for (const specifier of specifiers) {
      const bare = specifier.startsWith('node:') ? specifier.slice('node:'.length) : specifier;
      if (FORBIDDEN_MODULES.includes(bare)) fail('FORBIDDEN_NETWORK_IMPORT', `${relative}: ${specifier}`);
      if (!(specifier.startsWith('node:') || specifier.startsWith('./') || specifier.startsWith('../'))) {
        fail('NON_BUILTIN_IMPORT', `${relative}: ${specifier}`);
      }
    }
    // Network APIs are forbidden in shipped code (src/); tests may mention them only as strings.
    if (relative.includes('/src/')) {
      if (/\bfetch\s*\(/.test(source)) fail('NETWORK_CALL_FORBIDDEN', relative);
      if (/\bnew\s+WebSocket\b/.test(source)) fail('NETWORK_CALL_FORBIDDEN', relative);
      if (/\bXMLHttpRequest\b/.test(source)) fail('NETWORK_CALL_FORBIDDEN', relative);
    }
  }
  const metadata = JSON.parse(fs.readFileSync(path.join(REPO, PACKAGE_PREFIX, 'package.json'), 'utf8'));
  if (metadata.name !== 'wp-sync-2-sync-cycle') fail('PACKAGE_NAME_MISMATCH', metadata.name ?? '(missing)');
  if (metadata.type !== 'module') fail('PACKAGE_NOT_ESM');
  if (metadata.private !== true) fail('PACKAGE_NOT_PRIVATE');
  if (Object.keys(metadata.dependencies ?? {}).length > 0) fail('PACKAGE_DEPENDENCIES_NOT_EMPTY');
  if (Object.keys(metadata.devDependencies ?? {}).length > 0) fail('PACKAGE_DEV_DEPENDENCIES_NOT_EMPTY');
  if (!/22\.23\.5/.test(String(metadata.engines?.node))) fail('PACKAGE_ENGINE_MISSING');
}

// ------------------------------------------------------------------------------ negative self-checks

function expectFailure(model, expectedCode, name) {
  try {
    verifyModel(model);
  } catch (error) {
    const code = parseStatusCode(error);
    if (code === null) throw error;
    if (code !== expectedCode) {
      fail('NEGATIVE_CHECK_WRONG_REASON', `${name}: expected ${expectedCode}, got ${error.message}`);
    }
    if (COUNT_CODES.includes(code)) fail('NEGATIVE_CHECK_COUNT_BASED', `${name}: ${code}`);
    return error;
  }
  fail('NEGATIVE_CHECK_DID_NOT_FAIL', name);
}

export function runNegativeSelfChecks(model) {
  const replacement = APPROVED_REPLACEMENTS[0];
  const results = [];

  // 1. One existing line of an approved replacement is modified (same paths, same counts).
  const modifiedReplacement = cloneModel(model);
  const originalText = modifiedReplacement.baseBytes.get(replacement).toString('utf8');
  const firstNewline = originalText.indexOf('\n');
  modifiedReplacement.workBytes.set(
    replacement,
    Buffer.from(`// mutated existing line\n${originalText.slice(firstNewline + 1)}`, 'utf8'),
  );
  modifiedReplacement.workHashes.set(replacement, 'f'.repeat(40));
  results.push({
    name: 'modified-approved-replacement',
    error: expectFailure(modifiedReplacement, 'APPROVED_REPLACEMENT_NOT_ADDITIVE', 'modified-approved-replacement'),
  });

  // 2. One extra unapproved path inside the package.
  const extraPath = cloneModel(model);
  const extraRelative = `${PACKAGE_PREFIX}src/extra-module.mjs`;
  extraPath.workPaths.push(extraRelative);
  extraPath.workHashes.set(extraRelative, 'e'.repeat(40));
  results.push({
    name: 'extra-path',
    error: expectFailure(extraPath, 'UNAPPROVED_PACKAGE_PATH', 'extra-path'),
  });

  // 3. One extra approved replacement (an over-broad allowlist), with counts unchanged.
  const extraReplacement = cloneModel(model);
  extraReplacement.replacements.push('README.md');
  extraReplacement.workHashes.set('README.md', 'd'.repeat(40));
  results.push({
    name: 'extra-approved-replacement',
    error: expectFailure(extraReplacement, 'APPROVED_REPLACEMENT_PATH_NOT_ALLOWED', 'extra-approved-replacement'),
  });

  // 4. One protected Base path modified (same paths and counts).
  const protectedModification = cloneModel(model);
  protectedModification.workHashes.set('README.md', 'c'.repeat(40));
  results.push({
    name: 'modified-protected-path',
    error: expectFailure(protectedModification, 'PROTECTED_PATH_MODIFIED', 'modified-protected-path'),
  });

  for (const result of results) console.log(`NEGATIVE_CHECK_OK ${result.name} reason=${result.error.code}`);
  console.log(`NEGATIVE_SELF_CHECKS_OK checks=${results.length}`);
  return results;
}

// -------------------------------------------------------------------------------------------- main

function audit() {
  const args = process.argv.slice(2);
  const selfTest = args.includes('--self-test') || args.includes('--negative');
  for (const argument of args) {
    if (argument !== '--self-test' && argument !== '--negative') fail('UNEXPECTED_ARGUMENTS', argument);
  }
  const { base, head, branch } = verifyIdentity();
  const baseTree = readTree(BASE, 'BASE_TREE');
  const model = buildModel();
  const { optionalPresent } = verifyModel(model);
  const committed = verifyCommittedScope(baseTree);
  const statusLines = verifyStatus();
  verifyPackageMetadataAndImports();
  if (selfTest) runNegativeSelfChecks(model);
  console.log('CANDIDATE_SCOPE_OK');
  console.log(
    `base=${base} head=${head} branch=${branch} basePaths=${baseTree.size} `
    + `approvedAdditions=${APPROVED_ADDITIONS.length} approvedReplacements=${APPROVED_REPLACEMENTS.length} `
    + `optionalPresent=${optionalPresent.length}/${OPTIONAL_ADDITIONS.length} `
    + `committedChanges=${committed.length} worktreePaths=${model.workPaths.length} statusLines=${statusLines.length}`,
  );
}

function main() {
  try {
    audit();
  } catch (error) {
    if (error instanceof ScopeError) {
      console.error(`CANDIDATE_SCOPE_FAILED: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    console.error(`CANDIDATE_SCOPE_ERROR: ${error && error.stack ? error.stack : error}`);
    process.exitCode = 2;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
