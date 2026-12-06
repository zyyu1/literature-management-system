import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  startServer, PROJECT_PATH, READING_STATUS_PATH, IMPORTANT_PATH, XFAKE001,
  createBody, projectPatchBody, readingStatusBody, importantBody,
} from '../../wp-03-guarded-r1-writes/support/harness.mjs';
import { ACTION } from '../../wp-03-guarded-r1-writes/src/contract.mjs';
import { SORT_KEYS, sortProjects } from '../src/project-model.mjs';

const ALPHA = 'project_synth_alpha';

test('UI4-UX-001 distinct demo keys reverse each order and successive writes lead latest-updated', async (t) => {
  const ctx = await startServer(t);
  const list = async () => (await ctx.get('/api/v1/projects?state=all', ctx.owner)).body.projects;
  const projects = await list();
  const ids = (key, direction) => sortProjects(projects, key, direction).map((project) => project.id);
  for (const key of SORT_KEYS) {
    assert.equal(new Set(projects.map((project) => project[key])).size, projects.length, key);
    assert.deepEqual(ids(key, 'asc'), ids(key, 'desc').reverse(), key);
  }
  assert.equal(new Set([ids('name', 'asc'), ids('createdAt', 'desc'), ids('updatedAt', 'desc')]
    .map((order) => order.join(','))).size, 3);
  let latest = sortProjects(projects, 'updatedAt', 'desc')[0].updatedAt;
  for (const name of ['First edit', 'Second edit']) {
    const before = ctx.srv.control.project(ALPHA);
    const result = await ctx.call('PATCH', PROJECT_PATH(ALPHA), ctx.owner, {
      ifMatch: `"${before.revision}"`, body: projectPatchBody(ctx.runId, ACTION.SET_DETAILS, { name }),
    });
    assert.equal(result.status, 200);
    assert.ok(result.body.resource.updatedAt > latest);
    latest = result.body.resource.updatedAt;
    assert.equal(sortProjects(await list(), 'updatedAt', 'desc')[0].id, ALPHA);
  }
});

test('U4-01 backend fields, overlay, global status counts, empty and archived Projects', async (t) => {
  const ctx = await startServer(t);
  const all = await ctx.get('/api/v1/projects?state=all', ctx.owner);
  assert.equal(all.status, 200);
  const byId = new Map(all.body.projects.map((project) => [project.id, project]));
  assert.equal(byId.get(ALPHA).description, '合成综述项目，用于验证项目首页。');
  assert.deepEqual(byId.get(ALPHA).statusCounts, { toRead: 1, reading: 1, read: 0 });
  assert.deepEqual(byId.get('project_synth_beta').statusCounts, { toRead: 0, reading: 1, read: 0 });
  assert.deepEqual(byId.get('project_synth_gamma').statusCounts, { toRead: 0, reading: 1, read: 1 });
  assert.equal(byId.get('project_synth_beta').archived, true);
  for (const project of byId.values()) {
    assert.match(project.createdAt, /^2030-01-02T03:04:05\.\d{3}Z$/);
    assert.match(project.updatedAt, /^2030-01-02T03:04:05\.\d{3}Z$/);
  }
  const created = await ctx.call('POST', '/api/v1/projects', ctx.owner, {
    ifNoneMatch: '*', body: createBody(ctx.runId, 'project_ui4_empty', 'Empty', undefined, '  e\u0301  '),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.resource.description, 'é');
  assert.deepEqual(created.body.resource.statusCounts, { toRead: 0, reading: 0, read: 0 });
  assert.equal(created.body.resource.createdAt, created.body.resource.updatedAt);
});

test('U4-02 SET_DETAILS, validation, preconditions and Project timestamps', async (t) => {
  const ctx = await startServer(t);
  const before = ctx.srv.control.project(ALPHA);
  const changed = await ctx.call('PATCH', PROJECT_PATH(ALPHA), ctx.owner, {
    ifMatch: `"${before.revision}"`, body: projectPatchBody(ctx.runId, ACTION.SET_DETAILS,
      { description: '  Résumé e\u0301  ' }),
  });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.resource.name, before.name);
  assert.equal(changed.body.resource.description, 'Résumé é');
  assert.ok(changed.body.resource.updatedAt > before.updatedAt);
  assert.equal(changed.body.resource.createdAt, before.createdAt);
  const stale = await ctx.call('PATCH', PROJECT_PATH(ALPHA), ctx.owner, {
    ifMatch: `"${before.revision}"`, body: projectPatchBody(ctx.runId, ACTION.SET_DETAILS, { name: 'Stale' }),
  });
  assert.equal(stale.status, 412);
  assert.equal(ctx.srv.control.project(ALPHA).name, before.name);
  for (const description of ['x'.repeat(2001), 'bad\u0007value', '\ud800']) {
    const current = ctx.srv.control.project(ALPHA);
    const invalid = await ctx.call('PATCH', PROJECT_PATH(ALPHA), ctx.owner, {
      ifMatch: `"${current.revision}"`, body: projectPatchBody(ctx.runId, ACTION.SET_DETAILS, { description }),
    });
    assert.equal(invalid.status, 422);
    assert.equal(invalid.body.error.code, 'INVALID_DESCRIPTION');
  }
  const empty = await ctx.call('PATCH', PROJECT_PATH(ALPHA), ctx.owner, {
    ifMatch: `"${ctx.srv.control.project(ALPHA).revision}"`, body: projectPatchBody(ctx.runId, ACTION.SET_DETAILS),
  });
  assert.equal(empty.status, 422);
});

