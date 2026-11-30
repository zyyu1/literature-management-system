import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const pkg = 'wp-sync-4-http-transport';
const HTTP = 'src/http-transport.mjs';
const XML = 'src/webdav-xml.mjs';
const ORIGIN = 'S4-03 only configured production or literal loopback origin';
const PATH = 'S4-03 only MKCOL may target the exact bootstrap parent';
const FAULTS = 'S4-04 timeouts and transport fault codes';
const MUTANTS = [
  ['add-delete', HTTP, "async mkcol(path) { return call('MKCOL', path); },", "async mkcol(path) { return call('MKCOL', path); }, async delete() {}", 'S4-01 frozen four async methods and mock result shape', 'TRANSPORT_DELETE_FORBIDDEN'],
  ['allow-remote-http', HTTP, 'if (baseUrl === NUTSTORE)', "if (baseUrl === NUTSTORE || baseUrl === 'http://dav.jianguoyun.com/dav/')", ORIGIN, 'S4_ORIGIN_REFUSED'],
  ['allow-other-host', HTTP, 'if (baseUrl === NUTSTORE)', "if (baseUrl === NUTSTORE || baseUrl === 'https://elsewhere.invalid/dav/')", ORIGIN, 'S4_ORIGIN_REFUSED'],
  ['allow-dot-segments', HTTP, " || normal === '.' || normal === '..'", '', PATH, 'S4_PATH_REFUSED get /LMS/example-vault/..'],
  ['allow-any-method-on-lms', HTTP, "method === 'MKCOL' && path === '/LMS'", "path === '/LMS'", PATH, 'S4_PATH_REFUSED get /LMS'],
  ['skip-path-encoding', HTTP, "parts.map(encodeURIComponent).join('/')", "parts.join('/')", 'S4-02 percent encoding and HTTP headers', 'HTTP_REQUEST_INVALID'],
  ['remove-if-match', HTTP, "if (ifMatch !== undefined) headers['If-Match'] = ifMatch;", '', 'S4-02 If-Match passes through without modification', '412'],
  ['weaken-etag-fidelity', XML, '? value\n    : undefined;', "? value.replace(/^W\\//, '')\n    : undefined;", 'S4-02 preserves weak tags and omits missing tags', 'W/"weak-one"'],
  ['expose-reflected-response', HTTP, 'if (containsSecret(response.body) || containsSecret(response.etag))', 'if (false)', 'S4-03 logs and errors never expose credential material', 'S4_RESPONSE_REDACTED'],
  ['accept-redirect', HTTP, "if (status >= 300 && status < 400) return fail('HTTP_REDIRECT_REFUSED', 'HTTP redirect refused');", '', 'S4-03 redirect is refused and proxy variables are ignored', 'S4_REDIRECT_REFUSED'],
  ['remove-streaming-cap', HTTP, 'if (size > maxBody)', 'if (false)', FAULTS, 'S4_FAULT_oversize'],
  ['remove-total-timeout', HTTP, 'limits.totalTimeoutMs);', 'limits.totalTimeoutMs + 1000);', FAULTS, 'S4_FAULT_delay'],
  ['drop-auth-required', HTTP, 'if (status === 401) return settle(new AuthRequiredError());', '', 'S4-07 401 is an AuthRequiredError with no retry until credential update', 'S4_AUTH_REQUIRED'],
];
const scratch = mkdtempSync(join(tmpdir(), 'wp-sync4-mutants-'));
try {
  const packages = join(scratch, 'packages');
  const target = join(packages, pkg);
  mkdirSync(packages);
  cpSync(packageRoot, target, { recursive: true });
  for (const dependency of ['wp-sync-1-oplog-core', 'wp-sync-2-sync-cycle', 'wp-01-synthetic-auth-api']) {
    symlinkSync(join(packageRoot, '..', dependency), join(packages, dependency), 'dir');
  }
  for (const [name, file, before, after, label, diagnostic] of MUTANTS) {
    const path = join(target, file);
    const original = readFileSync(join(packageRoot, file), 'utf8');
    assert.equal(original.split(before).length, 2, name + ' patch must match once');
    const changed = original.replace(before, () => after);
    writeFileSync(path, changed);
    const command = ['--test', '--test-concurrency=1', '--test-name-pattern=^' + label + '$', 'test/http-transport.test.mjs'];
    try {
      const result = spawnSync(process.execPath, command, { cwd: target, encoding: 'utf8', timeout: 8000 });
      const output = result.stdout + result.stderr;
      assert.ifError(result.error);
      assert.equal(result.status, 1, name + ': ' + output);
      assert.ok(output.split('\n').some((line) => /^not ok \d+ - /.test(line) && line.endsWith(label)), name + ': ' + output);
      assert.ok(output.includes("# fail 1") && output.includes(diagnostic), name + ': ' + output);
      const patchSha256 = createHash('sha256').update(JSON.stringify({ file, before, after })).digest('hex');
      console.log('MUTANT=KILLED ' + name + ' patchSha256=' + patchSha256 + ' exit=1 test=' + label + ' assertion=' + diagnostic);
    } finally {
      writeFileSync(path, original);
    }
  }
  console.log('MUTATION_SUMMARY killed=' + MUTANTS.length + '/' + MUTANTS.length);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
