import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../', import.meta.url);
const cwd = fileURLToPath(root);
const base = 'd108545816d4af5f0ba3066c2c635b66b6d4bb8a';
const dispatchStart = '39891b923e6f20d3769fa7074b81df0abefa27d7';
const wp03 = 'packages/wp-03-guarded-r1-writes/src/';
const pins = ['fixtures.mjs', 'model.mjs', 'server.mjs'].map((name) => wp03 + name);
const q4 = 'packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs';
const overlay = 'docs/handoffs/UI-5/fixtures/ui05.v1.json';
const overlaySha = '80504eb2ec4bd8a53173341d169599111f07582f861504a47dd8543694c81b35';

const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const allowed = (file) => pins.includes(file) || file === q4 || file === overlay ||
  file.startsWith('packages/ui-04-projects-home/');
const tree = (ref) => new Map(git('ls-tree', '-rz', ref).split('\0').filter(Boolean).map((row) => {
  const tab = row.indexOf('\t');
  return [row.slice(tab + 1), row.slice(0, tab)];
}));
const blob = (record) => record.split(' ').at(-1);

function checkTrees(before, after) {
  for (const [file, value] of before) {
    const next = after.get(file);
    if (!next) return 'MISSING';
    if (!allowed(file) && value !== next) return 'PROTECTED';
    if (value.split(' ')[0] !== next.split(' ')[0]) return 'MODE';
  }
  for (const [file, value] of after) {
    if (!before.has(file) && !allowed(file)) return 'ADDED';
    if (!before.has(file) && !value.startsWith('100644 blob ')) return 'MODE';
  }
  return null;
}

function checkPins(before, after, head) {
  let restored = after;
  for (const file of pins) {
    const prefix = "  '" + file + "': '";
    const line = (source) => source.split('\n').filter((row) => row.startsWith(prefix));
    const old = line(before);
    const current = line(after);
    const expected = prefix + blob(head.get(file)) + "',";
    if (old.length !== 1 || current.length !== 1 || current[0] !== expected) return 'PIN';
    restored = restored.replace(current[0], old[0]);
  }
  return restored === before ? null : 'NON_PIN';
}

assert.equal(git('branch', '--show-current').trim(), 'exec/UI-5-project-literature');
git('merge-base', '--is-ancestor', base, 'HEAD');
git('merge-base', '--is-ancestor', base, dispatchStart);
git('merge-base', '--is-ancestor', dispatchStart, 'HEAD');
assert.equal(git('status', '--porcelain=v1', '-uall'), '');
const before = tree(dispatchStart);
const after = tree('HEAD');
const changed = [...after].filter(([file, value]) => before.get(file) !== value);
assert.equal(checkTrees(before, after), null);
assert.ok(pins.every((file) => before.get(file) !== after.get(file)));
const oldQ4 = git('show', dispatchStart + ':' + q4);
const newQ4 = git('show', 'HEAD:' + q4);
assert.equal(checkPins(oldQ4, newQ4, after), null);
const mutatedQ4 = newQ4.replace('const PROTECTED_DIRECTORIES', 'const UNAPPROVED_DIRECTORIES');
assert.notEqual(mutatedQ4, newQ4);
assert.equal(checkPins(oldQ4, mutatedQ4, after), 'NON_PIN');
assert.equal(checkPins(oldQ4, newQ4.replace(blob(after.get(pins[0])), '0'.repeat(40)), after), 'PIN');
const forbidden = 'packages/ui-02-sandbox/web/app.mjs';
const fakeAfter = new Map(after);
fakeAfter.set(forbidden, after.get(overlay));
assert.equal(fakeAfter.size, after.size);
assert.equal(checkTrees(before, fakeAfter), 'PROTECTED');
const offsetAfter = new Map(after);
offsetAfter.delete(overlay);
offsetAfter.set('tools/ui5-offset.json', after.get(overlay));
assert.equal(offsetAfter.size, after.size);
assert.equal(checkTrees(before, offsetAfter), 'ADDED');
const badMode = new Map(after);
badMode.set(overlay, after.get(overlay).replace('100644', '100755'));
assert.equal(badMode.size, after.size);
assert.equal(checkTrees(before, badMode), 'MODE');

for (const [file, value] of after) {
  const bytes = readFileSync(new URL(file, root));
  const hash = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  assert.equal(hash, blob(value), file);
}
assert.equal(createHash('sha256').update(readFileSync(new URL(overlay, root))).digest('hex'), overlaySha);
assert.ok(changed.every(([file]) => allowed(file)));
console.log('AUDIT=PASS base=' + base + ' dispatchStart=' + dispatchStart + ' changedOrAdded=' + changed.length +
  ' checkoutByteMismatches=0 q4Pins=' + pins.length + ' negatives=5');
