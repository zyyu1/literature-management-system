#!/usr/bin/env node
// WP-SYNC-1 — explicit, read-only candidate-scope audit.
//
// This is deliberately NOT a `node --test` file (its name and location keep it outside Node's default
// discovery). It proves, using Git plumbing/read commands and Node builtins only:
//
//   1. the immutable Base 142412f51c26dc6f62d837cca31291310c80737f is resolvable, HEAD is still that
//      exact commit (this branch has no commit yet) and the branch is exec/WP-SYNC-1-oplog-core;
//   2. `git status --porcelain` contains only untracked additions inside the approved package (and,
//      once it exists, the separately authorized docs/handoffs/WP-SYNC-1/QA_HANDOFF.md);
//   3. every one of the 320 Base paths still exists in the working tree and is byte-identical
//      (`git hash-object --no-filters` equals the Base blob id);
//   4. the only working-tree paths that are not in Base are the explicitly enumerated 20 package
//      paths (no wildcard rule) plus the optional QA handoff;
//   5. the package declares no dependencies and its sources import only `node:` builtins or relative
//      modules; `net`, `http`, `https` and `dns` are never imported.
//
// It fails closed on every mismatch, rejects extra arguments, and never writes to the repository.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const BASE = '142412f51c26dc6f62d837cca31291310c80737f';
const BRANCH = 'exec/WP-SYNC-1-oplog-core';
const PACKAGE_PREFIX = 'packages/wp-sync-1-oplog-core/';

const BASE_TREE_PATHS = 320;

export const APPROVED_ADDITIONS = Object.freeze([
  'packages/wp-sync-1-oplog-core/README.md',
  'packages/wp-sync-1-oplog-core/package.json',
  'packages/wp-sync-1-oplog-core/scripts/mutation-check.mjs',
  'packages/wp-sync-1-oplog-core/scripts/verify-candidate-scope.mjs',
  'packages/wp-sync-1-oplog-core/src/canonical.mjs',
  'packages/wp-sync-1-oplog-core/src/graph.mjs',
  'packages/wp-sync-1-oplog-core/src/head.mjs',
  'packages/wp-sync-1-oplog-core/src/hlc.mjs',
  'packages/wp-sync-1-oplog-core/src/ids.mjs',
  'packages/wp-sync-1-oplog-core/src/op.mjs',
  'packages/wp-sync-1-oplog-core/src/replica.mjs',
  'packages/wp-sync-1-oplog-core/src/segment.mjs',
  'packages/wp-sync-1-oplog-core/test/s1-01-codecs.test.mjs',
  'packages/wp-sync-1-oplog-core/test/s1-02-hlc.test.mjs',
  'packages/wp-sync-1-oplog-core/test/s1-03-segment-head.test.mjs',
  'packages/wp-sync-1-oplog-core/test/s1-04-graph.test.mjs',
  'packages/wp-sync-1-oplog-core/test/s1-05-resolve.test.mjs',
  'packages/wp-sync-1-oplog-core/test/s1-06-convergence.test.mjs',
  'packages/wp-sync-1-oplog-core/test/s1-07-isolation.test.mjs',
  'packages/wp-sync-1-oplog-core/support/helpers.mjs',
]);

// Authorized by the dispatch (§1) but explicitly not created by this candidate step; allowed to be
// absent now and allowed (byte-unconstrained, new file) if a later step adds it.
export const OPTIONAL_ADDITIONS = Object.freeze([
  'docs/handoffs/WP-SYNC-1/QA_HANDOFF.md',
]);

const FORBIDDEN_MODULES = Object.freeze(['net', 'http', 'https', 'dns']);
const IMPORT_RE = /\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;

class ScopeError extends Error {}
function fail(reason) {
  throw new ScopeError(reason);
}

function git(args) {
  return spawnSync('git', args, {
    cwd: REPO, encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024,
  });
}

function gitOk(args, label) {
  const result = git(args);
  if (result.error) fail(`${label}: git could not run: ${result.error.message}`);
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim().split(/\r?\n/)[0] || '';
    fail(`${label}: git ${args.join(' ')} exited ${result.status}${detail ? `: ${detail}` : ''}`);
  }
  return result.stdout;
}

function resolveCommit(sha, label) {
  const result = git(['rev-parse', '--verify', '--quiet', `${sha}^{commit}`]);
  if (result.error) fail(`${label}: git could not run: ${result.error.message}`);
  if (result.status !== 0) fail(`${label}_NOT_A_COMMIT: ${sha}`);
  const full = result.stdout.trim();
  if (full !== sha) fail(`${label}_NOT_THE_FULL_SHA: ${sha}`);
  return full;
}

