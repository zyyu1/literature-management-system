import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, mkdtemp, mkdir, cp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { en, zhCN, pickLanguage, rememberLanguage, applyLanguage } from '../web/page-strings.mjs';
import { startSandbox } from '../src/sandbox.mjs';
import { createConflictModel, FIELDS } from '../../ui-01-note-conflict/src/model/conflict-model.mjs';

test('U3-01 strings frozen parity and Chinese coverage', () => {
  assert.deepEqual(Object.keys(en), Object.keys(zhCN));
  assert.ok(Object.isFrozen(en) && Object.isFrozen(zhCN));
  for (const [key, text] of Object.entries(zhCN)) {
    assert.ok(text.length && en[key].length);
    assert.match(text, /\p{Script=Han}/u);
  }
});

test('U3-02 page visible text comes from page strings and UI-1', async () => {
  const script = await readFile(new URL('../web/app.mjs', import.meta.url), 'utf8');
  const html = await readFile(new URL('../web/index.html', import.meta.url), 'utf8');
  assert.match(script, /import .*applyLanguage.*page-strings.mjs/);
  const oldText = /No research note|Research note unavailable|Action accepted|Sandbox unavailable|Device unavailable|Write edit|Sync now/;
  assert.doesNotMatch(script + html, oldText);
  for (const match of script.matchAll(/textContent\s*=\s*(['"])(.*?)\1/g)) {
    assert.equal(match[2], '', 'Visible text must come from the language objects');
  }
  assert.match(html, /lang="zh-CN"/);
  assert.match(html, /label for="language"/);
});

test('U3-03 default and failure-safe persistence', () => {
  assert.equal(pickLanguage(null), 'zh-CN');
  assert.equal(pickLanguage('en'), 'en');
  assert.equal(pickLanguage('fr'), 'zh-CN');
  assert.doesNotThrow(() => assert.equal(pickLanguage(() => { throw new Error('denied'); }), 'zh-CN'));
  const writes = [];
  assert.equal(rememberLanguage(() => ({ setItem: (...args) => writes.push(args) }), 'en'), 'en');
  assert.deepEqual(writes, [['lms.ui.lang', 'en']]);
  assert.equal(rememberLanguage(() => { throw new Error('denied'); }, 'en'), 'zh-CN');
  assert.equal(rememberLanguage(() => ({ setItem() { throw new Error('denied'); } }), 'en'), 'zh-CN');
});

test('U3-04 real gateway and language application preserve an open conflict model', async (t) => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const origin = sandbox.devices[0].gateway.origin;
  const html = await (await fetch(origin + '/')).text();
  assert.match(html, /中文/);
  const module = await (await fetch(origin + '/page-strings.mjs')).text();
  assert.match(module, /export function applyLanguage/);
  for (const path of ['/ui-01-note-conflict/src/i18n/en.mjs', '/ui-01-note-conflict/src/i18n/zh-CN.mjs']) {
    assert.equal((await fetch(origin + path)).status, 200);
  }
  const version = (revision) => ({ revision, kind: 'edit', deviceLabel: 'A', thisDevice: true,
    hlc: { wall: 1, counter: 1 }, readable: true, fieldDigests: Object.fromEntries(FIELDS.map((key) => [key, revision.repeat(2)])) });
  const a = 'a'.repeat(32);
  const b = 'b'.repeat(32);
  const model = createConflictModel({ conflict: true, runId: 'run_test', defaultRevision: a, versions: [version(a), version(b)] });
  for (const revision of model.revisionToLoad()) {
    model.finishVersion(revision, model.startVersion(revision), { ok: true, value: {
      revision, readable: true, fields: Object.fromEntries(FIELDS.map((key) => [key, revision.repeat(2)])),
    } });
  }
  model.keepWhole(a);
  const before = model.buildResolveRequest();
  const observations = {};
  const element = (name) => ({ update(...args) { observations[name] = args; } });
  const fieldLabel = {};
  const fieldOption = { value: FIELDS[0] };
  const dialog = { open: true, configure(options) { observations.dialog = options; } };
  const config = {
    page(strings, active) { observations.page = { strings, active }; },
    badges: [{ element: element('badge'), conflict: true }],
    banner: { element: element('banner'), conflict: true },
    status: element('status'), statusInput: { state: 'idle-synced' },
    fieldLabels: [[FIELDS[0], fieldLabel]], fieldOptions: [fieldOption],
    dialog, model, client: {}, onResolved() {}, openConflict() {},
  };
  for (const language of ['en', 'zh-CN']) {
    const strings = applyLanguage(language, config);
    assert.equal(observations.page.active, language);
    assert.equal(observations.page.strings, language === 'en' ? en : zhCN);
    assert.equal(observations.status[1], strings);
    assert.equal(observations.banner[2], strings);
    assert.equal(observations.badge[1], strings);
    assert.equal(fieldLabel.textContent, strings[FIELDS[0]]);
    assert.equal(fieldOption.textContent, strings[FIELDS[0]]);
    assert.ok(observations.dialog, 'Dialog must be reconfigured');
    assert.equal(observations.dialog.strings, strings);
    assert.equal(observations.dialog.model, model);
    assert.equal(dialog.open, true);
    assert.deepEqual({ ...model.buildResolveRequest(), operationId: before.operationId }, before);
  }
});

test('U3-05 CRLF fixture failure and safe reason output', async () => {
  const scratch = await mkdtemp(join(tmpdir(), 'ui3-fixture-'));
  const root = new URL('../../../', import.meta.url);
  try {
    await cp(new URL('packages/', root), join(scratch, 'packages'), { recursive: true });
    await mkdir(join(scratch, 'docs/handoffs/WP-01/fixtures'), { recursive: true });
    await mkdir(join(scratch, 'docs/handoffs/WP-02/fixtures'), { recursive: true });
    for (const [folder, name] of [['WP-01', 'wp01'], ['WP-02', 'wp02']]) {
      const fixture = await readFile(new URL('docs/handoffs/' + folder + '/fixtures/' + name + '.v1.json', root), 'utf8');
      await writeFile(join(scratch, 'docs/handoffs', folder, 'fixtures', name + '.v1.json'), fixture.replace(/\r?\n/g, '\r\n'));
    }
    const result = spawnSync(process.execPath, ['packages/ui-02-sandbox/scripts/dev-sandbox.mjs'], {
      cwd: scratch, encoding: 'utf8', timeout: 5000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /reason: fixture bytes differ/);
    assert.equal(result.stderr.trim().split('\n').length, 2);
    assert.doesNotMatch(result.stderr, /http|secret|password| at /i);
    // Inject a secret-bearing failure after deterministic in-process secret generation.
    const hook = join(scratch, 'hook.mjs');
    await writeFile(hook, [
      "import { registerHooks } from 'node:module';",
      "const secret = 'synthetic-' + crypto.randomUUID();",
      "registerHooks({ load(url, context, next) {",
      "if (url.endsWith('/src/sandbox.mjs')) return { format: 'module', shortCircuit: true,",
      "source: 'export async function startSandbox() { throw new Error(' + JSON.stringify(secret) + '); }' };",
      "return next(url, context); } });",
      "process.on('exit', () => {});",
    ].join('\n'));
    const injected = spawnSync(process.execPath, ['--import', hook, 'packages/ui-02-sandbox/scripts/dev-sandbox.mjs'], {
      cwd: scratch, encoding: 'utf8', timeout: 5000,
    });
    assert.ifError(injected.error);
    assert.equal(injected.status, 1);
    assert.match(injected.stderr, /reason: sandbox configuration or initialization failed/);
    assert.doesNotMatch(injected.stdout + injected.stderr, /synthetic-| at /);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
