const LIVE = 'https://dav.jianguoyun.com/dav/';
const APPROVAL = /^LMS-SMOKE-01-(\d{8})-([0-9a-f]{7})$/;
const VAULT = /^smoke-\d{8}-[0-9a-f]{8}$/;
const DRY_APPROVAL = 'LMS-SMOKE-01-20000101-abcdef0';

export class GateError extends Error {
  constructor(code) {
    super(code);
    this.name = 'GateError';
    this.code = code;
  }
}

export function checkGate({
  mode = 'live', baseUrl, vaultId, head, clean, claimVault, dryEnvironment,
}) {
  const dryRun = mode === 'dry-run';
  if (!dryRun && mode !== 'live') throw new GateError('GATE_MODE');
  const env = dryRun ? dryEnvironment : process.env;
  const approval = env?.LMS_LIVE_APPROVAL_ID;
  const match = typeof approval === 'string' ? APPROVAL.exec(approval) : null;
  if (!match || (dryRun && approval !== DRY_APPROVAL)) throw new GateError('GATE_APPROVAL');
  if (!/^[0-9a-f]{40}$/.test(head ?? '') || match[2] !== head.slice(0, 7)) throw new GateError('GATE_HEAD');
  if (clean !== true) throw new GateError('GATE_DIRTY');
  if (dryRun ? !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/dav\/$/.test(baseUrl ?? '') : baseUrl !== LIVE) {
    throw new GateError('GATE_ORIGIN');
  }
  if (typeof vaultId !== 'string' || !VAULT.test(vaultId)) throw new GateError('GATE_VAULT');
  const user = env.LMS_WEBDAV_USER;
  const secret = env.LMS_WEBDAV_PASSWORD;
  if (typeof user !== 'string' || !user.trim() || !user.isWellFormed() || /[:\x00-\x1f\x7f]/.test(user) ||
      typeof secret !== 'string' || !secret.trim() || !secret.isWellFormed() || /[\x00-\x1f\x7f]/.test(secret)) {
    throw new GateError('GATE_CREDENTIALS');
  }
  if (typeof claimVault !== 'function' || claimVault(vaultId) !== true) throw new GateError('GATE_VAULT_REUSED');
  return Object.freeze({ baseUrl, vaultId, dryRun, user, secret });
}