function readTree(treeish, label) {
  const stdout = gitOk(['ls-tree', '-r', '-z', treeish], label);
  const files = new Map();
  for (const record of stdout.split('\0')) {
    if (!record) continue;
    const tab = record.indexOf('\t');
    if (tab < 0) fail(`${label}_MALFORMED_TREE_RECORD`);
    const meta = record.slice(0, tab).split(' ');
    if (meta.length !== 3) fail(`${label}_MALFORMED_TREE_METADATA`);
    const [mode, type, sha] = meta;
    const rel = record.slice(tab + 1);
    if (type !== 'blob') fail(`${label}_NON_REGULAR_ENTRY: ${rel} (${type})`);
    if (mode !== '100644' && mode !== '100755') fail(`${label}_NON_REGULAR_MODE: ${rel} (${mode})`);
    if (files.has(rel)) fail(`${label}_DUPLICATE_PATH: ${rel}`);
    files.set(rel, { mode, sha });
  }
  return files;
}

function hashBatch(rels) {
  const hashes = [];
  for (let index = 0; index < rels.length; index += 40) {
    const chunk = rels.slice(index, index + 40);
    const stdout = gitOk(['hash-object', '--no-filters', '--', ...chunk], `HASH_OBJECT_${index}`);
    const lines = stdout.trim().split('\n').filter(Boolean);
    if (lines.length !== chunk.length) fail(`HASH_OBJECT_COUNT: expected ${chunk.length}, got ${lines.length}`);
    hashes.push(...lines);
  }
  return hashes;
}

function walkWorktree() {
  const out = [];
  function walk(absolute, prefix, isRoot) {
    for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
      if (isRoot && entry.name === '.git') continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(path.join(absolute, entry.name), rel, false);
      } else if (entry.isFile()) {
        out.push(rel);
      } else {
        fail(`WORKTREE_NON_REGULAR_PATH: ${rel}`);
      }
    }
  }
  walk(REPO, '', true);
  return out;
}

function verifyRepositoryIdentity() {
  resolveCommit(BASE, 'BASE');
  const head = gitOk(['rev-parse', 'HEAD'], 'HEAD').trim();
  const branch = gitOk(['symbolic-ref', '--quiet', '--short', 'HEAD'], 'BRANCH').trim();
  if (branch !== BRANCH) fail(`BRANCH_MISMATCH: ${branch} (expected ${BRANCH})`);
  const ancestor = git(['merge-base', '--is-ancestor', BASE, head]);
  if (ancestor.error) fail(`BASE_ANCESTRY: git could not run: ${ancestor.error.message}`);
  if (ancestor.status !== 0) fail(`HEAD_NOT_DESCENDANT_OF_BASE: ${head}`);
  return { head, branch };
}

// Committed delta Base..HEAD may contain only the approved package additions and the optional
// docs handoff. (At the pre-commit stage HEAD == BASE, so the list is empty.)
function verifyCommittedScope() {
  const committed = gitOk(['diff', '--name-only', BASE, 'HEAD'], 'COMMITTED_DIFF')
    .split('\n').map((line) => line.trim()).filter(Boolean);
  const allowed = new Set([...APPROVED_ADDITIONS, ...OPTIONAL_ADDITIONS]);
  for (const rel of committed) {
    if (!allowed.has(rel)) fail(`UNEXPECTED_COMMITTED_PATH: ${rel}`);
  }
  return committed;
}

function verifyStatus(allowed) {
  const status = gitOk(['status', '--porcelain=v1', '-uall'], 'STATUS');
  const lines = status.split('\n').filter(Boolean);
  for (const line of lines) {
    const match = /^\?\? (.+)$/.exec(line);
    if (!match) fail(`TRACKED_OR_STAGED_CHANGE: ${line}`);
    const rel = match[1];
    if (!allowed.has(rel)) fail(`UNEXPECTED_STATUS_PATH: ${rel}`);
  }
  return lines;
}

function verifyScope(baseTree, workFiles, trackedStatus) {
  if (APPROVED_ADDITIONS.length !== 20) {
    fail(`APPROVED_ADDITION_COUNT: ${APPROVED_ADDITIONS.length} (expected 20)`);
  }
  const approved = new Set(APPROVED_ADDITIONS);
  if (approved.size !== APPROVED_ADDITIONS.length) fail('APPROVED_ADDITION_DUPLICATE');
  const optional = new Set(OPTIONAL_ADDITIONS);
  for (const rel of APPROVED_ADDITIONS) {
    if (baseTree.has(rel)) fail(`APPROVED_ADDITION_EXISTS_IN_BASE: ${rel}`);
  }
  for (const rel of OPTIONAL_ADDITIONS) {
    if (baseTree.has(rel)) fail(`OPTIONAL_ADDITION_EXISTS_IN_BASE: ${rel}`);
  }

  const workSet = new Set(workFiles);
  if (workSet.size !== workFiles.length) fail('WORKTREE_DUPLICATE_PATH');
  const approvedPresent = [];
  const optionalPresent = [];
  for (const rel of workFiles) {
    if (baseTree.has(rel)) continue;
    if (approved.has(rel)) {
      approvedPresent.push(rel);
      continue;
    }
    if (optional.has(rel)) {
      optionalPresent.push(rel);
      continue;
    }
    if (rel.startsWith(PACKAGE_PREFIX)) fail(`UNAPPROVED_PACKAGE_PATH: ${rel}`);
    fail(`UNEXPECTED_WORKTREE_PATH: ${rel}`);
  }
  for (const rel of APPROVED_ADDITIONS) {
    if (!workSet.has(rel)) fail(`MISSING_APPROVED_ADDITION: ${rel}`);
  }
  if (approvedPresent.length !== APPROVED_ADDITIONS.length) {
    fail(`APPROVED_ADDITION_PRESENT_COUNT: ${approvedPresent.length} (expected ${APPROVED_ADDITIONS.length})`);
  }
  const allowed = new Set([...APPROVED_ADDITIONS, ...OPTIONAL_ADDITIONS]);
  for (const line of trackedStatus) {
    const rel = line.slice(3);
    if (!allowed.has(rel)) fail(`STATUS_PATH_NOT_IN_SCOPE: ${rel}`);
  }
  return { optionalPresent };
}

