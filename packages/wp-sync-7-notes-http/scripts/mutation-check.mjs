import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const root = fileURLToPath(new URL('../../../', import.meta.url));
const pkg = 'wp-sync-7-notes-http';
const ROUTES = 'src/routes.mjs';
const SERVER = 'src/server.mjs';
const C = 'S7-03 conflict summary, local marker, authorization and exact resolve set';
const R = 'S7-02 write preconditions, exact replay and renderer parity';
const S = 'S7-06 sync status and single-flight manual trigger';
const B = 'S7-09 worst-case JSON fits body-only cap with exact limit rejection';
const MUTANTS = [
  ['allow-conflict-put', ROUTES, "      if (current.conflict) return result(409, errorBody('NOTE_IN_CONFLICT'));\n", '', C, 'S7_CONFLICT_PUT'],
  ['etag-in-conflict', ROUTES, 'return result(200, summarize(tuple, view));', 'return result(200, summarize(tuple, view), { headers: etag(view.versions[0].versionId) });', C, 'S7_CONFLICT_NO_ETAG'],
  ['skip-based-on', ROUTES, 'if (basedOn.length !== currentHeads.length || basedOn.some((id, index) => id !== currentHeads[index]))', 'if (false)', C, 'S7_BASED_ON'],
  ['premature-synced', ROUTES, "pre.create ? 201 : 200, { revision, syncState: 'saved-local' }", "pre.create ? 201 : 200, { revision, syncState: 'synced' }", R, 'S7_WRITE_LOCAL'],
  ['keep-delete', ROUTES, "if (version.kind === 'delete') return result(409, errorBody('KEEP_DELETE_REFUSED'));", '', 'S7-05 delete and unreadable heads cannot be kept', 'S7_KEEP_DELETE'],
  ['no-resolve-csrf', SERVER, 'sessions.checkCsrf(auth.session, req.headers[', "if (name !== 'resolve') sessions.checkCsrf(auth.session, req.headers[", C, 'S7_RESOLVE_CSRF'],
  ['no-sync-csrf', SERVER, 'sessions.checkCsrf(auth.session, req.headers[', "if (name !== 'syncNow') sessions.checkCsrf(auth.session, req.headers[", S, 'S7_SYNC_CSRF'],
  ['workspace-resolve', ROUTES, "method !== 'GET' && principal.role !== 'OWNER'", "name !== 'resolve' && method !== 'GET' && principal.role !== 'OWNER'", C, 'S7_WORKSPACE_RESOLVE'],
  ['export-conflict', ROUTES, "    if (view.conflict) fail(409, 'NOTE_IN_CONFLICT');\n", '', C, 'S7_CONFLICT_EXPORT'],
  ['replay-mismatch', 'src/ledger.mjs', "if (prior.signature !== signature) throw new Denial(409, 'OPERATION_ID_REUSE');", '', R, 'S7_REPLAY_FINGERPRINT'],
  ['status-username', ROUTES, '{ state, pendingOps: pending, conflicts, lastSyncedHlc }', "{ state, pendingOps: pending, conflicts, lastSyncedHlc, username: 'example' }", S, 'S7_STATUS_PUBLIC'],
  ['reverse-versions', ROUTES, 'note.versions.map((version)', '[...note.versions].reverse().map((version)', C, 'S7_THIS_DEVICE'],
  ['include-fields-in-summary', ROUTES, '      fieldDigests: version.readable', '      fields: version.fields, fieldDigests: version.readable', C, 'S7_SUMMARY_WITHOUT_TEXT'],
  ['serve-other-version', ROUTES, 'snapshot(tuple)?.heads.find((head) => head.versionId === revision)', 'snapshot(tuple)?.heads[0]', R, 'S7_OLD_VERSION_REFUSED'],
  ['this-device-everywhere', ROUTES, 'thisDevice: version.deviceId === localDevice,', 'thisDevice: true,', C, 'S7_THIS_DEVICE'],
  ['large-cap-everywhere', SERVER, 'response.noteBody || response.replay ? noteBodyResponseBudgetBytes : responseBudgetBytes', 'noteBodyResponseBudgetBytes', B, 'S7_OTHER_CAP'],
  ['no-version-cap', SERVER, 'if (bytes.length > cap)', "if (name !== 'version' && bytes.length > cap)", B, 'S7_BODY_CAP'],
];

const scratch = mkdtempSync(join(tmpdir(), 'wp-sync7-mutants-'));
try {
  const packages = join(scratch, 'packages');
  const target = join(packages, pkg);
  mkdirSync(packages);
  cpSync(join(root, 'packages', pkg), target, { recursive: true });
  for (const name of ['wp-01-synthetic-auth-api', 'wp-02-project-paper-read', 'wp-03-guarded-r1-writes', 'wp-04-research-notes-r1',
    'wp-sync-1-oplog-core', 'wp-sync-2-sync-cycle', 'wp-sync-3-notes-bridge', 'wp-sync-4-http-transport', 'wp-sync-6-keychain']) {
    symlinkSync(join(root, 'packages', name), join(packages, name), 'dir');
  }
  for (const [name, file, before, after, label, diagnostic] of MUTANTS) {
    const path = join(target, file);
    const input = readFileSync(join(root, 'packages', pkg, file), 'utf8');
    assert.equal(input.split(before).length, 2, name + ' edit must match once');
    writeFileSync(path, input.replace(before, () => after));
    try {
      const args = ['--test', '--test-concurrency=1', '--test-name-pattern=^' + label + '$', 'test/routes.test.mjs'];
      const result = spawnSync(process.execPath, args, { cwd: target, encoding: 'utf8', timeout: 8000 });
      const output = result.stdout + result.stderr;
      assert.ifError(result.error);
      assert.equal(result.status, 1, name + ': ' + output);
      assert.ok(output.split('\n').some((line) => /^not ok \d+ - /.test(line) && line.endsWith(label)), name + ': ' + output);
      assert.ok(output.includes('# fail 1') && output.includes(diagnostic), name + ': ' + output);
      const patchSha256 = createHash('sha256').update(JSON.stringify({ file, before, after })).digest('hex');
      console.log('MUTANT=KILLED ' + name + ' exit=1 patchSha256=' + patchSha256 + ' test=' + label + ' assertion=' + diagnostic);
    } finally { writeFileSync(path, input); }
  }
  console.log('MUTATION_SUMMARY killed=' + MUTANTS.length + '/' + MUTANTS.length);
} finally { rmSync(scratch, { recursive: true, force: true }); }
