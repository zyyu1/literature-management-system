import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmedResource, filterProjects, projectProgress, projectResult, sortProjects } from '../src/project-model.mjs';

const projects = [
  { id: 'p3', name: '中', description: 'Résumé', archived: false, createdAt: '2030-01-01T00:00:00.000Z',
    updatedAt: '2030-01-03T00:00:00.000Z', paperCount: 2, statusCounts: { toRead: 0, reading: 1, read: 1 } },
  { id: 'p1', name: '阿', description: 'Cafe\u0301 topic', archived: false, createdAt: '2030-01-03T00:00:00.000Z',
    updatedAt: '2030-01-01T00:00:00.000Z', paperCount: 0, statusCounts: { toRead: 0, reading: 0, read: 0 } },
  { id: 'p2', name: 'A', description: 'archived', archived: true, createdAt: '2030-01-02T00:00:00.000Z',
    updatedAt: '2030-01-03T00:00:00.000Z', paperCount: 4, statusCounts: { toRead: 1, reading: 1, read: 2 } },
];

test('U4-04 NFC and case-insensitive search includes descriptions and state filters', () => {
  assert.deepEqual(filterProjects(projects, { query: 'CAFÉ', state: 'active' }).map((p) => p.id), ['p1']);
  assert.deepEqual(filterProjects(projects, { query: 'résumé', state: 'active' }).map((p) => p.id), ['p3']);
  assert.deepEqual(filterProjects(projects, { query: 'ARCHIVED', state: 'archived' }).map((p) => p.id), ['p2']);
});

test('U4-04 three sort keys, both directions, zh-CN names and stable id ties', () => {
  assert.deepEqual(sortProjects(projects, 'updatedAt', 'desc').map((p) => p.id), ['p2', 'p3', 'p1']);
  assert.deepEqual(sortProjects(projects, 'updatedAt', 'asc').map((p) => p.id), ['p1', 'p2', 'p3']);
  assert.deepEqual(sortProjects(projects, 'createdAt', 'desc').map((p) => p.id), ['p1', 'p2', 'p3']);
  assert.deepEqual(sortProjects(projects, 'createdAt', 'asc').map((p) => p.id), ['p3', 'p2', 'p1']);
  assert.deepEqual(sortProjects(projects, 'name', 'asc').map((p) => p.name), ['阿', '中', 'A']);
  assert.deepEqual(sortProjects(projects, 'name', 'desc').map((p) => p.name), ['A', '中', '阿']);
});

test('U4-04 progress, empty state and shown/total count', () => {
  assert.deepEqual(projectProgress(projects[0]), { total: 2, read: 1, value: 0.5 });
  assert.deepEqual(projectProgress(projects[1]), { total: 0, read: 0, value: 0 });
  const result = projectResult(projects, { query: 'é', state: 'all', sortKey: 'updatedAt', direction: 'desc' });
  assert.equal(result.shown, 2);
  assert.equal(result.total, 3);
});

test('U4-07 only a confirmed server response yields a UI resource', () => {
  const resource = { id: 'p1', name: 'Confirmed' };
  assert.deepEqual(confirmedResource(200, { outcome: 'CONFIRMED', resource }), resource);
  for (const [status, body] of [[202, { outcome: 'UNKNOWN', resource }], [500, { outcome: 'CONFIRMED', resource }],
    [412, { outcome: 'CONFLICT', resource }], [200, { outcome: 'UNKNOWN', resource }]]) {
    assert.equal(confirmedResource(status, body), null);
  }
});
