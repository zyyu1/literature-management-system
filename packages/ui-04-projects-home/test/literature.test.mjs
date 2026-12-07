import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import { startProjectsHome } from '../src/home.mjs';
import { createLiteratureView, createPaperWrites, literatureResult, matchPaper, selectLiteratureTab, sortKeys, sortPapers } from '../src/literature-model.mjs';
import { literatureStrings } from '../web/page-strings.mjs';

assertPlatformEgressPrecondition();

const sample = { libraryType: 'user', libraryId: 'lib', itemKey: 'a', title: 'Mu\u0308ller Models',
  creators: ['陈晓'], year: 2028, doi: '10.0000/fake.models', readingStatus: 'Reading', important: true,
  addedAt: '2029-01-02', importantMarkedAt: '2029-01-03' };
const other = { ...sample, itemKey: 'b', title: 'Alpha', year: null, readingStatus: 'Read',
  important: false, addedAt: '2029-01-01', importantMarkedAt: null };

test('U5-03 diacritics and original ranges', () => {
  const match = matchPaper(sample, 'muller 陈 028 fake.mod');
  assert.equal(match.matched, true);
  assert.deepEqual(match.ranges[0], [[0, 7]]);
  assert.deepEqual(match.ranges[1], [[0, 1]]);
  assert.deepEqual(match.ranges[2], [[1, 4]]);
  assert.deepEqual(match.ranges[3], [[8, 16]]);
});

test('U5-03 search requires every term', () => {
  assert.equal(matchPaper(sample, 'models missing').matched, false);
  assert.equal(matchPaper(sample, 'models 陈').matched, true);
});

test('U5-04 shared query and filter, unfiltered counts and independent sort', () => {
  const view = createLiteratureView();
  view.query = 'models';
  view.status = 'Reading';
  view.sort.all.direction = 'asc';
  const all = literatureResult([sample, other], view);
  assert.deepEqual(all.rows, [sample]);
  assert.deepEqual(all.counts, { all: 2, important: 1 });
  selectLiteratureTab(view, 'important');
  assert.equal(view.query, 'models');
  assert.equal(view.status, 'Reading');
  assert.equal(view.sort.important.direction, 'desc');
  assert.deepEqual(literatureResult([sample, other], view).rows, [sample]);
  view.status = 'Read';
  assert.deepEqual(literatureResult([sample, other], view).rows, []);
  view.query = 'missing';
  view.status = '';
  assert.deepEqual(literatureResult([sample, other], view).rows, []);
  assert.equal(literatureResult([], view).total, 0);
});

test('U5-05 unknown years last in both directions', () => {
  for (const direction of ['asc', 'desc']) assert.deepEqual(sortPapers([other, sample], { key: 'year', direction }), [sample, other]);
});

test('U5-05 all keys reverse when distinct and ties keep identity order', () => {
  const known = { ...other, year: 2030, importantMarkedAt: '2029-02-01' };
  for (const key of [...sortKeys, 'importantMarkedAt']) {
    const asc = sortPapers([known, sample], { key, direction: 'asc' });
    assert.deepEqual(asc, sortPapers([known, sample], { key, direction: 'desc' }).reverse(), key);
  }
  assert.deepEqual(sortPapers([other, { ...other, itemKey: 'a' }], { key: 'title', direction: 'desc' }).map((row) => row.itemKey), ['a', 'b']);
});

test('U5-06 pending stays unconfirmed and blocks duplicate calls', async () => {
  const held = Promise.withResolvers();
  let requests = 0;
  let confirmed = 0;
  const manager = createPaperWrites({
    request: () => { requests++; return held.promise; }, refresh: async () => false,
    confirm: () => { confirmed++; return true; }, changed() {},
  });
  const first = manager.write('row', { kind: 'important', value: true });
  const second = manager.write('row', { kind: 'status', value: 'Read' });
  assert.equal(requests, 1);
  assert.equal(confirmed, 0);
  assert.equal(manager.get('row').pending, true);
  held.resolve({ code: 200, body: { outcome: 'CONFIRMED', resource: { important: true } } });
  await Promise.all([first, second]);
  assert.equal(confirmed, 1);
  assert.equal(manager.get('row').status, 'saved');
});

test('U5-06 stale and unknown reread before retry; definite failure keeps state', async () => {
  for (const code of [403, 412, 504]) {
    const calls = [];
    const manager = createPaperWrites({ request: async () => ({ code }), changed() {},
      refresh: async () => { calls.push('refresh'); return true; }, confirm: () => assert.fail() });
    await manager.write('row', { value: true });
    assert.deepEqual(calls, code === 403 ? [] : ['refresh']);
    assert.equal(manager.get('row').canRetry, true);
  }
});

