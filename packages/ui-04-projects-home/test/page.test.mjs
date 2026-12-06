import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { chooseProjectFocus } from '../src/project-model.mjs';
import { languages } from '../web/page-strings.mjs';

test('UI4-QA-001 chooses the re-rendered control, project heading or visible filter', async () => {
  const targets = { control: {}, heading: {}, create: {}, filter: {} };
  assert.equal(chooseProjectFocus({ ...targets, action: 'create' }), targets.create);
  for (const action of ['edit', 'archive', 'restore']) {
    assert.equal(chooseProjectFocus({ ...targets, action }), targets.control);
    assert.equal(chooseProjectFocus({ ...targets, action, control: null }), targets.heading);
    assert.equal(chooseProjectFocus({ ...targets, action, control: null, heading: null }), targets.filter);
  }
  const script = await readFile(new URL('../web/app.mjs', import.meta.url), 'utf8');
  assert.match(script, /render\(\);\s+if \(savedProject\) restoreProjectFocus\(savedProject, focusAction\)/);
  assert.match(script, /render\(\);\s+restoreProjectFocus\(project.id, project.archived/);
});

test('UI4-D-001 total literature wording stays separate from project search counts', () => {
  assert.equal(languages['zh-CN'].papers(3), '共 3 篇文献');
  assert.equal(languages.en.papers(3), '3 papers');
  assert.equal(languages['zh-CN'].count({ shown: 1, total: 3 }), '显示 1 / 共 3 个项目');
});

test('U4-06/U4-07 page is string-driven, accessible, confirmed-only and has no delete control', async () => {
  const [html, script, css] = await Promise.all(['index.html', 'app.mjs', 'styles.css']
    .map((name) => readFile(new URL('../web/' + name, import.meta.url), 'utf8')));
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(script, /from '.\/page-strings\.mjs'/);
  assert.match(script, /confirmedResource/);
  assert.match(script, /else if \(!result\.resource\)/);
  assert.match(script, /await load\(\)/);
  assert.doesNotMatch(script + html, /innerHTML|insertAdjacentHTML|method:\s*['"]DELETE|data-action=['"]delete|id=['"]delete/i);
  assert.doesNotMatch(html, />\s*(?:New project|Edit|Archive|Restore|Search|No literature)\s*</i);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /role="alert" aria-live="assertive"/);
  assert.match(html, /<dialog[^>]+aria-labelledby="dialog-title"/);
  assert.match(script, /event\.key !== 'Tab'/);
  assert.match(script, /dialogTrigger\?\.isConnected/);
  assert.match(css, /@media \(max-width: 42rem\)/);
  assert.match(css, /100dvh/);
  assert.doesNotMatch(script + html + css, /purple|#(?:6d28d9|7c3aed|8b5cf6)/i);
});

test('U4-07 page never changes the Project collection before a server confirmation', async () => {
  const script = await readFile(new URL('../web/app.mjs', import.meta.url), 'utf8');
  const assignments = [...script.matchAll(/projects\s*=\s*/g)].map((match) => match.index);
  assert.equal(assignments.length, 3, 'declaration plus two load outcomes only');
  assert.doesNotMatch(script, /projects\.(?:push|splice)|projects\s*=\s*projects\.(?:map|filter)/);
});
