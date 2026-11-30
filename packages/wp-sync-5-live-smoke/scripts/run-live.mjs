import { execFileSync } from 'node:child_process';
import { mkdirSync, openSync, closeSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GateError } from '../src/gate.mjs';
import { runSmoke } from '../src/smoke.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const state = join(homedir(), 'lms-live');
const baseUrl = 'https://dav.jianguoyun.com/dav/';
const [expectedHead, vaultId, tracePath] = process.argv.slice(2);

function git(args) {
  // The underlying Git subprocess never inherits app credentials.
  const env = { ...process.env };
  delete env.LMS_WEBDAV_USER;
  delete env.LMS_WEBDAV_PASSWORD;
  return execFileSync('git', args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function claimVault(id) {
  const claims = join(state, 'vault-claims');
  mkdirSync(claims, { recursive: true, mode: 0o700 });
  try {
    closeSync(openSync(join(claims, id), 'wx', 0o600));
    return true;
  } catch (error) {
    if (error.code === 'EEXIST') return false;
    throw error;
  }
}

async function main() {
  if (!tracePath || !/^[0-9a-f]{40}$/.test(expectedHead ?? '') || git(['rev-parse', 'HEAD']) !== expectedHead) {
    throw new GateError('GATE_HEAD');
  }
  const marker = readFileSync(join(state, 'smoke-01.marker'), 'utf8');
  if (marker !== [expectedHead, process.env.LMS_LIVE_APPROVAL_ID, vaultId, ''].join('\n')) {
    throw new GateError('GATE_MARKER');
  }
  const clean = git(['status', '--porcelain=v1', '--untracked-files=all']) === '';
  const fd = openSync(tracePath, 'wx', 0o600);
  try {
    const result = await runSmoke({ baseUrl, vaultId, head: expectedHead, clean, claimVault });
    writeFileSync(fd, result.trace.map((record) => JSON.stringify(record) + '\n').join(''));
    console.log(JSON.stringify({ head: expectedHead, vaultId, verdict: result.verdict, steps: result.steps, budget: result.budget }));
    process.exitCode = result.verdict === 'GO' ? 0 : 2;
  } finally {
    closeSync(fd);
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof GateError ? error.code : 'SMOKE_DRIVER_FAILED');
  process.exitCode = 1;
} finally {
  delete process.env.LMS_WEBDAV_USER;
  delete process.env.LMS_WEBDAV_PASSWORD;
}
