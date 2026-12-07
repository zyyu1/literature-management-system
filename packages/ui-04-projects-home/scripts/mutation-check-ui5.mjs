import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const root = fileURLToPath(new URL('../../../', import.meta.url));
const pkg = 'packages/ui-04-projects-home';
const frontend = pkg + '/src/literature-model.mjs';
const backend = 'packages/wp-03-guarded-r1-writes/src/model.mjs';
const mutants = [
  ['no-diacritics-fold', frontend, String.raw`.replace(/\p{M}/gu, '')`, '', 'U5-03 diacritics'],
  ['or-search', frontend, 'const matched = terms.every', 'const matched = terms.some', 'U5-03 search requires'],
  ['missing-year-first-desc', frontend, 'return a.year == null ? 1 : -1;', 'return (a.year == null ? 1 : -1) * factor;', 'U5-05 unknown years'],
  ['search-reset-on-tab', frontend, '  view.tab = tab;', "  view.tab = tab; view.query = '';",
    'U5-04 shared query'],
  ['optimistic-star', frontend, '    changed(key);\n    let status', "    confirm(key, action, { important: action.value });\n    changed(key);\n    let status",
    'U5-06 pending stays'],
  ['duplicate-pending', frontend, '    if (entries.get(key)?.pending) return;', '    if (false) return;', 'U5-06 pending stays'],
  ['no-remark-refresh', backend, '    a.important = value === true;', '    if (a.important && value === true) return a;\n    a.important = value === true;', 'U5-01 mark, re-mark'],
  ['mark-changes-added-at', backend, '    a.importantMarkedAt = a.important ? updatedAt : null;',
    '    a.importantMarkedAt = a.important ? updatedAt : null;\n    a.addedAt = updatedAt;', 'U5-01 mark, re-mark'],
];

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ui05-mut-'));
try {
  fs.cpSync(root, scratch, { recursive: true, filter: (source) => !source.split(path.sep).includes('.git') });
  const run = (name) => spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-name-pattern', name,
    pkg + '/test/literature.test.mjs'], { cwd: scratch, encoding: 'utf8', timeout: 15_000 });
  for (const [label, file, before, after, name] of mutants) {
    const target = path.join(scratch, file);
    const original = fs.readFileSync(target, 'utf8');
    assert.equal(original.split(before).length, 2, label);
    const baseline = run(name);
    assert.equal(baseline.status, 0, baseline.stdout + baseline.stderr);
    assert.match(baseline.stdout, /# pass 1\b/);
    fs.writeFileSync(target, original.replace(before, after));
    const result = run(name);
    fs.writeFileSync(target, original);
    assert.equal(result.error, undefined, label);
    assert.equal(result.status, 1, label + '\n' + result.stdout + result.stderr);
    assert.ok(result.stdout.split('\n').some((line) => /^not ok \d+/.test(line) && line.includes(name)), label + '\n' + result.stdout);
    assert.match(result.stdout, /ERR_ASSERTION/, label);
    console.log('U5_MUTANT=KILLED ' + label);
  }
  console.log('U5_MUTATION_SUMMARY killed=' + mutants.length + '/' + mutants.length);
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
