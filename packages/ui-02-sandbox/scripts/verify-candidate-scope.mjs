import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const base = '7a8f076c325f0fbed5c7279fd75154ceb04c2759';
const prefix = 'packages/ui-02-sandbox/';
const handoff = 'docs/handoffs/UI-3/QA_HANDOFF.md';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const tree = (commit) => new Map(execFileSync('git', ['ls-tree', '-r', '-z', commit], { encoding: 'utf8' })
  .split('\0').filter(Boolean).map((row) => {
    const tab = row.indexOf('\t');
    return [row.slice(tab + 1), row.slice(0, tab)];
  }));
const allowed = (path) => path === handoff || path.startsWith(prefix + 'web/') ||
  path.startsWith(prefix + 'test/') || ['README.md', 'src/gateway.mjs', 'scripts/dev-sandbox.mjs',
    'scripts/mutation-check.mjs', 'scripts/verify-candidate-scope.mjs'].some((suffix) => path === prefix + suffix);
function audit(before, after) {
  for (const [path, record] of before) {
    if (!after.has(path)) return 'MISSING';
    if (!allowed(path) && after.get(path) !== record) return 'CHANGED';
  }
  for (const [path, record] of after) {
    if (!before.has(path) && !allowed(path)) return 'EXTRA';
    if (!before.has(path) && !record.startsWith('100644 blob ')) return 'MODE';
  }
  return after.has(handoff) ? null : 'HANDOFF';
}
assert.equal(git('branch', '--show-current'), 'exec/UI-3-zh-sandbox');
git('merge-base', '--is-ancestor', base, 'HEAD');
assert.equal(git('status', '--porcelain'), '');
const before = tree(base);
const after = tree('HEAD');
assert.equal(audit(before, after), null);
for (const [path, record] of after) {
  const bytes = readFileSync(path);
  const object = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  assert.equal(object, record.split(' ').at(-1), path);
}
const changed = [...after.keys()].filter((path) => before.get(path) !== after.get(path));
for (const path of changed.filter((path) => path.endsWith('.mjs'))) {
  const text = readFileSync(path, 'utf8');
  if (path.includes('/src/')) assert.doesNotMatch(text, /from ['"]node:(?:net|dns|tls|https|child_process)['"]/);
  const imports = [...text.matchAll(/from ['"]([^'"]+)['"]/g)].map((match) => match[1]);
  assert.ok(imports.every((name) => name.startsWith('.') || name.startsWith('node:')), path);
}
const gateway = prefix + 'src/gateway.mjs';
assert.equal(readFileSync(gateway, 'utf8').split('\n').filter((line) =>
  !line.includes("['/page-strings.mjs'") && !line.includes("['/ui-01-note-conflict/src/i18n/")).join('\n').trim(),
git('show', base + ':' + gateway));
const protectedPath = 'packages/ui-01-note-conflict/src/api/client.mjs';
const newPath = prefix + 'web/page-strings.mjs';
const blob = after.get(newPath);
const negatives = [
  ['old package addition', (map) => { map.delete(newPath); map.set('packages/ui-01-note-conflict/extra.mjs', blob); }, 'EXTRA'],
  ['offline tool addition', (map) => { map.delete(newPath); map.set('tools/offline/extra.sh', blob); }, 'EXTRA'],
  ['extra handoff', (map) => { map.delete(newPath); map.set('docs/handoffs/UI-3/other.md', blob); }, 'EXTRA'],
  ['existing bytes replaced', (map) => map.set(protectedPath, blob), 'CHANGED'],
  ['existing mode changed', (map) => map.set(protectedPath, after.get(protectedPath).replace('100644', '100755')), 'CHANGED'],
  ['existing deletion with offset', (map) => { map.delete(protectedPath); map.set(prefix + 'web/offset.mjs', blob); }, 'MISSING'],
];
for (const [label, mutate, reason] of negatives) {
  const map = new Map(after);
  mutate(map);
  assert.equal(map.size, after.size);
  assert.equal(audit(before, map), reason);
  console.log('AUDIT_NEGATIVE=PASS ' + label);
}
console.log('AUDIT=PASS base=' + before.size + ' changedOrAdded=' + changed.length +
  ' checkoutByteMismatches=0 negatives=6 gatewayStaticOnly=true');
