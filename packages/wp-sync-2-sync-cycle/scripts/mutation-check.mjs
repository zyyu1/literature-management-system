#!/usr/bin/env node
// WP-SYNC-2 mutation driver (Execution self-check; NOT independent QA). Node builtins only.
//
// Every mutant is a copy of both packages in the OS temp directory with one or more exact text
// replacements in the WP-SYNC-2 sources. The driver runs the named test files and requires (a) a
// non-zero exit and (b) a failing test whose title matches the mutant's `expect`.
// The repository itself is never written to.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = fileURLToPath(new URL('../', import.meta.url));
const REPO = path.resolve(PKG, '../..');
const ALL_TESTS = [
  'test/s2-01-mock.test.mjs',
  'test/s2-02-bootstrap.test.mjs',
  'test/s2-03-push.test.mjs',
  'test/s2-04-pull.test.mjs',
  'test/s2-05-crash.test.mjs',
  'test/s2-06-convergence.test.mjs',
  'test/s2-07-triggers.test.mjs',
  'test/s2-08-auth-security.test.mjs',
];

function scratchBase() {
  for (const base of [os.tmpdir(), path.resolve(REPO, '..')]) {
    try {
      const probe = fs.mkdtempSync(path.join(base, 'wp-sync-2-probe-'));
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
    what: 'skip the GET-back hash comparison and trust the upload',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '        const actual = sha256Hex(fetched.bytes);\n',
      to: '        const actual = record.sha256;\n',
    }],
    files: ['test/s2-03-push.test.mjs'],
    expect: /S2-03 a corrupted upload is detected/,
  },
  {
    id: 'M02',
    what: 'reuse the corrupted segment name instead of picking a new one',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '    for (let attempt = 0; attempt < 16 && name === record.name; attempt += 1) {\n      name = this.#newSegmentName(record.firstSeq);\n    }\n',
      to: '    for (let attempt = 0; attempt < 16 && name === record.name; attempt += 1) {\n      name = record.name;\n    }\n',
    }],
    files: ['test/s2-03-push.test.mjs'],
    expect: /S2-03 a corrupted upload is detected/,
  },
  {
    id: 'M03',
    what: 'write HEAD after a mismatch without refusing the upload (hash check disabled)',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '        if (actual !== record.sha256) {\n',
      to: '        if (false) {\n',
    }],
    files: ['test/s2-03-push.test.mjs'],
    expect: /S2-03 a corrupted upload is detected/,
  },
  {
    id: 'M04',
    what: 'trust If-None-Match: * and skip the pre-PUT name GET',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '        const probe = await this.#get(this.#segmentPath(record.name));\n',
      to: '        const probe = { status: 404 };\n',
    }],
    files: ['test/s2-03-push.test.mjs'],
    expect: /S2-03 a name collision/,
  },
  {
    id: 'M05',
    what: 'continue past a missing listed segment and apply later segments',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: "        if (segmentResponse.status === 404) {\n          // A missing listed segment stops this device for this cycle; later segments wait.\n          complete = false;\n          this.#log('pull.segment-missing', { remoteId, segment: entry.name });\n          break;\n        }\n",
      to: "        if (segmentResponse.status === 404) {\n          this.#log('pull.segment-missing', { remoteId, segment: entry.name });\n          continue;\n        }\n",
    }],
    files: ['test/s2-04-pull.test.mjs'],
    expect: /S2-04 a missing listed segment/,
  },
  {
    id: 'M06',
    what: 'update the remote HEAD ETag cache before ingesting the segments',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '      const fetched = new Set(this.#store.fetchedSegmentNames(remoteId));\n',
      to: '      if (etag !== null) this.#store.setRemoteHeadEtag(remoteId, etag);\n      const fetched = new Set(this.#store.fetchedSegmentNames(remoteId));\n',
    }],
    files: ['test/s2-04-pull.test.mjs'],
    expect: /S2-04 a missing listed segment/,
  },
  {
    id: 'M07',
    what: 'drop the crash-recovery re-check for a verified segment',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: "      if (record.state === 'uploaded' || (record.state === 'verified' && !verifiedThisDrive)) {\n",
      to: "      if (record.state === 'uploaded') {\n",
    }],
    files: ['test/s2-05-crash.test.mjs'],
    expect: /S2-05 crash before the HEAD PUT/,
  },
  {
    id: 'M08',
    what: 'reuse a seq after a restart by dropping the restored lastSeq',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '      this.#replica.restoreLocal(own, { pending: unpacked });\n',
      to: '      this.#replica.restoreLocal(own, { pending: unpacked });\n      this.#replica.lastSeq = 0;\n',
    }],
    files: ['test/s2-05-crash.test.mjs'],
    expect: /S2-05 crash after the segment PUT/,
  },
  {
    id: 'M09',
    what: 'write segments into another device\'s subtree',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '  #segmentPath(name) {\n    return `${this.#ownDeviceRoot()}/ops/${name}`;\n  }\n',
      to: "  #segmentPath(name) {\n    return `${this.#root}/devices/${'b'.repeat(32)}/ops/${name}`;\n  }\n",
    }],
    files: ['test/s2-03-push.test.mjs'],
    expect: /S2-03 push never writes outside/,
  },
  {
    id: 'M10',
    what: 'expose DELETE on the transport and delete an orphaned segment',
    edits: [
      {
        file: 'src/transport.mjs',
        from: '    mkcol(path) {\n      return call(\'mkcol\', [path]);\n    },\n  });\n',
        to: "    mkcol(path) {\n      return call('mkcol', [path]);\n    },\n    delete(path) {\n      return call('delete', [path]);\n    },\n  });\n",
      },
      {
        file: 'src/sync-engine.mjs',
        from: '  async #discardOrphan(record) {\n    void record;\n  }\n',
        to: '  async #discardOrphan(record) {\n    await this.transport.delete(this.#segmentPath(record.name));\n  }\n',
      },
    ],
    files: ['test/s2-08-auth-security.test.mjs'],
    expect: /S2-08 the transport interface has no delete method/,
  },
  {
    id: 'M11',
    what: 'retry a manual sync after a 401 instead of stopping',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '    if (this.#state === ENGINE_STATE.AUTH_REQUIRED) return Promise.reject(new AuthRequiredError());\n',
      to: '    if (false) return Promise.reject(new AuthRequiredError());\n',
    }, {
      file: 'src/sync-engine.mjs',
      from: '    if (this.#state === ENGINE_STATE.AUTH_REQUIRED) throw new AuthRequiredError();\n',
      to: '    if (false) throw new AuthRequiredError();\n',
    }],
    files: ['test/s2-08-auth-security.test.mjs'],
    expect: /S2-08 a 401 stops every cycle/,
  },
  {
    id: 'M12',
    what: 'run two sync cycles concurrently by bypassing single-flight',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '    if (this.#running !== null) {\n      this.#queued = true;\n      return this.#running;\n    }\n',
      to: '    if (false) {\n      this.#queued = true;\n      return this.#running;\n    }\n',
    }],
    files: ['test/s2-07-triggers.test.mjs'],
    expect: /S2-07 manual syncNow is single-flight/,
  },
  {
    id: 'M13',
    what: 'mark the segment listed before its HEAD write succeeds',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '        const published = await this.#publishSegment(record);\n        if (!published.alreadyListed) await this.#hook(\'after-head-put\', { segment: record.name });\n        record = this.#store.setSegmentState(record.id, \'listed\');\n',
      to: '        record = this.#store.setSegmentState(record.id, \'listed\');\n        const published = await this.#publishSegment(record);\n        if (!published.alreadyListed) await this.#hook(\'after-head-put\', { segment: record.name });\n',
    }],
    files: ['test/s2-03-push.test.mjs'],
    expect: /S2-03 a transient HEAD failure/,
  },
  {
    id: 'M14',
    what: 'update the seen vector before the remote segments are ingested',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '      const fetched = new Set(this.#store.fetchedSegmentNames(remoteId));\n',
      to: '      this.#store.setSeen(remoteId, head.lastSeq);\n      const fetched = new Set(this.#store.fetchedSegmentNames(remoteId));\n',
    }],
    files: ['test/s2-04-pull.test.mjs'],
    expect: /S2-04 a missing listed segment/,
  },
  {
    id: 'M15',
    what: 'apply a segment past a HEAD hash/membership check',
    edits: [{
      file: 'src/sync-engine.mjs',
      from: '        try {\n          verifySegment(head, entry.name, segmentResponse.bytes);\n        } catch (error) {\n',
      to: '        try {\n          void verifySegment;\n        } catch (error) {\n',
    }],
    files: ['test/s2-04-pull.test.mjs'],
    expect: /S2-04 a hash-mismatching segment/,
  },
];

function copyPackages(root) {
  const packages = path.join(root, 'packages');
  fs.mkdirSync(packages, { recursive: true });
  fs.cpSync(PKG, path.join(packages, 'wp-sync-2-sync-cycle'), { recursive: true });
  fs.cpSync(path.join(REPO, 'packages/wp-sync-1-oplog-core'), path.join(packages, 'wp-sync-1-oplog-core'), { recursive: true });
  return path.join(packages, 'wp-sync-2-sync-cycle');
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
  delete env.S2_06_SEED;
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
  const root = fs.mkdtempSync(path.join(SCRATCH, 'wp-sync-2-baseline-'));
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
    const mutantRoot = fs.mkdtempSync(path.join(SCRATCH, `wp-sync-2-${mutant.id}-`));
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
