import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from '../support/local-process.mjs';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const root = fileURLToPath(new URL('../../../', import.meta.url));
const pkg = 'wp-sync-6-keychain';
const TARGETS = 'src/targets.mjs';
const WINDOWS = 'src/windows-credential-backend.mjs';
const FLOW = 'src/device-credentials.mjs';
const SCOPES = 'S6-01 memory contract and strict production/test scope';
const SUBPROCESS = 'S6-02 exact PowerShell invocation and Unicode secret only in stdin';
const FAILURES = 'S6-02 malformed, oversized and unsuccessful replies stay secret-free';
const ROTATE = 'S6-03 rotation updates engine provider and forget affects only its target';
const VALIDATE = 'credentialTarget(parts[1], parts[2], scope) !== target';
const MUTANTS = [
  ['argv-secret', WINDOWS, 'launch(executable, ARGS, {', 'launch(executable, [...ARGS, request.secret64], {', SUBPROCESS, 'S6_SECRET_ARGV'],
  ['env-secret', WINDOWS, "windowsHide: true, env, stdio:", "windowsHide: true, env: { ...env, INJECTED: request.secret64 }, stdio:", SUBPROCESS, 'S6_SECRET_ENV'],
  ['production-test-prefix', TARGETS, VALIDATE, '(' + VALIDATE + " && !(scope === 'production' && parts[0] === 'LMS-TEST'))", SCOPES, 'S6_PROD_REJECTS_TEST'],
  ['other-prefix', TARGETS, VALIDATE, '(' + VALIDATE + " && parts[0] !== 'OUTSIDE')", SCOPES, 'S6_REJECT_OTHER_PREFIX'],
  ['no-timeout', WINDOWS, "setTimeout(() => fail('KEYCHAIN_TIMEOUT'), timeoutMs)", "setTimeout(() => fail('KEYCHAIN_TIMEOUT'), timeoutMs + 500)", 'S6-02 process timeout rejects with a fixed code', 'S6_TIMEOUT'],
  ['no-output-limit', WINDOWS, "if (outputSize > maxOutputBytes) return fail('KEYCHAIN_BAD_OUTPUT');", '', FAILURES, 'S6_OUTPUT_LIMIT'],
  ['error-secret', WINDOWS, 'reject(new KeychainError(code));', "reject(Object.assign(new KeychainError(code), { leaked: request.secret64 }));", FAILURES, 'S6_ERROR_REDACTED'],
  ['unguarded-enroll', FLOW, "if (replace !== true && await keychain.get(target) !== null)", 'if (false)', 'S6-03 enroll protects existing entries and open reads exactly once', 'S6_ENROLL_EXCLUSIVE'],
  ['skip-provider-update', FLOW, 'engine.setCredentialProvider(() => secret);', '', ROTATE, 'S6_ENGINE_PROVIDER'],
  ['forget-sibling', FLOW, '() => keychain.delete(target)', "() => keychain.delete(target.slice(0, -32) + 'b'.repeat(32))", ROTATE, 'S6_FORGET_EXACT'],
];

const scratch = mkdtempSync(join(tmpdir(), 'wp-sync6-mutants-'));
try {
  const packages = join(scratch, 'packages');
  const target = join(packages, pkg);
  mkdirSync(packages);
  cpSync(join(root, 'packages', pkg), target, { recursive: true });
  for (const name of ['wp-01-synthetic-auth-api', 'wp-sync-2-sync-cycle']) {
    symlinkSync(join(root, 'packages', name), join(packages, name), 'dir');
  }
  for (const [name, file, before, after, label, diagnostic] of MUTANTS) {
    const path = join(target, file);
    const input = readFileSync(join(root, 'packages', pkg, file), 'utf8');
    assert.equal(input.split(before).length, 2, name + ' edit must match once');
    writeFileSync(path, input.replace(before, () => after));
    try {
      const args = ['--test', '--test-concurrency=1', '--test-name-pattern=^' + label + '$', 'test/keychain.test.mjs'];
      const result = spawnSync(process.execPath, args, { cwd: target, encoding: 'utf8', timeout: 5000 });
      const output = result.stdout + result.stderr;
      assert.ifError(result.error);
      assert.equal(result.status, 1, name + ': ' + output);
      assert.ok(output.split('\n').some((line) => /^not ok \d+ - /.test(line) && line.endsWith(label)), name + ': ' + output);
      assert.ok(output.includes('# fail 1') && output.includes(diagnostic), name + ': ' + output);
      const patchSha256 = createHash('sha256').update(JSON.stringify({ file, before, after })).digest('hex');
      console.log('MUTANT=KILLED ' + name + ' exit=1 patchSha256=' + patchSha256 + ' test=' + label + ' assertion=' + diagnostic);
    } finally {
      writeFileSync(path, input);
    }
  }
  console.log('MUTATION_SUMMARY killed=' + MUTANTS.length + '/' + MUTANTS.length);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
