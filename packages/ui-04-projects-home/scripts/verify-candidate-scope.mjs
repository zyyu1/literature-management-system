import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const BASE = '9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8';
const START = 'f53fc135fb2b161718512e234f9a85a7cb83dbcb';
const allowed = (file) => file.startsWith('packages/wp-03-guarded-r1-writes/') ||
  file.startsWith('packages/ui-04-projects-home/') || file === 'docs/handoffs/UI-4/fixtures/ui04.v1.json' ||
  file === 'docs/bus/EXECUTION_TO_QA.md';
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
const tree = (commit) => new Map(git('ls-tree', '-r', '-z', commit).split('\0').filter(Boolean).map((row) => {
  const tab = row.indexOf('\t');
  return [row.slice(tab + 1), row.slice(0, tab)];
}));

function audit(before, after) {
  for (const [file, record] of before) {
    if (!after.has(file)) return 'MISSING';
    if (!allowed(file) && after.get(file) !== record) return 'CHANGED';
  }
  for (const [file, record] of after) {
    if (!before.has(file) && !allowed(file)) return 'EXTRA';
    if (!before.has(file) && !record.startsWith('100644 blob ')) return 'MODE';
    if (before.has(file) && record.split(' ')[0] !== before.get(file).split(' ')[0]) return 'MODE';
  }
  return null;
}

assert.equal(git('branch', '--show-current'), 'exec/UI-4-projects-home');
git('merge-base', '--is-ancestor', BASE, 'HEAD');
git('merge-base', '--is-ancestor', START, 'HEAD');
assert.equal(git('status', '--porcelain=v1', '-uall'), '');
const before = tree(START);
const after = tree('HEAD');
assert.equal(audit(before, after), null);
for (const [file, record] of after) {
  const bytes = readFileSync(new URL('../../../' + file, import.meta.url));
  const hash = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  assert.equal(hash, record.split(' ').at(-1), file);
}
const changed = [...after.keys()].filter((file) => before.get(file) !== after.get(file));
assert.ok(changed.length > 0);
assert.ok(changed.every(allowed));
for (const file of changed.filter((name) => name.endsWith('.mjs'))) {
  const source = readFileSync(new URL('../../../' + file, import.meta.url), 'utf8');
  if (file.includes('/src/')) assert.doesNotMatch(source, /from ['"]node:(?:net|dns|tls|https|child_process)['"]/);
  const imports = [...source.matchAll(/from ['"]([^'"]+)['"]/g)].map((match) => match[1]);
  assert.ok(imports.every((name) => name.startsWith('.') || name.startsWith('node:')), file);
}
const protectedPath = 'packages/ui-02-sandbox/web/app.mjs';
const allowedPath = changed.find((file) => file.endsWith('.mjs'));
const allowedBlob = after.get(allowedPath);
const negatives = [
  ['protected bytes replaced', (map) => map.set(protectedPath, allowedBlob), 'CHANGED'],
  ['protected path offset', (map) => { map.delete(protectedPath); map.set('tools/offset.mjs', allowedBlob); }, 'MISSING'],
  ['allowed path offset', (map) => { map.delete(allowedPath); map.set('tools/extra.mjs', allowedBlob); }, 'EXTRA'],
  ['protected mode changed', (map) => map.set(protectedPath, after.get(protectedPath).replace('100644', '100755')), 'CHANGED'],
];
for (const [label, change, reason] of negatives) {
  const candidate = new Map(after);
  change(candidate);
  assert.equal(candidate.size, after.size, label + ' must be count-neutral');
  assert.equal(audit(before, candidate), reason, label);
  console.log('AUDIT_NEGATIVE=PASS ' + label);
}
console.log(`AUDIT=PASS base=${BASE} start=${START} changedOrAdded=${changed.length} checkoutByteMismatches=0 negatives=${negatives.length}`);
