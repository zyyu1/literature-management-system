import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import { DRY_ENV, HEAD, VAULT, USER, PASSWORD } from '../support/dry-run.mjs';

assertPlatformEgressPrecondition();
const script = fileURLToPath(new URL('../../../docs/handoffs/WP-SYNC-5/run-smoke.sh', import.meta.url));
const scanner = fileURLToPath(new URL('../scripts/scan-smoke-output.mjs', import.meta.url));
const spawn = (command, args, options = {}) => spawnSync(command, args, { encoding: 'utf8', timeout: 5000, ...options });

async function scratch(t) {
  const dir = await mkdtemp(join(tmpdir(), 'wp-sync5-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('S5-05 shell syntax and bogus Node refuse before credential input', { timeout: 8000 }, async (t) => {
  const result = spawn('bash', ['-n', script]);
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const home = await scratch(t);
  const bin = join(home, 'bin');
  const runtime = join(home, 'lms-runtime/node-v22.23.5-linux-x64/bin');
  await mkdir(bin);
  await mkdir(runtime, { recursive: true });
  // Stub Git is local and cannot connect. The fake Node is executable but never reached.
  const git = '#!/bin/sh\ncase "$*" in *rev-parse*) printf "%s\\n" "$SMOKE_TEST_HEAD";; esac\n';
  await writeFile(join(bin, 'git'), git, { mode: 0o700 });
  await writeFile(join(runtime, 'node'), '#!/bin/sh\necho FAKE_NODE_EXECUTED\n', { mode: 0o700 });
  const bad = spawn('bash', [script, HEAD, DRY_ENV.LMS_LIVE_APPROVAL_ID, VAULT], {
    env: { ...process.env, HOME: home, PATH: bin + ':' + process.env.PATH, SMOKE_TEST_HEAD: HEAD },
  });
  assert.ifError(bad.error);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /SMOKE_NODE_CHECK_FAILED/);
  assert.doesNotMatch(bad.stdout + bad.stderr, /FAKE_NODE_EXECUTED|WebDAV test-account/);
});

test('S5-05 marker stops the second invocation atomically', { timeout: 8000 }, async (t) => {
  const dir = await scratch(t);
  const marker = join(dir, 'marker');
  const claim = (value) => spawn('bash', ['-c', 'source "$1"; claim_marker "$2" "$3"', 'claim', script, marker, value]);
  assert.equal(claim('first').status, 0);
  const second = claim('second');
  assert.equal(second.status, 1, 'S5_MARKER_REPLAY_REFUSED');
  assert.match(second.stderr, /SMOKE_MARKER_EXISTS_OR_UNWRITABLE/);
  assert.equal(await readFile(marker, 'utf8'), 'first\n');
});

test('S5-05 exit cleanup clears both vars for normal and error exits', { timeout: 8000 }, () => {
  const shell = [
    'source "$1"',
    'cleanup_and_check() { cleanup_secrets; env | awk \'BEGIN { found=0 } /^LMS_WEBDAV_(USER|PASSWORD)=/ { found++ } END { print "remaining=" found }\'; }',
    'trap cleanup_and_check EXIT',
    'exit "$2"',
  ].join('\n');
  for (const code of [0, 1]) {
    const result = spawn('bash', ['-c', shell, 'clear', script, String(code)], {
      env: { ...process.env, LMS_WEBDAV_USER: USER, LMS_WEBDAV_PASSWORD: PASSWORD },
    });
    assert.ifError(result.error);
    assert.equal(result.status, code);
    assert.equal(result.stdout.trim(), 'remaining=0', 'S5_EXIT_ENV_CLEARED');
    assert.ok(!result.stderr.includes(USER) && !result.stderr.includes(PASSWORD));
  }
});

test('S5-05 scanner finds planted text in all three forms and emits counts only', { timeout: 8000 }, async (t) => {
  const dir = await scratch(t);
  const trace = join(dir, 'trace');
  const console = join(dir, 'console');
  const forms = [USER, PASSWORD, encodeURIComponent(USER), encodeURIComponent(PASSWORD),
    Buffer.from(USER).toString('base64'), Buffer.from(PASSWORD).toString('base64')];
  await writeFile(trace, forms.slice(0, 3).join('\n'));
  await writeFile(console, forms.slice(3).join('\n'));
  const result = spawn(process.execPath, [scanner, trace, console], { input: USER + '\0' + PASSWORD + '\0' });
  assert.ifError(result.error);
  assert.equal(result.status, 2);
  assert.deepEqual(JSON.parse(result.stdout), { raw: 2, urlEncoded: 2, base64: 2 });
  for (const form of forms) assert.ok(!(result.stdout + result.stderr).includes(form));
});
