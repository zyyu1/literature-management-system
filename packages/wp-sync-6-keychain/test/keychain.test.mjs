import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import { credentialTarget } from '../src/targets.mjs';
import { createMemoryKeychain } from '../src/keychain.mjs';
import { createWindowsKeychain } from '../src/windows-credential-backend.mjs';
import { enrollDevice, forgetDevice, openDeviceCredential, rotateDevice } from '../src/device-credentials.mjs';
import { fakePowerShell } from '../support/fake-powershell.mjs';

assertPlatformEgressPrecondition();
const A = 'a'.repeat(32);
const B = 'b'.repeat(32);
const VAULT = 'Vault-1';
const TARGET = credentialTarget(VAULT, A);
const USER = '合成用戶@example.invalid';
const SECRET = 'synthetic-🧪-秘密-001';
const CREDENTIAL = Object.freeze({ user: USER, secret: SECRET });
const BASE64 = Buffer.from(SECRET).toString('base64');

function windows(options = {}) {
  const powershell = fakePowerShell();
  const keychain = createWindowsKeychain({
    platform: 'win32', systemRoot: 'C:\\Windows', launch: powershell.launch, ...options,
  });
  return { powershell, keychain };
}

test('S6-01 memory contract and strict production/test scope', async () => {
  const keychain = createMemoryKeychain();
  const testChain = createMemoryKeychain({ scope: 'test' });
  const testTarget = credentialTarget(VAULT, A, 'test');
  assert.equal(await keychain.get(TARGET), null);
  await keychain.set(TARGET, CREDENTIAL);
  assert.deepEqual(await keychain.get(TARGET), CREDENTIAL);
  assert.deepEqual(await keychain.list('LMS/' + VAULT + '/'), [TARGET]);
  assert.equal(await keychain.delete(TARGET), true);
  assert.equal(await keychain.delete(TARGET), false);
  await assert.rejects(keychain.set(testTarget, CREDENTIAL), { code: 'KEYCHAIN_TARGET' }, 'S6_PROD_REJECTS_TEST');
  await assert.rejects(testChain.get(TARGET), { code: 'KEYCHAIN_TARGET' });
  await assert.rejects(keychain.get('OUTSIDE/' + VAULT + '/' + A), { code: 'KEYCHAIN_TARGET' }, 'S6_REJECT_OTHER_PREFIX');
  await assert.rejects(testChain.list('LMS/'), { code: 'KEYCHAIN_PREFIX' });
  await assert.rejects(keychain.list('LMS/' + VAULT), { code: 'KEYCHAIN_PREFIX' });
  for (const invalid of ['..', '.', 'a/b', 'a\\b', 'nul\x00', 'a'.repeat(129), ' white', 'é']) {
    assert.throws(() => credentialTarget(invalid, A), { code: 'KEYCHAIN_TARGET' });
    await assert.rejects(keychain.get('LMS/' + invalid + '/' + A), { code: 'KEYCHAIN_TARGET' });
  }
  for (const invalid of ['', '..', 'a'.repeat(33), 'A'.repeat(32), 'a'.repeat(31) + '/']) {
    assert.throws(() => credentialTarget(VAULT, invalid), { code: 'KEYCHAIN_TARGET' });
  }
  await testChain.set(testTarget, CREDENTIAL);
  assert.deepEqual(await testChain.list('LMS-TEST/'), [testTarget]);
  assert.deepEqual(await keychain.list('LMS/'), []);
});

test('S6-02 exact PowerShell invocation and Unicode secret only in stdin', async () => {
  const { powershell, keychain } = windows();
  await keychain.set(TARGET, CREDENTIAL);
  const call = powershell.calls[0];
  assert.ok(!JSON.stringify(call.args).includes(BASE64) && !JSON.stringify(call.args).includes(SECRET), 'S6_SECRET_ARGV');
  assert.ok(!JSON.stringify(call.env).includes(BASE64) && !JSON.stringify(call.env).includes(SECRET), 'S6_SECRET_ENV');
  assert.equal(call.executable, 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
  assert.deepEqual(call.args, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', '-']);
  assert.deepEqual(Object.keys(call.env).sort(), ['SystemRoot', 'TEMP', 'TMP', 'WINDIR']);
  assert.equal(call.windowsHide, true);
  assert.ok(!call.source.includes(BASE64) && !call.source.includes(SECRET), 'S6_SECRET_SOURCE');
  assert.deepEqual(call.request, {
    op: 'set', target: TARGET, user64: Buffer.from(USER).toString('base64'), secret64: BASE64,
  });
  assert.deepEqual(await keychain.get(TARGET), CREDENTIAL);
  await keychain.set(TARGET, { user: USER, secret: 'updated-synthetic' });
  assert.equal((await keychain.get(TARGET)).secret, 'updated-synthetic');
  assert.deepEqual(await keychain.list('LMS/'), [TARGET]);
  assert.equal(await keychain.delete(TARGET), true);
  assert.equal(await keychain.get(TARGET), null);
  assert.equal(await keychain.delete(TARGET), false);
});

test('S6-02 process timeout rejects with a fixed code', { timeout: 1000 }, async () => {
  const { powershell, keychain } = windows({ timeoutMs: 20 });
  powershell.fault({ kind: 'hang' });
  let timer;
  try {
    await assert.rejects(Promise.race([
      keychain.set(TARGET, CREDENTIAL),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('missed timeout')), 150); }),
    ]), { code: 'KEYCHAIN_TIMEOUT' }, 'S6_TIMEOUT');
  } finally { clearTimeout(timer); }
});

