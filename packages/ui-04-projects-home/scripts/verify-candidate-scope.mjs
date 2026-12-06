import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const BASE = '9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8';
const START = 'f53fc135fb2b161718512e234f9a85a7cb83dbcb';
const Q4_PIN_FILE = 'packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs';
const OVERLAY = 'docs/handoffs/UI-4/fixtures/ui04.v1.json';
const OVERLAY_SHA256 = '553bda7db28cc21f177085d272c940dbbf18c05285461cf4e134b445801b0484';
const Q4_EXPECTED_PINS = Object.freeze({
  'packages/wp-03-guarded-r1-writes/README.md': '0d6b0013c496ff74395e8457a4abc6b7b381e0a9',
  'packages/wp-03-guarded-r1-writes/package.json': '10c18d2c9b23f0a78dc8e18ec4368a38d2ba8771',
  'packages/wp-03-guarded-r1-writes/src/contract.mjs': '36bb1d5e3c42e0b64dca4a768b1da85a5c4a7255',
  'packages/wp-03-guarded-r1-writes/src/fixtures.mjs': '3bb699b5366cebd24a35e5e5dbbb94cfda16e8d3',
  'packages/wp-03-guarded-r1-writes/src/model.mjs': '0188b7f35d957be62282b2e173062efb751286b4',
  'packages/wp-03-guarded-r1-writes/src/server.mjs': 'c41f1e4d87181867f1f18078425c2d31baa0a4a2',
  'packages/wp-03-guarded-r1-writes/support/harness.mjs': '7eb3c6fa74ce757ca869a7523a78df6d75f07b08',
  'packages/wp-03-guarded-r1-writes/test/project-writes.test.mjs': 'a81df76e5cb4e479000725868ddb2c49c431961f',
  'packages/wp-03-guarded-r1-writes/test/transport.test.mjs': 'f3954ee63b79e87a217682becfceb6f3b2263996',
});
const allowed = (file) => file.startsWith('packages/wp-03-guarded-r1-writes/') ||
  file.startsWith('packages/ui-04-projects-home/') || file === OVERLAY ||
  file === Q4_PIN_FILE;
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
const gitRaw = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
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

function auditQ4Pins(beforeText, afterText, headTree) {
  let restored = afterText;
  for (const [file, expectedBlob] of Object.entries(Q4_EXPECTED_PINS)) {
    const escaped = file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`('${escaped}': ')([0-9a-f]{40})(')`, 'g');
    const beforeMatches = [...beforeText.matchAll(pattern)];
    const afterMatches = [...afterText.matchAll(pattern)];
    if (beforeMatches.length !== 1 || afterMatches.length !== 1) return 'Q4_PIN_IDENTITY';
    if (afterMatches[0][2] !== expectedBlob) return 'Q4_PIN_VALUE';
    if (headTree.get(file)?.split(' ').at(-1) !== expectedBlob) return 'Q4_PIN_TARGET';
    restored = restored.replace(pattern, `$1${beforeMatches[0][2]}$3`);
  }
  return restored === beforeText ? null : 'Q4_OTHER_CHANGE';
}

assert.equal(git('branch', '--show-current'), 'exec/UI-4-projects-home');
git('merge-base', '--is-ancestor', BASE, 'HEAD');
git('merge-base', '--is-ancestor', START, 'HEAD');
assert.equal(git('status', '--porcelain=v1', '-uall'), '');
const before = tree(START);
const after = tree('HEAD');
assert.equal(audit(before, after), null);
const q4Before = gitRaw('show', `${START}:${Q4_PIN_FILE}`);
const q4After = readFileSync(new URL('../../../' + Q4_PIN_FILE, import.meta.url), 'utf8');
assert.equal(auditQ4Pins(q4Before, q4After, after), null);
const overlayBytes = readFileSync(new URL('../../../' + OVERLAY, import.meta.url));
assert.equal(createHash('sha256').update(overlayBytes).digest('hex'), OVERLAY_SHA256);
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
const allowedPath = changed.find((file) => file.startsWith('packages/ui-04-projects-home/') && file.endsWith('.mjs'));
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
const q4OtherMutation = q4After.replace(
  'const PROTECTED_DIRECTORIES = Object.freeze([',
  'const PROTECTED_DIRECTORIES = Object.freeze(/* count-neutral mutation */[',
);
assert.notEqual(q4OtherMutation, q4After);
assert.equal(auditQ4Pins(q4Before, q4OtherMutation, after), 'Q4_OTHER_CHANGE');
console.log('AUDIT_NEGATIVE=PASS q4 amendment file rejects a non-pin line change');
const amendmentPaths = changed.filter((file) => file === Q4_PIN_FILE).length;
console.log(`AUDIT=PASS base=${BASE} start=${START} productPaths=${changed.length - amendmentPaths} amendmentPaths=${amendmentPaths} changedOrAdded=${changed.length} checkoutByteMismatches=0 negatives=${negatives.length + 1}`);