function verifyBaseByteIdentity(baseTree, workSet) {
  if (baseTree.size !== BASE_TREE_PATHS) {
    fail(`BASE_TREE_PATH_COUNT: ${baseTree.size} (expected ${BASE_TREE_PATHS})`);
  }
  const basePaths = [...baseTree.keys()].sort();
  const missing = basePaths.filter((rel) => !workSet.has(rel));
  if (missing.length > 0) fail(`BASE_PATH_MISSING: ${missing[0]} (${missing.length} missing Base path(s))`);
  const hashes = hashBatch(basePaths);
  basePaths.forEach((rel, index) => {
    if (hashes[index] !== baseTree.get(rel).sha) {
      fail(`BASE_PATH_CHANGED: ${rel} (${hashes[index]} != ${baseTree.get(rel).sha})`);
    }
  });
}

function assertNoNetworkImports() {
  const files = [];
  for (const directory of ['src', 'scripts']) {
    const absolute = path.join(REPO, PACKAGE_PREFIX, directory);
    for (const name of fs.readdirSync(absolute).sort()) {
      if (name.endsWith('.mjs')) files.push(path.join(absolute, name));
    }
  }
  if (files.length !== 10) fail(`PACKAGE_SOURCE_COUNT: ${files.length} (expected 10)`);
  const forbidden = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const rel = path.relative(REPO, file).replaceAll('\\', '/');
    for (const match of source.matchAll(IMPORT_RE)) {
      const specifier = match[1];
      const bare = specifier.startsWith('node:') ? specifier.slice('node:'.length) : specifier;
      if (FORBIDDEN_MODULES.includes(bare)) forbidden.push(`${rel}: ${specifier}`);
      if (!(specifier.startsWith('node:') || specifier.startsWith('./') || specifier.startsWith('../'))) {
        fail(`NON_BUILTIN_IMPORT: ${rel}: ${specifier}`);
      }
    }
  }
  if (forbidden.length > 0) fail(`FORBIDDEN_NETWORK_IMPORT: ${forbidden[0]}`);
  const metadata = JSON.parse(fs.readFileSync(path.join(REPO, PACKAGE_PREFIX, 'package.json'), 'utf8'));
  if ((metadata.dependencies ?? null) === null) fail('PACKAGE_DEPENDENCIES_MISSING_FIELD');
  if (Object.keys(metadata.dependencies ?? {}).length > 0) fail('PACKAGE_DEPENDENCIES_NOT_EMPTY');
  if (Object.keys(metadata.devDependencies ?? {}).length > 0) fail('PACKAGE_DEV_DEPENDENCIES_NOT_EMPTY');
  if (metadata.type !== 'module') fail('PACKAGE_NOT_ESM');
}

function audit() {
  if (process.argv.length > 2) fail(`UNEXPECTED_ARGUMENTS: ${process.argv.slice(2).join(' ')}`);
  const { head, branch } = verifyRepositoryIdentity();
  const committed = verifyCommittedScope();
  const baseTree = readTree(BASE, 'BASE_TREE');
  const workFiles = walkWorktree();
  const workSet = new Set(workFiles);
  const allowedStatus = new Set([...APPROVED_ADDITIONS, ...OPTIONAL_ADDITIONS]);
  const trackedStatus = verifyStatus(allowedStatus);
  const { optionalPresent } = verifyScope(baseTree, workFiles, trackedStatus);
  verifyBaseByteIdentity(baseTree, workSet);
  assertNoNetworkImports();
  console.log('CANDIDATE_SCOPE_OK');
  console.log(`base=${BASE} head=${head} branch=${branch}`);
  console.log(`basePaths=${baseTree.size} approvedAdditions=${APPROVED_ADDITIONS.length} optionalPresent=${optionalPresent.length}/${OPTIONAL_ADDITIONS.length} worktreePaths=${workFiles.length}`);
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

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