test('S6-02 malformed, oversized and unsuccessful replies stay secret-free', async () => {
  const { powershell, keychain } = windows({ maxOutputBytes: 128 });
  const manyTargets = Array.from({ length: 5 }, (_, i) => credentialTarget(VAULT, i.toString(16).padStart(32, '0')));
  powershell.fault({ kind: 'raw', output: JSON.stringify({ ok: true, targets: manyTargets }) });
  await assert.rejects(keychain.list('LMS/'), { code: 'KEYCHAIN_BAD_OUTPUT' }, 'S6_OUTPUT_LIMIT');
  for (const [fault, code] of [
    [{ kind: 'error', value: SECRET }, 'KEYCHAIN_EXIT'],
    [{ kind: 'raw', output: 'bad:' + BASE64 }, 'KEYCHAIN_BAD_OUTPUT'],
    [{ kind: 'stderr', value: SECRET }, 'KEYCHAIN_BAD_OUTPUT'],
    [{ kind: 'raw', output: '{"ok":true}\n{"ok":true}\n' }, 'KEYCHAIN_BAD_OUTPUT'],
    [{ kind: 'raw', output: '{"ok":true,"user64":"%%","secret64":"%%"}' }, 'KEYCHAIN_BAD_OUTPUT'],
    [{ kind: 'raw', output: '{"ok":true,"targets":["LMS-TEST/run/' + A + '"]}' }, 'KEYCHAIN_BAD_OUTPUT'],
  ]) {
    powershell.fault(fault);
    const operation = Object.hasOwn(fault, 'output') && fault.output.includes('targets')
      ? keychain.list('LMS/') : keychain.get(TARGET);
    await assert.rejects(operation, (error) => {
      assert.equal(error.code, code);
      for (const sensitive of [SECRET, BASE64]) {
        assert.ok(!(error.stack + JSON.stringify(error)).includes(sensitive), 'S6_ERROR_REDACTED');
      }
      assert.equal(error.cause, undefined);
      return true;
    });
  }
  powershell.fault({ kind: 'error', value: SECRET });
  await assert.rejects(keychain.set(TARGET, CREDENTIAL), (error) => {
    assert.equal(error.code, 'KEYCHAIN_EXIT');
    assert.ok(!JSON.stringify(error).includes(BASE64), 'S6_ERROR_REDACTED');
    return true;
  });
  powershell.fault({ kind: 'raw', output: '{"ok":false,"code":"KEYCHAIN_NOT_FOUND"}' });
  await assert.rejects(keychain.set(TARGET, CREDENTIAL), { code: 'KEYCHAIN_NOT_FOUND' });
  await assert.rejects(createWindowsKeychain().get(TARGET), { code: 'KEYCHAIN_UNSUPPORTED_PLATFORM' });
});

test('S6-03 enroll protects existing entries and open reads exactly once', async () => {
  const backend = createMemoryKeychain();
  let reads = 0;
  const keychain = { ...backend, async get(target) { reads += 1; return backend.get(target); } };
  const main = { keychain, vaultId: VAULT, deviceId: A, ...CREDENTIAL };
  const second = { ...main, deviceId: B, secret: 'second-synthetic' };
  const results = await Promise.allSettled([enrollDevice(main), enrollDevice({ ...main, secret: 'conflicting-synthetic' })]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1, 'S6_ENROLL_EXCLUSIVE');
  assert.equal(results[1].reason.code, 'KEYCHAIN_ALREADY_ENROLLED');
  await enrollDevice(second);
  await enrollDevice({ ...main, replace: true });
  const before = reads;
  const session = await openDeviceCredential(main);
  assert.equal(session.user, USER);
  assert.equal(session.get(), SECRET);
  assert.equal(session.get(), SECRET);
  assert.equal(reads - before, 1);
  assert.ok(!JSON.stringify(session).includes(SECRET));
});

test('S6-03 rotation updates engine provider and forget affects only its target', async () => {
  const keychain = createMemoryKeychain();
  const main = { keychain, vaultId: VAULT, deviceId: A, ...CREDENTIAL };
  const second = { ...main, deviceId: B, secret: 'second-synthetic' };
  await enrollDevice(main);
  await enrollDevice(second);
  const credentials = await openDeviceCredential(main);
  const engine = { setCredentialProvider(provider) { credentials.set(provider); } };
  const replacement = { ...main, credentials, engine, user: 'new@example.invalid', secret: 'replacement-synthetic' };
  await rotateDevice(replacement);
  assert.equal(credentials.user, replacement.user);
  assert.equal(credentials.get(), replacement.secret, 'S6_ENGINE_PROVIDER');
  assert.deepEqual(await keychain.get(TARGET), { user: replacement.user, secret: replacement.secret });
  await assert.rejects(rotateDevice({ ...replacement, secret: 'failed-replacement', engine: {
    setCredentialProvider() { throw new Error(SECRET); },
  } }), { code: 'KEYCHAIN_SESSION' });
  assert.equal((await keychain.get(TARGET)).secret, replacement.secret);
  assert.equal(await forgetDevice(main), true);
  assert.equal(await keychain.get(TARGET), null, 'S6_FORGET_EXACT');
  assert.deepEqual(await keychain.get(credentialTarget(VAULT, B)), { user: USER, secret: second.secret }, 'S6_FORGET_SIBLING');
});
