import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises';
import { release, tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { createWindowsKeychain } from '../src/windows-credential-backend.mjs';
import { credentialTarget } from '../src/targets.mjs';
import { enrollDevice, forgetDevice, openDeviceCredential, rotateDevice } from '../src/device-credentials.mjs';

const windows = process.platform === 'win32';
if (!windows) console.log('S6-04=NOT_RUN reason=Windows-native-credential-manager-required');

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function checkSecret(value, expected) {
  assert.equal(typeof value, 'string', 'credential value type');
  assert.equal(digest(value), digest(expected), 'synthetic credential digest');
}

async function plaintextFiles(path, tokens) {
  let matches = 0;
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const child = join(path, entry.name);
    if (entry.isDirectory()) matches += await plaintextFiles(child, tokens);
    else if (entry.isFile()) {
      const bytes = await readFile(child);
      matches += Number(tokens.some((token) => bytes.includes(token)));
    }
  }
  return matches;
}

test('S6-04 native Windows synthetic credentials and forced-failure cleanup', {
  timeout: 180_000, skip: windows ? false : 'S6-04 NOT_RUN on this platform',
}, async () => {
  assert.equal(process.version, 'v22.23.5');
  const parent = await realpath(tmpdir());
  const folder = await mkdtemp(join(parent, 'lms-wk-'));
  const saved = { TEMP: process.env.TEMP, TMP: process.env.TMP };
  process.env.TEMP = folder;
  process.env.TMP = folder;
  const keychain = createWindowsKeychain({ scope: 'test' });
  const a = 'a'.repeat(32);
  const b = 'b'.repeat(32);
  const run = 'wk-' + randomBytes(10).toString('hex');
  const failRun = run + '-failure';
  const base = { keychain, vaultId: run, scope: 'test' };
  const names = [credentialTarget(run, a, 'test'), credentialTarget(run, b, 'test')];
  const failTarget = credentialTarget(failRun, a, 'test');
  const user = '合成-wk@example.invalid';
  const secrets = ['wk-test-一-🧪-α', 'wk-test-two-二-β', 'wk-test-three-三-γ', 'wk-failure-四-δ'];
  const needles = [user, ...secrets].flatMap((value) => [
    Buffer.from(value), Buffer.from(value, 'utf16le'), Buffer.from(Buffer.from(value).toString('base64')),
  ]);
  let before;
  let after;
  const cleanupState = [];
  try {
    before = (await keychain.list('LMS-TEST/')).length;
    assert.deepEqual(await keychain.list('LMS-TEST/' + run + '/'), []);
    try {
      await keychain.set(names[0], { user, secret: secrets[0] });
      const first = await keychain.get(names[0]);
      checkSecret(first.user, user);
      checkSecret(first.secret, secrets[0]);
      await keychain.set(names[0], { user, secret: secrets[1] });
      checkSecret((await keychain.get(names[0])).secret, secrets[1]);
      assert.deepEqual(await keychain.list('LMS-TEST/' + run + '/'), [names[0]]);
      assert.equal(await keychain.delete(names[0]), true);
      assert.equal(await keychain.get(names[0]), null);

      const configA = { ...base, deviceId: a, user, secret: secrets[0] };
      const configB = { ...base, deviceId: b, user, secret: secrets[1] };
      await enrollDevice(configA);
      await enrollDevice(configB);
      const credentials = await openDeviceCredential(configA);
      const engine = { setCredentialProvider(provider) { credentials.set(provider); } };
      await rotateDevice({ ...configA, credentials, engine, secret: secrets[2] });
      checkSecret(credentials.get(), secrets[2]);
      checkSecret((await keychain.get(names[1])).secret, secrets[1]);
      assert.equal(await forgetDevice(configA), true);
      assert.equal(await forgetDevice(configB), true);
    } finally {
      const attempts = await Promise.allSettled(names.map((target) => keychain.delete(target)));
      assert.ok(attempts.every(({ status }) => status === 'fulfilled'), 'normal-scope cleanup succeeded');
      assert.deepEqual(await keychain.list('LMS-TEST/' + run + '/'), []);
      cleanupState.push('normal=empty');
    }

    const forced = new Error('forced synthetic failure');
    await assert.rejects((async () => {
      try {
        await keychain.set(failTarget, { user, secret: secrets[3] });
        throw forced;
      } finally {
        await keychain.delete(failTarget);
        assert.deepEqual(await keychain.list('LMS-TEST/' + failRun + '/'), []);
        cleanupState.push('forced=empty');
      }
    })(), (error) => error === forced);
    after = (await keychain.list('LMS-TEST/')).length;
    assert.equal(after, before);
    assert.equal(await plaintextFiles(folder, needles), 0);
    console.log(JSON.stringify({
      group: 'S6-04', osBuild: release(), node: process.execPath, nodeSha256: digest(await readFile(process.execPath)),
      before, after, cleanup: cleanupState.join(','), plaintextFiles: 0,
    }));
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    const resolved = await realpath(folder);
    assert.equal(relative(parent, dirname(resolved)), '');
    assert.match(basename(resolved), /^lms-wk-[A-Za-z0-9]+$/);
    await rm(resolved, { recursive: true, force: true });
  }
});
