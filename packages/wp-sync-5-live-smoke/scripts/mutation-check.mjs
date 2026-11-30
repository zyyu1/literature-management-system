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
const pkg = 'packages/wp-sync-5-live-smoke';
const shell = 'docs/handoffs/WP-SYNC-5/run-smoke.sh';
const GATE = 'S5-01 approval, checkout and credential rules refuse before a connection';
const TRACE = 'S5-06 trace rejects DELETE and strips arbitrary keys';
const MUTANTS = [
  ['skip-head-binding', 'src/gate.mjs', " || match[2] !== head.slice(0, 7)", '', GATE, 'S5_GATE_GATE_HEAD'],
  ['allow-dirty-tree', 'src/gate.mjs', "if (clean !== true)", 'if (false)', GATE, 'S5_GATE_GATE_DIRTY'],
  ['reuse-vault-id', 'src/gate.mjs', "if (typeof claimVault !== 'function' || claimVault(vaultId) !== true)", 'if (false)', GATE, 'S5_VAULT_REPLAY_REFUSED'],
  ['allow-other-live-origin', 'src/gate.mjs', ' : baseUrl !== LIVE)', ' : false)', 'S5-01 live origin is exact and checked without HTTP', 'S5_LIVE_ORIGIN_REFUSED'],
  ['remove-request-ceiling', 'src/budget.mjs', "if (requests >= caps.requests) stop('BUDGET_REQUESTS');\n    if (uploadBytes + bytes", 'if (uploadBytes + bytes', 'S5-04 caps stop before the next request and reserve upload bytes exactly', 'S5_REQUEST_CAP'],
  ['timeout-is-go', 'src/trace.mjs', "if (row.kind === 'OPERATIONAL') return 'INCONCLUSIVE';", "if (row.kind === 'OPERATIONAL') return 'GO';", 'S5-03 a 120-second visibility timeout is INCONCLUSIVE', 'S5_TIMEOUT_NOT_GO'],
  ['remove-byte-assertion', 'src/smoke.mjs', 'sameBytes(left.fields, ORIGINAL) && sameBytes(right.fields, ORIGINAL)', 'true', 'S5-03 semantic failure S3 is NO-GO', 'S5_SEMANTIC_S3'],
  ['trace-header', 'src/trace.mjs', 'status, ms: Math.round(ms), step }', 'status, ms: Math.round(ms), step, header: arguments[0].header }', TRACE, 'S5_TRACE_ALLOWLIST'],
  ['trace-username', 'src/trace.mjs', 'status, ms: Math.round(ms), step }', 'status, ms: Math.round(ms), step, user: arguments[0].user }', TRACE, 'S5_TRACE_ALLOWLIST'],
  ['skip-unset', shell, '  unset LMS_WEBDAV_USER LMS_WEBDAV_PASSWORD', '  :', 'S5-05 exit cleanup clears both vars for normal and error exits', 'S5_EXIT_ENV_CLEARED'],
  ['skip-marker-check', shell, 'set -o noclobber; printf', 'printf', 'S5-05 marker stops the second invocation atomically', 'S5_MARKER_REPLAY_REFUSED'],
];

const scratch = mkdtempSync(join(tmpdir(), 'wp-sync5-mutants-'));
try {
  const target = join(scratch, pkg);
  mkdirSync(join(scratch, 'packages'));
  cpSync(join(root, pkg), target, { recursive: true });
  mkdirSync(join(scratch, 'docs/handoffs/WP-SYNC-5'), { recursive: true });
  cpSync(join(root, shell), join(scratch, shell));
  for (const name of ['wp-01-synthetic-auth-api', 'wp-sync-1-oplog-core', 'wp-sync-2-sync-cycle',
    'wp-sync-3-notes-bridge', 'wp-sync-4-http-transport']) {
    symlinkSync(join(root, 'packages', name), join(scratch, 'packages', name), 'dir');
  }
  for (const [name, file, before, after, label, diagnostic] of MUTANTS) {
    const relative = file === shell ? file : pkg + '/' + file;
    const path = join(scratch, relative);
    const source = readFileSync(join(root, relative), 'utf8');
    assert.equal(source.split(before).length, 2, name + ' edit must match once');
    writeFileSync(path, source.replace(before, () => after));
    try {
      const fileName = label.startsWith('S5-05') ? 'test/run-script.test.mjs' : 'test/smoke.test.mjs';
      const args = ['--test', '--test-concurrency=1', '--test-name-pattern=^' + label + '$', fileName];
      const result = spawnSync(process.execPath, args, { cwd: target, encoding: 'utf8', timeout: 10_000 });
      const output = result.stdout + result.stderr;
      assert.ifError(result.error);
      assert.equal(result.status, 1, name + ': ' + output);
      assert.ok(output.split('\n').some((line) => /^not ok \d+ - /.test(line) && line.endsWith(label)), name + ': ' + output);
      assert.ok(output.includes('# fail 1') && output.includes(diagnostic), name + ': ' + output);
      const patchSha256 = createHash('sha256').update(JSON.stringify({ file, before, after })).digest('hex');
      console.log('MUTANT=KILLED ' + name + ' exit=1 patchSha256=' + patchSha256 + ' test=' + label + ' assertion=' + diagnostic);
    } finally {
      writeFileSync(path, source);
    }
  }
  console.log('MUTATION_SUMMARY killed=' + MUTANTS.length + '/' + MUTANTS.length);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
