import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const pkg = 'packages/ui-02-sandbox/';
const handoff = 'docs/handoffs/UI-2/QA_HANDOFF.md';
const parse = (input) => new Map(input.split('\0').filter(Boolean).map((row) => {
  const tab = row.indexOf('\t');
  return [row.slice(tab + 1), row.slice(0, tab)];
}));

function audit(before, after) {
  for (const [path, record] of before) {
    if (!after.has(path)) return 'BASE_MISSING:' + path;
    if (after.get(path) !== record) return 'BASE_CHANGED:' + path;
  }
  for (const [path, record] of after) {
    if (before.has(path)) continue;
    if (path !== handoff && !path.startsWith(pkg)) return 'ADDITION_OUTSIDE_SCOPE:' + path;
    if (!record.startsWith('100644 blob ')) return 'ADDITION_NOT_REGULAR:' + path;
  }
  return after.has(handoff) ? null : 'HANDOFF_MISSING';
}

const before = parse(readFileSync(process.argv[2], 'utf8'));
const after = parse(readFileSync(process.argv[3], 'utf8'));
assert.ok(before.size > 0 && after.size > before.size, 'Missing Git tree input');
assert.equal(audit(before, after), null);
for (const [path, record] of before) {
  const bytes = readFileSync(path);
  const objectId = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  assert.equal(objectId, record.split(' ').at(-1), 'Checkout bytes differ at ' + path);
}

function checkSource(path, text) {
  const imports = [...text.matchAll(/(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g)].map((match) => match[1]);
  for (const dependency of imports) {
    if (/^(?:node:)?(?:net|dns(?:\/promises)?|tls|https|child_process)$/.test(dependency)) return 'FORBIDDEN_IMPORT';
    if (/^(?:node:)?http$/.test(dependency) && path !== 'src/gateway.mjs' && !path.startsWith('support/')) {
      return 'HTTP_IMPORT_OUTSIDE_ALLOWLIST';
    }
    if (!dependency.startsWith('.') && !dependency.startsWith('node:')) return 'EXTERNAL_MODULE';
  }
  for (const match of text.replaceAll('\\.', '.').matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
    if (match[1] !== '127.0.0.1') return 'EXTERNAL_URL';
  }
  return null;
}

const added = [...after.keys()].filter((path) => !before.has(path));
for (const path of added) {
  const source = readFileSync(path, 'utf8');
  assert.equal(checkSource(path.slice(pkg.length), source), null, path);
}
assert.equal(checkSource('src/sandbox.mjs', "import { createServer } from 'node:" + "http';"), 'HTTP_IMPORT_OUTSIDE_ALLOWLIST');
assert.equal(checkSource('support/helper.mjs', "import { resolve } from 'node:" + "dns/promises';"), 'FORBIDDEN_IMPORT');
assert.equal(checkSource('web/app.mjs', 'const url = ' + "'https:" + "//example.invalid';"), 'EXTERNAL_URL');

const existing = 'packages/wp-sync-2-sync-cycle/src/sync-engine.mjs';
const addedFile = added.find((path) => path.startsWith(pkg));
const blob = after.get(addedFile);
const negatives = [
  ['old package addition', (map) => { map.delete(addedFile); map.set('packages/wp-sync-2-sync-cycle/extra.mjs', blob); }, 'ADDITION_OUTSIDE_SCOPE'],
  ['offline tool addition', (map) => { map.delete(addedFile); map.set('tools/offline/extra.sh', blob); }, 'ADDITION_OUTSIDE_SCOPE'],
  ['extra handoff', (map) => { map.delete(addedFile); map.set('docs/handoffs/UI-2/other.md', blob); }, 'ADDITION_OUTSIDE_SCOPE'],
  ['existing bytes replaced', (map) => map.set(existing, blob), 'BASE_CHANGED'],
  ['existing mode changed', (map) => map.set(existing, after.get(existing).replace(/^100644 /, '100755 ')), 'BASE_CHANGED'],
  ['existing deletion with offset', (map) => { map.delete(existing); map.set(pkg + 'offset.mjs', blob); }, 'BASE_MISSING'],
];
for (const [name, mutate, reason] of negatives) {
  const changed = new Map(after);
  mutate(changed);
  assert.equal(changed.size, after.size);
  assert.ok(audit(before, changed)?.startsWith(reason + ':'), name);
  console.log('AUDIT_NEGATIVE=PASS ' + name);
}

console.log('AUDIT=PASS base=' + before.size + ' added=' + added.length +
  ' replaced=0 checkoutByteMismatches=0 negatives=' + negatives.length + ' importRules=PASS');
