import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { checkImports } from './import-audit.mjs';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const BASE = '7e94a74a0443aa04f30f081bcf767d6db74cc60b';
const BRANCH = 'exec/WP-SYNC-5-live-smoke';
const PACKAGE = 'packages/wp-sync-5-live-smoke/';
const HANDOFF = 'docs/handoffs/WP-SYNC-5/QA_HANDOFF.md';
const RUN = 'docs/handoffs/WP-SYNC-5/run-smoke.sh';
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const git = (args, options = {}) => execFileSync('git', args, { cwd: root, encoding: 'utf8', ...options }).trim();

function tree(commit) {
  return new Map(git(['ls-tree', '-r', '-z', '--full-tree', commit]).split('\0').filter(Boolean).map((row) => {
    const tab = row.indexOf('\t');
    return [row.slice(tab + 1), row.slice(0, tab)];
  }));
}

function audit(base, candidate) {
  for (const [path, record] of base) {
    if (!candidate.has(path)) return 'BASE_MISSING:' + path;
    if (candidate.get(path) !== record) return 'BASE_CHANGED:' + path;
  }
  for (const path of candidate.keys()) {
    if (!base.has(path) && path !== HANDOFF && path !== RUN && !path.startsWith(PACKAGE)) return 'ADDITION_OUTSIDE_SCOPE:' + path;
  }
  if (!candidate.has(HANDOFF) || !candidate.has(RUN)) return 'HANDOFF_MISSING';
  return null;
}

assert.equal(git(['branch', '--show-current']), BRANCH);
git(['merge-base', '--is-ancestor', BASE, 'HEAD']);
assert.equal(git(['status', '--porcelain']), '');
const before = tree(BASE);
const after = tree('HEAD');
assert.equal(audit(before, after), null);
assert.deepEqual(checkImports(join(root, PACKAGE)), []);

const basePaths = [...before.keys()];
const blobIds = git(['hash-object', '--no-filters', '--stdin-paths'], { input: basePaths.join('\n') + '\n' }).split('\n');
assert.equal(blobIds.length, basePaths.length);
for (const [index, path] of basePaths.entries()) {
  assert.equal(blobIds[index], before.get(path).split(' ').at(-1), 'Checkout byte mismatch at ' + path);
}

const newPackagePath = [...after.keys()].find((path) => !before.has(path) && path.startsWith(PACKAGE));
assert.ok(newPackagePath);
const existing = 'packages/wp-sync-2-sync-cycle/src/sync-engine.mjs';
const incoming = after.get(newPackagePath);
const cases = [
  ['forbidden old package addition', (map) => { map.delete(newPackagePath); map.set('packages/wp-sync-2-sync-cycle/added.mjs', incoming); }, 'ADDITION_OUTSIDE_SCOPE:'],
  ['protected tooling addition', (map) => { map.delete(newPackagePath); map.set('tools/offline/added.sh', incoming); }, 'ADDITION_OUTSIDE_SCOPE:'],
  ['unapproved handoff addition', (map) => { map.delete(newPackagePath); map.set('docs/handoffs/WP-SYNC-5/other.md', incoming); }, 'ADDITION_OUTSIDE_SCOPE:'],
  ['existing blob replacement', (map) => map.set(existing, incoming), 'BASE_CHANGED:'],
  ['existing mode change', (map) => map.set(existing, after.get(existing).replace(/^100644 /, '100755 ')), 'BASE_CHANGED:'],
  ['existing deletion offset by allowed addition', (map) => { map.delete(existing); map.set(PACKAGE + 'offset.mjs', incoming); }, 'BASE_MISSING:'],
];

for (const [name, mutate, expected] of cases) {
  const changed = new Map(after);
  mutate(changed);
  assert.equal(changed.size, after.size, name);
  const found = audit(before, changed);
  assert.ok(found?.startsWith(expected), name + ': ' + found);
  console.log('AUDIT_NEGATIVE=PASS ' + name + ' ' + found);
}

console.log('AUDIT=PASS base=' + before.size + ' added=' + (after.size - before.size) +
  ' replaced=0 checkoutByteMismatches=0 negatives=' + cases.length + ' importRules=PASS');
