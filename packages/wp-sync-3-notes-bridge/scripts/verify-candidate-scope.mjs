#!/usr/bin/env node
// WP-SYNC-3 candidate-scope audit (same pattern as the WP-SYNC-1 / WP-SYNC-2 audits).
//
// It proves, using Git plumbing/read commands and Node builtins only:
//   1. the immutable Base 6fc4a71a3a1b26d6bbae6af30f38fbc67cff867f resolves, this branch is
//      exec/WP-SYNC-3-notes-bridge, and HEAD is Base or a descendant that only touches allowed paths;
//   2. every one of the 373 Base paths still exists in the working tree and is byte-identical: no
//      existing package is changed, moved or deleted (there is no approved replacement at all). A
//      Windows autocrlf checkout may store a text file as the exact CRLF expansion of its Base blob;
//      that one, cryptographically determined form is accepted and counted, and every other byte
//      difference is refused (see isPureCrlfExpansion).
//   3. the only new paths are the 19 enumerated package files plus the optional QA handoff;
//   4. the package declares no dependencies and imports only `node:` builtins or relative modules;
//      `net`, `http`, `https` and `dns` are never imported and no network call is present;
//   5. the package reuses the existing authorities by read-only relative import (WP-02 catalog,
//      WP-SYNC-1 canonical JSON, WP-04 export renderer) instead of copying them;
//   6. status contains only the allowed untracked additions.
//
// Ordering matters: every per-path check runs BEFORE any count check, so an extra path or a modified
// protected path is reported with its own dedicated reason, never as a count.
//
// `--negative` (alias `--self-test`) builds six mutated copies of the observed candidate model and
// asserts each fails with its own dedicated reason. The modified-path, protected-path, replacement
// and over-broad-replacement cases are count-neutral; the extra-path and missing-path cases are
// path-level (a count cannot express them). No negative check may be killed by a count code.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const BASE = '6fc4a71a3a1b26d6bbae6af30f38fbc67cff867f';
const BRANCH = 'exec/WP-SYNC-3-notes-bridge';
const PACKAGE_PREFIX = 'packages/wp-sync-3-notes-bridge/';
const BASE_TREE_PATHS = 373;
const PACKAGE_MJS_COUNT = 17;
const PACKAGE_FILE_COUNT = 19;
const DECLARED_ADDITION_COUNT = 19;
const DECLARED_REPLACEMENT_COUNT = 0;

export const APPROVED_ADDITIONS = Object.freeze([
  `${PACKAGE_PREFIX}README.md`,
  `${PACKAGE_PREFIX}package.json`,
  `${PACKAGE_PREFIX}scripts/mutation-check.mjs`,
  `${PACKAGE_PREFIX}scripts/verify-candidate-scope.mjs`,
  `${PACKAGE_PREFIX}src/export.mjs`,
  `${PACKAGE_PREFIX}src/note-body.mjs`,
  `${PACKAGE_PREFIX}src/note-id.mjs`,
  `${PACKAGE_PREFIX}src/note-service.mjs`,
  `${PACKAGE_PREFIX}support/notes.mjs`,
  `${PACKAGE_PREFIX}test/s3-01-note-id.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-02-codec.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-03-local-write-read.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-04-two-device-sync.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-05-conflict.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-06-resolve.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-07-delete-vs-edit.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-08-restart.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-09-export.test.mjs`,
  `${PACKAGE_PREFIX}test/s3-10-convergence.test.mjs`,
]);

// Authorized by the dispatch but explicitly not created by this Execution step: allowed to be absent
// now and allowed (byte-unconstrained, new file) when the parent later adds it.
export const OPTIONAL_ADDITIONS = Object.freeze([
  'docs/handoffs/WP-SYNC-3/QA_HANDOFF.md',
]);

// The dispatch allows zero changes outside the new package. The list is closed and empty, and the
// verifier still proves that any replacement goes through an explicit allowlist plus an additive-only
// check, so an over-broad or non-additive replacement can never pass silently.
export const APPROVED_REPLACEMENTS = Object.freeze([]);

