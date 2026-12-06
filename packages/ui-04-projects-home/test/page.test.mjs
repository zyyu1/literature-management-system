import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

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