test('U4-02 related status and Important writes advance only the applicable Project updatedAt', async (t) => {
  const ctx = await startServer(t);
  const before = Object.fromEntries(['project_synth_alpha', 'project_synth_beta', 'project_synth_gamma']
    .map((id) => [id, ctx.srv.control.project(id).updatedAt]));
  const paper = ctx.srv.control.paper(['owner_synth_001', ...XFAKE001]);
  const status = await ctx.call('PATCH', READING_STATUS_PATH(XFAKE001), ctx.owner, {
    ifMatch: `"${paper.revision}"`, body: readingStatusBody(ctx.runId, 'To Read'),
  });
  assert.equal(status.status, 200);
  const afterStatus = await ctx.get('/api/v1/projects?state=all', ctx.owner);
  for (const project of afterStatus.body.projects) assert.ok(project.updatedAt > before[project.id]);
  const counts = new Map(afterStatus.body.projects.map((project) => [project.id, project.statusCounts]));
  assert.deepEqual(counts.get(ALPHA), { toRead: 2, reading: 0, read: 0 });
  assert.deepEqual(counts.get('project_synth_beta'), { toRead: 1, reading: 0, read: 0 });
  assert.deepEqual(counts.get('project_synth_gamma'), { toRead: 1, reading: 0, read: 1 });
  const alphaBeforeImportant = ctx.srv.control.project(ALPHA).updatedAt;
  const betaBeforeImportant = ctx.srv.control.project('project_synth_beta').updatedAt;
  const association = ctx.srv.control.association(ALPHA, ['owner_synth_001', ...XFAKE001]);
  const important = await ctx.call('PATCH', IMPORTANT_PATH(ALPHA, XFAKE001), ctx.owner, {
    ifMatch: `"${association.revision}"`, body: importantBody(ctx.runId, false),
  });
  assert.equal(important.status, 200);
  assert.ok(ctx.srv.control.project(ALPHA).updatedAt > alphaBeforeImportant);
  assert.equal(ctx.srv.control.project('project_synth_beta').updatedAt, betaBeforeImportant);
});

test('U4-03 frozen WP fixtures stay byte-identical and old projection fields remain additive', async (t) => {
  const [wp01, wp02] = await Promise.all([
    readFile(new URL('../../../docs/handoffs/WP-01/fixtures/wp01.v1.json', import.meta.url)),
    readFile(new URL('../../../docs/handoffs/WP-02/fixtures/wp02.v1.json', import.meta.url)),
  ]);
  assert.equal(wp01.length, 4573);
  assert.equal(wp02.length, 4989);
  assert.equal(createHash('sha256').update(wp01).digest('hex'), '86c47a5a6ad48cc4f14dc492c64cfd2412885ece462740fc00b96d60a604be65');
  assert.equal(createHash('sha256').update(wp02).digest('hex'), 'c4fc68afb0a1660c109c4af24620ff17279161d8e3b8e02cdf286d3e060bf888');
  const ctx = await startServer(t);
  const response = await ctx.get('/api/v1/projects?state=all', ctx.owner);
  for (const project of response.body.projects) {
    for (const oldField of ['id', 'name', 'archived', 'revision', 'paperCount', 'importantCount']) {
      assert.ok(Object.hasOwn(project, oldField), `${project.id} ${oldField}`);
    }
  }
});