const COUNT_CODES = Object.freeze([
  'BASE_TREE_PATH_COUNT',
  'APPROVED_ADDITION_COUNT',
  'APPROVED_ADDITION_PRESENT_COUNT',
  'APPROVED_REPLACEMENT_COUNT',
  'PACKAGE_MJS_COUNT',
  'PACKAGE_FILE_COUNT',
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

function git(args, { buffer = false, input = undefined } = {}) {
  return spawnSync('git', args, {
    cwd: REPO,
    encoding: buffer ? undefined : 'utf8',
    timeout: 120000,
    maxBuffer: 64 * 1024 * 1024,
    ...(input === undefined ? {} : { input }),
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

/** Read many Base blobs in one `git cat-file --batch` call. */
function readBlobsBatch(shas, label) {
  if (shas.length === 0) return [];
  const result = git(['cat-file', '--batch'], { buffer: true, input: `${shas.join('\n')}\n` });
  if (result.error) fail(`${label}_GIT_ERROR`, result.error.message);
  if (result.status !== 0) fail(`${label}_GIT_FAILED`, (result.stderr?.toString() ?? '').trim());
  const stdout = result.stdout;
  const blobs = [];
  let offset = 0;
  for (const sha of shas) {
    const newline = stdout.indexOf(10, offset);
    if (newline < 0) fail(`${label}_MALFORMED_BATCH`, sha);
    const header = stdout.subarray(offset, newline).toString('utf8');
    const parts = header.split(' ');
    if (parts.length !== 3 || parts[1] !== 'blob') fail(`${label}_MALFORMED_BATCH`, header);
    const size = Number(parts[2]);
    const start = newline + 1;
    const end = start + size;
    if (!Number.isSafeInteger(size) || end > stdout.length) fail(`${label}_MALFORMED_BATCH`, header);
    blobs.push(stdout.subarray(start, end));
    offset = end + 1;
  }
  return blobs;
}

function parseStatusCode(error) {
  return error instanceof ScopeError ? error.code : null;
}

/**
 * True when every line of `baseBytes` still appears, in order, in `workBytes`: insertions are
 * allowed anywhere, but changing or deleting an existing line is not.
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

/**
 * True only for the exact CRLF expansion of a Base blob that contains no CR itself: this is what a
 * Windows `core.autocrlf=true` checkout stores for a text file. It is a byte-for-byte function of the
 * Base blob (no content edit can produce it), so accepting it on Windows cannot hide a change.
 */
export function isPureCrlfExpansion(baseBytes, workBytes) {
  if (baseBytes.includes(13)) return false;
  const expanded = Buffer.allocUnsafe(baseBytes.length + countNewlines(baseBytes));
  let offset = 0;
  for (const byte of baseBytes) {
    if (byte === 10) {
      expanded[offset] = 13;
      offset += 1;
    }
    expanded[offset] = byte;
    offset += 1;
  }
  return expanded.equals(workBytes);
}

function countNewlines(bytes) {
  let count = 0;
  for (const byte of bytes) if (byte === 10) count += 1;
  return count;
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
  const checkoutNormalised = new Map();
  const mismatched = present.filter((rel) => workHashes.get(rel) !== baseTree.get(rel).sha);
  const blobs = readBlobsBatch(mismatched.map((rel) => baseTree.get(rel).sha), 'BASE_BLOB_BATCH');
  mismatched.forEach((rel, index) => {
    const work = fs.readFileSync(path.join(REPO, rel));
    if (isPureCrlfExpansion(blobs[index], work)) checkoutNormalised.set(rel, workHashes.get(rel));
  });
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
    checkoutNormalised,
    replacements: [...APPROVED_REPLACEMENTS],
    replacementAllowlist: [...APPROVED_REPLACEMENTS],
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
    checkoutNormalised: new Map(model.checkoutNormalised),
    replacements: [...model.replacements],
    replacementAllowlist: [...model.replacementAllowlist],
  };
}

function packageMjsFiles(model) {
  return model.workPaths
    .filter((rel) => rel.startsWith(PACKAGE_PREFIX) && rel.endsWith('.mjs'))
    .sort();
}

/**
 * Pure model verification. Per-path checks (A additions, B replacements, C Base byte identity, D
 * additive replacements) all run before any count check (E).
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

  // B. The replacement allowlist is closed and explicit (empty for this dispatch).
  const allowlist = model.replacementAllowlist ?? APPROVED_REPLACEMENTS;
  const observedReplacements = new Set(model.replacements);
  for (const rel of observedReplacements) {
    if (!allowlist.includes(rel)) fail('APPROVED_REPLACEMENT_PATH_NOT_ALLOWED', rel);
    if (!model.baseTree.has(rel)) fail('APPROVED_REPLACEMENT_NOT_IN_BASE', rel);
    if (!workSet.has(rel)) fail('APPROVED_REPLACEMENT_MISSING', rel);
  }

  // C. Every Base path is byte-identical unless it is an allowed replacement. A Windows autocrlf
  // checkout stores a text file as the exact CRLF expansion of its Base blob; that single proven form
  // is accepted and counted. Anything else is a protected change: a modified path under an existing
  // package is reported as a protected-package change, every other one as a protected path change.
  // Both are path-level failures, never counts.
  const checkoutNormalised = [];
  for (const [rel, meta] of model.baseTree) {
    if (!workSet.has(rel)) fail('BASE_PATH_MISSING', rel);
    const hash = model.workHashes.get(rel);
    if (hash === undefined) fail('WORKTREE_HASH_MISSING', rel);
    if (hash === meta.sha) continue;
    if (observedReplacements.has(rel)) continue;
    if (model.checkoutNormalised instanceof Map && model.checkoutNormalised.get(rel) === hash) {
      checkoutNormalised.push(rel);
      continue;
    }
    if (rel.startsWith('packages/')) fail('PROTECTED_PACKAGE_MODIFIED', rel);
    fail('PROTECTED_PATH_MODIFIED', rel);
  }

  // D. Allowed replacements are additive only: no existing line changed or removed.
  for (const rel of observedReplacements) {
    const baseBytes = model.baseBytes.get(rel);
    const workBytes = model.workBytes.get(rel);
    if (baseBytes === undefined || workBytes === undefined) fail('APPROVED_REPLACEMENT_BYTES_MISSING', rel);
    if (!isLineAdditive(baseBytes, workBytes)) fail('PROTECTED_PATH_NOT_ADDITIVE', rel);
  }

  // E. Counts, only after every per-path check has passed.
  const optionalPresent = model.workPaths.filter((rel) => optionalSet.has(rel));
  if (model.baseTree.size !== BASE_TREE_PATHS) {
    fail('BASE_TREE_PATH_COUNT', `${model.baseTree.size} (expected ${BASE_TREE_PATHS})`);
  }
  if (APPROVED_ADDITIONS.length !== DECLARED_ADDITION_COUNT) fail('APPROVED_ADDITION_COUNT', `${APPROVED_ADDITIONS.length}`);
  if (approvedSet.size !== APPROVED_ADDITIONS.length) fail('APPROVED_ADDITION_DUPLICATE');
  if (APPROVED_REPLACEMENTS.length !== DECLARED_REPLACEMENT_COUNT) fail('APPROVED_REPLACEMENT_COUNT');
  if (new Set(APPROVED_REPLACEMENTS).size !== APPROVED_REPLACEMENTS.length) fail('APPROVED_REPLACEMENT_DUPLICATE');
  const presentApproved = model.workPaths.filter((rel) => approvedSet.has(rel));
  if (presentApproved.length !== APPROVED_ADDITIONS.length) {
    fail('APPROVED_ADDITION_PRESENT_COUNT', `${presentApproved.length} (expected ${APPROVED_ADDITIONS.length})`);
  }
  const mjs = packageMjsFiles(model);
  if (mjs.length !== PACKAGE_MJS_COUNT) fail('PACKAGE_MJS_COUNT', `${mjs.length} (expected ${PACKAGE_MJS_COUNT})`);
  const packageFiles = model.workPaths.filter((rel) => rel.startsWith(PACKAGE_PREFIX));
  if (packageFiles.length !== PACKAGE_FILE_COUNT) {
    fail('PACKAGE_FILE_COUNT', `${packageFiles.length} (expected ${PACKAGE_FILE_COUNT})`);
  }
  const expectedWorkCount = model.baseTree.size + APPROVED_ADDITIONS.length + optionalPresent.length;
  if (model.workPaths.length !== expectedWorkCount) {
    fail('WORKTREE_PATH_COUNT', `${model.workPaths.length} (expected ${expectedWorkCount})`);
  }
  return { optionalPresent, checkoutNormalised };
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
    if (!APPROVED_REPLACEMENTS.includes(rel)) fail('UNEXPECTED_TRACKED_CHANGE', line);
  }
  return lines;
}

function verifyPackageMetadataAndImports() {
  const files = packageMjsFiles({ workPaths: walkWorktree() });
  if (files.length !== PACKAGE_MJS_COUNT) fail('PACKAGE_MJS_COUNT', `${files.length} (expected ${PACKAGE_MJS_COUNT})`);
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
  // Read-only reuse by import, never a copy of the authorities.
  const noteIdSource = fs.readFileSync(path.join(REPO, `${PACKAGE_PREFIX}src/note-id.mjs`), 'utf8');
  if (!noteIdSource.includes('../../wp-02-project-paper-read/src/catalog.mjs')) {
    fail('WP02_CATALOG_IMPORT_MISSING', 'note-id.mjs must import the WP-02 catalog regexes');
  }
  if (!noteIdSource.includes('../../wp-sync-1-oplog-core/src/canonical.mjs')) {
    fail('WPSYNC1_CANONICAL_IMPORT_MISSING', 'note-id.mjs must import the WP-SYNC-1 canonical JSON');
  }
  if (!noteIdSource.includes('../../wp-sync-1-oplog-core/src/op.mjs')) {
    fail('WPSYNC1_NOTE_ID_RE_IMPORT_MISSING', 'note-id.mjs must check the WP-SYNC-1 NOTE_ID_RE');
  }
  const exportSource = fs.readFileSync(path.join(REPO, `${PACKAGE_PREFIX}src/export.mjs`), 'utf8');
  if (!exportSource.includes('../../wp-04-research-notes-r1/src/export.mjs')) {
    fail('WP04_EXPORT_IMPORT_MISSING', 'export.mjs must import the WP-04 renderer and filename helper');
  }
  if (!exportSource.includes('buildResearchNoteMarkdown') || !exportSource.includes('exportFilename')) {
    fail('WP04_EXPORT_NOT_REUSED', 'export.mjs must reuse buildResearchNoteMarkdown and exportFilename');
  }
  const metadata = JSON.parse(fs.readFileSync(path.join(REPO, PACKAGE_PREFIX, 'package.json'), 'utf8'));
  if (metadata.name !== 'wp-sync-3-notes-bridge') fail('PACKAGE_NAME_MISMATCH', metadata.name ?? '(missing)');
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
  const results = [];
  const mutatedHash = 'f'.repeat(40);

  // 1. modified-path: a Base path is modified (same paths, same counts).
  const modifiedPath = cloneModel(model);
  modifiedPath.workHashes.set('README.md', mutatedHash);
  results.push({
    name: 'modified-path',
    error: expectFailure(modifiedPath, 'PROTECTED_PATH_MODIFIED', 'modified-path'),
  });

  // 2. extra-path: one extra untracked file inside the package.
  const extraPath = cloneModel(model);
  const extraRelative = `${PACKAGE_PREFIX}src/extra-module.mjs`;
  extraPath.workPaths.push(extraRelative);
  extraPath.workHashes.set(extraRelative, mutatedHash);
  results.push({
    name: 'extra-path',
    error: expectFailure(extraPath, 'UNAPPROVED_PACKAGE_PATH', 'extra-path'),
  });

  // 3. protected-path: an existing package file is modified (same paths, same counts).
  const protectedPath = cloneModel(model);
  protectedPath.workHashes.set('packages/wp-sync-2-sync-cycle/src/sync-engine.mjs', mutatedHash);
  results.push({
    name: 'protected-path',
    error: expectFailure(protectedPath, 'PROTECTED_PACKAGE_MODIFIED', 'protected-path'),
  });

  // 4. non-additive replacement: a replacement is allowed only for this negative check, and it
  //    changes an existing line instead of only inserting lines.
  const nonAdditive = cloneModel(model);
  const replacement = 'packages/wp-sync-1-oplog-core/src/replica.mjs';
  const baseBytes = readBlob(nonAdditive.baseTree.get(replacement).sha, 'BASE_BLOB');
  const firstNewline = baseBytes.toString('utf8').indexOf('\n');
  nonAdditive.replacementAllowlist = [replacement];
  nonAdditive.replacements = [replacement];
  nonAdditive.baseBytes.set(replacement, baseBytes);
  nonAdditive.workBytes.set(replacement, Buffer.from(
    `// mutated existing line\n${baseBytes.toString('utf8').slice(firstNewline + 1)}`,
    'utf8',
  ));
  nonAdditive.workHashes.set(replacement, mutatedHash);
  results.push({
    name: 'non-additive-replacement',
    error: expectFailure(nonAdditive, 'PROTECTED_PATH_NOT_ADDITIVE', 'non-additive-replacement'),
  });

  // 5. missing-path: a protected Base path has been deleted (path-level, not a count).
  const missingPath = cloneModel(model);
  missingPath.workPaths = missingPath.workPaths.filter((rel) => rel !== 'docs/DECISION_BOARD.md');
  results.push({
    name: 'missing-path',
    error: expectFailure(missingPath, 'BASE_PATH_MISSING', 'missing-path'),
  });

  // 6. over-broad replacement: an extra approved replacement with unchanged counts.
  const overBroad = cloneModel(model);
  overBroad.replacements.push('README.md');
  overBroad.workHashes.set('README.md', 'e'.repeat(40));
  results.push({
    name: 'over-broad-replacement',
    error: expectFailure(overBroad, 'APPROVED_REPLACEMENT_PATH_NOT_ALLOWED', 'over-broad-replacement'),
  });

  for (const result of results) console.log(`NEGATIVE_CHECK_OK ${result.name} reason=${result.error.code}`);
  console.log(`NEGATIVE_SELF_CHECKS_OK checks=${results.length}`);
  return results;
}

// -------------------------------------------------------------------------------------------- main

function audit() {
  const args = process.argv.slice(2);
  const selfTest = args.includes('--negative') || args.includes('--self-test');
  for (const argument of args) {
    if (argument !== '--negative' && argument !== '--self-test') fail('UNEXPECTED_ARGUMENTS', argument);
  }
  const { base, head, branch } = verifyIdentity();
  const baseTree = readTree(BASE, 'BASE_TREE');
  const model = buildModel();
  const { optionalPresent, checkoutNormalised } = verifyModel(model);
  const committed = verifyCommittedScope(baseTree);
  const statusLines = verifyStatus();
  verifyPackageMetadataAndImports();
  if (selfTest) runNegativeSelfChecks(model);
  console.log('CANDIDATE_SCOPE_OK');
  console.log(
    `base=${base} head=${head} branch=${branch} basePaths=${baseTree.size} `
    + `approvedAdditions=${APPROVED_ADDITIONS.length} approvedReplacements=${APPROVED_REPLACEMENTS.length} `
    + `optionalPresent=${optionalPresent.length}/${OPTIONAL_ADDITIONS.length} `
    + `committedChanges=${committed.length} worktreePaths=${model.workPaths.length} `
    + `statusLines=${statusLines.length} checkoutCrlfPaths=${checkoutNormalised.length}`,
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