const path = '/api/v1/projects/project_synth_alpha/papers';
const read = async (home, route = path) => (await fetch(home.origin + route)).json();
const write = async (home, route, run, revision, scope, action, value) => fetch(home.origin + route, {
  method: 'PATCH', headers: { Origin: home.origin, 'Sec-Fetch-Site': 'same-origin',
    'Content-Type': 'application/json', 'If-Match': '"' + revision + '"' },
  body: JSON.stringify({ modelRunId: run, operationId: 'op_test_' + randomUUID().replaceAll('-', ''), scope, action, value }),
});

test('U5-01 mark, re-mark and unmark preserve addedAt and other projects', async (t) => {
  const home = await startProjectsHome();
  t.after(home.close);
  const original = await read(home);
  assert.ok(original.papers.length >= 7);
  const betaPath = '/api/v1/projects/project_synth_beta/papers';
  const beta = (await read(home, betaPath)).papers[0];
  const row = original.papers.find((paper) => paper.itemKey === 'XFAKE001' && paper.libraryType === 'user');
  const route = path + '/user/fakeLib01/XFAKE001/important';
  let last = row;
  for (const value of [true, true, false]) {
    const result = await write(home, route, original.runId, last.importantRevision, 'PROJECT_ASSOCIATION', 'SET_IMPORTANT', value);
    assert.equal(result.status, 200);
    const fresh = await read(home);
    assert.equal(fresh.papers.length, original.papers.length);
    const next = fresh.papers.find((paper) => paper.itemKey === row.itemKey && paper.libraryType === row.libraryType);
    assert.equal(next.addedAt, row.addedAt);
    assert.equal(next.important, value);
    if (value) assert.ok(next.importantMarkedAt > last.importantMarkedAt);
    else assert.equal(next.importantMarkedAt, null);
    last = next;
  }
  assert.deepEqual((await read(home, betaPath)).papers[0], beta);
});

test('U5-07 project page, exact route guards, language and global status', async (t) => {
  const home = await startProjectsHome();
  t.after(home.close);
  const page = await fetch(home.origin + '/projects/project_synth_alpha');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.match(await page.text(), /id="back" href="\/"/);
  assert.equal((await fetch(home.origin + path + '?unexpected=1')).status, 404);
  assert.equal((await fetch(home.origin + '/api/v1/papers/user/fakeLib01/XFAKE001')).status, 404);
  const original = await read(home);
  const row = original.papers.find((paper) => paper.itemKey === 'XFAKE001' && paper.libraryType === 'user');
  const route = '/api/v1/papers/user/fakeLib01/XFAKE001/reading-status';
  assert.equal((await fetch(home.origin + route, { method: 'PATCH' })).status, 403);
  const result = await write(home, route, original.runId, row.readingStatusRevision, 'GLOBAL_PAPER', 'SET_READING_STATUS', 'Read');
  assert.equal(result.status, 200);
  assert.equal((await read(home, '/api/v1/projects/project_synth_beta/papers')).papers[0].readingStatus, 'Read');
  const homeList = await read(home, '/api/v1/projects?state=all');
  assert.ok(homeList.projects.find((project) => project.id === 'project_synth_alpha').statusCounts.read > original.project.statusCounts.read);
  assert.deepEqual(Object.keys(literatureStrings.en), Object.keys(literatureStrings['zh-CN']));
  const source = await readFile(new URL('../web/literature.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML/);
});

test('U5-01 fixture digest and frozen fixture digests', async () => {
  const expected = {
    'UI-5/fixtures/ui05.v1.json': '80504eb2ec4bd8a53173341d169599111f07582f861504a47dd8543694c81b35',
    'WP-01/fixtures/wp01.v1.json': '86c47a5a6ad48cc4f14dc492c64cfd2412885ece462740fc00b96d60a604be65',
    'WP-02/fixtures/wp02.v1.json': 'c4fc68afb0a1660c109c4af24620ff17279161d8e3b8e02cdf286d3e060bf888',
  };
  for (const [file, hash] of Object.entries(expected)) {
    const buffer = await readFile(new URL('../../../docs/handoffs/' + file, import.meta.url));
    assert.equal(createHash('sha256').update(buffer).digest('hex'), hash);
  }
});
