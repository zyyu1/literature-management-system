import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const root = fileURLToPath(new URL('../../../', import.meta.url));
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ui04-mut-'));
fs.cpSync(root, scratch, { recursive: true, filter: (source) => !source.split(path.sep).includes('.git') });

const mutants = [
  ['wrong-progress-denominator', 'packages/ui-04-projects-home/src/project-model.mjs',
    '? project.paperCount', '? project.statusCounts.read',
    'packages/ui-04-projects-home/test/model.test.mjs', /U4-04 progress/],
  ['ui-language-collator', 'packages/ui-04-projects-home/src/project-model.mjs',
    "new Intl.Collator('zh-CN'", "new Intl.Collator('en'", 'packages/ui-04-projects-home/test/model.test.mjs', /U4-04 three sort/],
  ['search-ignores-description', 'packages/ui-04-projects-home/src/project-model.mjs',
    " ||\n      normalizedSearch(project.description).includes(needle)", '', 'packages/ui-04-projects-home/test/model.test.mjs', /U4-04 NFC/],
  ['optimistic-before-confirmation', 'packages/ui-04-projects-home/src/project-model.mjs',
    'if (status < 200 || status >= 300 ||', 'if (false && (status < 200 || status >= 300 ||',
    'packages/ui-04-projects-home/test/model.test.mjs', /U4-07 only a confirmed/,
    ["!body.resource) return null;", "!body.resource)) return null;"]],
  ['status-does-not-touch-updated-at', 'packages/wp-03-guarded-r1-writes/src/model.mjs',
    'for (const association of paperAssociations(p.key)) projects.get(association.projectId).updatedAt = updatedAt;',
    'for (const association of paperAssociations(p.key)) void association;',
    'packages/ui-04-projects-home/test/backend.test.mjs', /U4-02 related status/],
  ['delete-control-present', 'packages/ui-04-projects-home/web/index.html',
    '</body>', '<button id="delete">Delete</button>\n</body>',
    'packages/ui-04-projects-home/test/page.test.mjs', /no delete control/],
  ['equal-demo-timestamps', 'packages/wp-03-guarded-r1-writes/src/model.mjs',
    '      updatedAt,', "      updatedAt: '2030-01-02T03:04:05.000Z',",
    'packages/ui-04-projects-home/test/backend.test.mjs', /not ok .*UI4-UX-001/],
  ['drop-focus-after-redraw', 'packages/ui-04-projects-home/web/app.mjs',
    'if (savedProject) restoreProjectFocus(savedProject, focusAction);', 'if (savedProject) void focusAction;',
    'packages/ui-04-projects-home/test/page.test.mjs', /not ok .*UI4-QA-001/],
];

function run(file) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['--test', '--test-concurrency=1', file], {
    cwd: scratch, env, encoding: 'utf8', timeout: 60_000,
  });
}

try {
  for (const file of ['packages/ui-04-projects-home/test/model.test.mjs',
    'packages/ui-04-projects-home/test/backend.test.mjs', 'packages/ui-04-projects-home/test/page.test.mjs']) {
    const baseline = run(file);
    assert.equal(baseline.status, 0, `Baseline failed for ${file}\n${baseline.stdout}\n${baseline.stderr}`);
  }
  for (const [name, relative, before, after, testFile, expected, second] of mutants) {
    const target = path.join(scratch, relative);
    const original = fs.readFileSync(target, 'utf8');
    assert.equal(original.split(before).length - 1, 1, name + ' mutation point');
    let mutated = original.replace(before, after);
    if (second) {
      assert.equal(mutated.split(second[0]).length - 1, 1, name + ' second mutation point');
      mutated = mutated.replace(second[0], second[1]);
    }
    fs.writeFileSync(target, mutated);
    const result = run(testFile);
    fs.writeFileSync(target, original);
    assert.notEqual(result.status, 0, name + ' survived');
    const output = result.stdout + result.stderr;
    assert.match(output, expected, name + ' failed for the wrong reason');
    const patchSha = createHash('sha256').update(relative + '\0' + before + '\0' + after).digest('hex');
    console.log(`MUTANT=KILLED ${name} patchSha256=${patchSha}`);
  }
  console.log(`MUTATION_SUMMARY killed=${mutants.length}/${mutants.length}`);
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
