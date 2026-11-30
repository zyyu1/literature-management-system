#!/usr/bin/env node
// WP-SYNC-3 mutation driver (Execution self-check; NOT independent QA). Node builtins only.
//
// Every mutant is a copy of the package (plus the read-only WP-02/WP-04/WP-SYNC-1/WP-SYNC-2
// packages and the frozen WP-02 fixture) in the OS temp directory with one or more exact text
// replacements in this package's sources. The driver runs the named test files and requires (a) a
// non-zero exit and (b) a failing test whose title matches the mutant's `expect`. The repository
// itself is never written to.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = fileURLToPath(new URL('../', import.meta.url));
const REPO = path.resolve(PKG, '../..');
const DEPENDENCY_PACKAGES = Object.freeze([
  'wp-02-project-paper-read',
  'wp-04-research-notes-r1',
  'wp-sync-1-oplog-core',
  'wp-sync-2-sync-cycle',
]);
const ALL_TESTS = Object.freeze([
  'test/s3-01-note-id.test.mjs',
  'test/s3-02-codec.test.mjs',
  'test/s3-03-local-write-read.test.mjs',
  'test/s3-05-conflict.test.mjs',
  'test/s3-07-delete-vs-edit.test.mjs',
]);

function scratchBase() {
  for (const base of [os.tmpdir(), path.resolve(REPO, '..')]) {
    try {
      const probe = fs.mkdtempSync(path.join(base, 'wp-sync-3-probe-'));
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
    what: 'derive the noteId from a non-canonical tuple encoding',
    edits: [{
      file: 'src/note-id.mjs',
      from: "  const digest = createHash('sha256').update(canonicalJson(tuple), 'utf8').digest('hex');\n",
      to: "  const digest = createHash('sha256').update(JSON.stringify([tuple.ownerScope, tuple.libraryType, tuple.libraryId, tuple.itemKey]), 'utf8').digest('hex');\n",
    }],
    files: ['test/s3-01-note-id.test.mjs'],
    expect: /S3-01 the note id is a pure canonical tuple hash/,
  },
  {
    id: 'M02',
    what: 'skip the lone-surrogate text rule',
    edits: [{
      file: 'src/note-body.mjs',
      from: '  if (hasLoneSurrogate(value)) {\n',
      to: '  if (false) {\n',
    }],
    files: ['test/s3-02-codec.test.mjs'],
    expect: /S3-02 a lone surrogate/,
  },
  {
    id: 'M03',
    what: 'normalise CRLF to LF when copying field text (byte fidelity lost)',
    edits: [{
      file: 'src/note-body.mjs',
      from: '  for (const key of NOTE_KEYS) copy[key] = fields[key];\n',
      to: "  for (const key of NOTE_KEYS) copy[key] = fields[key].replace(/\\r\\n/g, '\\n');\n",
    }],
    files: ['test/s3-02-codec.test.mjs'],
    expect: /S3-02 text is byte-identical/,
  },
  {
    id: 'M04',
    what: 'allow a write while the note is in conflict',
    edits: [{
      file: 'src/note-service.mjs',
      from: "    if (snapshot !== null && snapshot.heads.length > 1) {\n      fail('NOTE_IN_CONFLICT', 'the note is in conflict; resolve it before writing', { noteId });\n    }\n",
      to: "    if (false) {\n      fail('NOTE_IN_CONFLICT', 'the note is in conflict; resolve it before writing', { noteId });\n    }\n",
    }],
    files: ['test/s3-05-conflict.test.mjs'],
    expect: /S3-05 a write while the note is conflicted/,
  },
  {
    id: 'M05',
    what: 'mark an undecodable head as readable instead of an unreadable version',
    edits: [{
      file: 'src/note-service.mjs',
      from: '  if (!decoded.readable) return view;\n',
      to: '  if (!decoded.readable) {\n    view.fields = {};\n    view.readable = true;\n    return view;\n  }\n',
    }],
    files: ['test/s3-02-codec.test.mjs'],
    expect: /S3-02 a malformed remote body/,
  },
  {
    id: 'M06',
    what: 'return conflicting versions in reverse (non-deterministic) order',
    edits: [{
      file: 'src/note-service.mjs',
      from: '      const versions = snapshot.heads.map((head) => headView(head));\n',
      to: '      const versions = snapshot.heads.map((head) => headView(head)).reverse();\n',
    }],
    files: ['test/s3-05-conflict.test.mjs'],
    expect: /S3-05 both devices show both versions/,
  },
  {
    id: 'M07',
    what: 'allow keeping a delete head (LIM-SYNC1-1 broken)',
    edits: [{
      file: 'src/note-service.mjs',
      from: "      if (target.kind === 'delete') {\n",
      to: '      if (false) {\n',
    }],
    files: ['test/s3-07-delete-vs-edit.test.mjs'],
    expect: /S3-07 keeping the delete head is refused/,
  },
  {
    id: 'M08',
    what: 'export a conflicted note by taking its first head',
    edits: [{
      file: 'src/note-service.mjs',
      from: "    if (snapshot.heads.length > 1) {\n      fail('NOTE_IN_CONFLICT', 'the note is in conflict; export needs a single saved head', { noteId });\n    }\n",
      to: "    if (false) {\n      fail('NOTE_IN_CONFLICT', 'the note is in conflict; export needs a single saved head', { noteId });\n    }\n",
    }],
    files: ['test/s3-05-conflict.test.mjs'],
    expect: /S3-05 export is refused while the note is conflicted/,
  },
  {
    id: 'M09',
    what: 'skip the body codec in write, so invalid fields create an op',
    edits: [{
      file: 'src/note-service.mjs',
      from: '\n    const body = this.#encode(tuple, fields);\n',
      to: '\n    const body = fields;\n',
    }],
    files: ['test/s3-03-local-write-read.test.mjs'],
    expect: /S3-03 invalid fields are refused/,
  },
  {
    id: 'M10',
    what: 'skip engine.notifySave() after a successful update',
    edits: [{
      file: 'src/note-service.mjs',
      from: '      op = this.#engine.editNote(noteId, body);\n    }\n    this.#engine.notifySave();\n',
      to: '      op = this.#engine.editNote(noteId, body);\n    }\n',
    }],
    files: ['test/s3-03-local-write-read.test.mjs'],
    expect: /S3-03 every successful write creates exactly one op/,
  },
  {
    id: 'M11',
    what: 'measure the 16 KiB field limit in UTF-16 code units instead of UTF-8 bytes',
    edits: [{
      file: 'src/note-body.mjs',
      from: "  const bytes = Buffer.byteLength(value, 'utf8');\n  if (bytes > MAX_FIELD_BYTES) {\n",
      to: '  const bytes = value.length;\n  if (bytes > MAX_FIELD_BYTES) {\n',
    }],
    files: ['test/s3-02-codec.test.mjs'],
    expect: /S3-02 the UTF-8 limits/,
  },
  {
    id: 'M12',
    what: 'allow U+0000 in a field value',
    edits: [{
      file: 'src/note-body.mjs',
      from: "  if (value.includes('\\u0000')) {\n",
      to: '  if (false) {\n',
    }],
    files: ['test/s3-02-codec.test.mjs'],
    expect: /S3-02 U\+0000/,
  },
  {
    id: 'M13',
    what: 'accept a stale ifRevision on update',
    edits: [{
      file: 'src/note-service.mjs',
      from: "      if (singleHead.versionId !== mode.ifRevision) {\n        fail('STALE_REVISION', 'ifRevision does not match the single current head', {\n          currentRevision: singleHead.versionId,\n        });\n      }\n",
      to: "      if (false) {\n        fail('STALE_REVISION', 'ifRevision does not match the single current head', {\n          currentRevision: singleHead.versionId,\n        });\n      }\n",
    }],
    files: ['test/s3-03-local-write-read.test.mjs'],
    expect: /S3-03 a stale or missing precondition/,
  },
  {
    id: 'M14',
    what: 'allow create over an existing note (NOTE_EXISTS never raised)',
    edits: [{
      file: 'src/note-service.mjs',
      from: "      if (visible) fail('NOTE_EXISTS', 'a note already exists for this paper tuple', { currentRevision: singleHead.versionId });\n",
      to: "      if (false) fail('NOTE_EXISTS', 'a note already exists for this paper tuple', { currentRevision: singleHead.versionId });\n",
    }],
    files: ['test/s3-03-local-write-read.test.mjs'],
    expect: /S3-03 a second create is refused/,
  },
  {
    id: 'M15',
    what: 'skip the WP-02 libraryId validation',
    edits: [{
      file: 'src/note-id.mjs',
      from: '  if (!LIBRARY_ID_RE.test(libraryId)) {\n',
      to: '  if (false) {\n',
    }],
    files: ['test/s3-01-note-id.test.mjs'],
    expect: /S3-01 every invalid tuple part/,
  },
  {
    id: 'M16',
    what: 'skip the 48 KiB total text limit',
    edits: [{
      file: 'src/note-body.mjs',
      from: '  if (total > MAX_TOTAL_BYTES) {\n',
      to: '  if (false) {\n',
    }],
    files: ['test/s3-02-codec.test.mjs'],
    expect: /S3-02 the UTF-8 limits/,
  },
  {
    id: 'M17',
    what: 'use the first head instead of the WP-SYNC-1 default head for conflict fields',
    edits: [{
      file: 'src/note-service.mjs',
      from: '\n        fields: decodedFieldsOrNull(snapshot.displayBody),',
      to: '\n        fields: decodedFieldsOrNull(snapshot.heads[0].body),',
    }],
    files: ['test/s3-07-delete-vs-edit.test.mjs'],
    expect: /S3-07 an edit beats a concurrent delete/,
  },
  {
    id: 'M18',
    what: 'report a non-null revision for a conflicted note in list()',
    edits: [{
      file: 'src/note-service.mjs',
      from: '          revision: conflicted ? null : snapshot.heads[0].versionId,\n',
      to: '          revision: snapshot.heads[0].versionId,\n',
    }],
    files: ['test/s3-05-conflict.test.mjs'],
    expect: /S3-05 both devices show both versions/,
  },
];

function copyPackages(root) {
  const packages = path.join(root, 'packages');
  fs.mkdirSync(packages, { recursive: true });
  fs.cpSync(PKG, path.join(packages, 'wp-sync-3-notes-bridge'), { recursive: true });
  for (const name of DEPENDENCY_PACKAGES) {
    fs.cpSync(path.join(REPO, 'packages', name), path.join(packages, name), { recursive: true });
  }
  const fixtureDir = path.join(root, 'docs', 'handoffs', 'WP-02', 'fixtures');
  fs.mkdirSync(fixtureDir, { recursive: true });
  fs.copyFileSync(
    path.join(REPO, 'docs', 'handoffs', 'WP-02', 'fixtures', 'wp02.v1.json'),
    path.join(fixtureDir, 'wp02.v1.json'),
  );
  return path.join(packages, 'wp-sync-3-notes-bridge');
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
  delete env.S3_10_SEED;
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...files], {
    cwd, encoding: 'utf8', timeout: 300000, env,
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

function main() {
  const root = fs.mkdtempSync(path.join(SCRATCH, 'wp-sync-3-baseline-'));
  let baseline;
  try {
    const packageDir = copyPackages(root);
    baseline = runSuite(packageDir, ALL_TESTS);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log(`BASELINE exit=${baseline.status} failing=${baseline.failed.length} files=${ALL_TESTS.length}`);
  if (baseline.status !== 0) {
    console.log('BASELINE_NOT_GREEN');
    for (const title of baseline.failed) console.log(`  baseline failing: ${title}`);
    process.exit(2);
  }

  const results = [];
  for (const mutant of MUTANTS) {
    const mutantRoot = fs.mkdtempSync(path.join(SCRATCH, `wp-sync-3-${mutant.id}-`));
    let verdict;
    let detail = '';
    try {
      const packageDir = copyPackages(mutantRoot);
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
      fs.rmSync(mutantRoot, { recursive: true, force: true });
    }
    results.push({ ...mutant, verdict });
    console.log(`${mutant.id} ${verdict} — ${mutant.what} — ${detail}`);
  }
  const killed = results.filter((result) => result.verdict === 'KILLED').length;
  console.log(`MUTATION_SUMMARY killed=${killed}/${results.length}`);
  process.exit(killed === results.length ? 0 : 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
