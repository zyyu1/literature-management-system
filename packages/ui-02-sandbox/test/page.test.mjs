import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { papers } from '../src/papers.mjs';

test('U2-05 page uses UI-1 exports, i18n and labelled DEV controls without HTML injection', async () => {
  const [html, script] = await Promise.all(['index.html', 'app.mjs'].map((name) =>
    readFile(new URL('../web/' + name, import.meta.url), 'utf8')));
  for (const dependency of ['api/client', 'i18n/en', 'model/conflict-model', 'ui/components']) {
    assert.ok(script.includes('./ui-1/' + dependency + '.mjs'));
  }
  assert.doesNotMatch(script + html, /innerHTML|insertAdjacentHTML|WebSocket/);
  assert.match(script, /window\.setInterval\(\(\) => void refresh\(\), 2000\)/);
  assert.match(html, /<label for="field">DEV field to edit<\/label>/);
  for (const [, attributes, label] of html.matchAll(/<button([^>]*)>([^<]+)<\/button>/g)) {
    assert.ok(label.trim());
    if (attributes.includes('data-action')) assert.match(label, /^DEV · /);
  }
  assert.equal((html.match(/data-action=/g) ?? []).length, 8);
  assert.deepEqual(papers, ['user/fakeLib01/XFAKE001', 'group/fakeLib02/XFAKE001', 'user/fakeLib01/XFAKE002']);
});
