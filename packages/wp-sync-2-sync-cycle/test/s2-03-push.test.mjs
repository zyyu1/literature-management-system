// S2-03 push: segment + HEAD, GET-back verification, collisions, corruption, lost responses,
// self-412 recovery, the seen vector, and single-writer write scope.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  makeWorld, DEVICE_A, DEVICE_B, suffixSource, writeScopeViolations, rejection,
} from '../support/helpers.mjs';

function paths(world) {
  const base = `/LMS/${world.vaultId}/devices/${DEVICE_A}`;
  return { base, head: `${base}/HEAD.json`, ops: `${base}/ops` };
}

function decodeHead(world) {
  const { head } = paths(world);
  return JSON.parse(world.mock.rawBytes(head).toString());
}

function sha(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function suffixSequence(values) {
  let index = 0;
  return () => {
    const value = values[Math.min(index, values.length - 1)];
    index += 1;
    return value;
  };
}

test('S2-03 a push writes one segment, GETs it back, then appends it to HEAD with the seen vector', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const engine = world.device(0).engine;
  engine.createNote({ noteId: 'note-push-one', body: { title: 'one' } });
  engine.editNote('note-push-one', { title: 'one-edited' });
  await engine.syncNow();

  const { head, ops } = paths(world);
  const headData = decodeHead(world);
  assert.equal(headData.lastSeq, 2);
  assert.equal(headData.segments.length, 1);
  assert.equal(headData.segments[0].firstSeq, 1);
  assert.equal(headData.segments[0].lastSeq, 2);
  assert.equal(headData.seen[DEVICE_A], 2);
  assert.equal(headData.seen[DEVICE_B] ?? 0, 0);

  const segmentPath = `${ops}/${headData.segments[0].name}`;
  const bytes = world.mock.rawBytes(segmentPath);
  assert.equal(sha(bytes), headData.segments[0].sha256);
  assert.deepEqual(JSON.parse(bytes.toString()).map((op) => op.seq), [1, 2]);

  const record = world.device(0).store.segments()[0];
  assert.equal(record.state, 'listed');

  const requests = world.mock.requests();
  const indexOf = (predicate) => requests.findIndex(predicate);
  const probe = indexOf((item) => item.method === 'GET' && item.path === segmentPath);
  const put = indexOf((item) => item.method === 'PUT' && item.path === segmentPath);
  const verify = indexOf((item) => item.method === 'GET' && item.path === segmentPath && item.tick >= 0 && item !== requests[probe]);
  const headGet = indexOf((item) => item.method === 'GET' && item.path === head);
  const headPut = indexOf((item) => item.method === 'PUT' && item.path === head);
  assert.ok(probe >= 0 && put > probe, 'the segment name is probed with GET before the PUT');
  assert.ok(verify > put, 'the segment is GET-ed back after the PUT');
  assert.ok(headGet > verify, 'HEAD is read after the GET-back verification');
  assert.ok(headPut > headGet, 'HEAD is written after it was read');
  assert.equal(requests.filter((item) => item.method === 'PUT' && item.path === segmentPath).length, 1);
  assert.equal(requests.filter((item) => item.method === 'PUT' && item.path === head).length, 1);
  assert.equal(requests.find((item) => item.method === 'PUT' && item.path === head).ifMatch, undefined,
    'the first HEAD has no If-Match');
  assert.equal(world.mock.deleteAttempts, 0);
  assert.deepEqual(writeScopeViolations(world), []);
  assert.equal(engine.status().lastCycle.pushedSegments, 1);
});

test('S2-03 a corrupted upload is detected by the GET-back hash and republished under a new name', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const engine = world.device(0).engine;
  const { head, ops } = paths(world);
  const firstName = `seg-1-${suffixSource(1, 0)()}.json`;
  world.mock.injectFault({ kind: 'corrupt', method: 'PUT', path: `${ops}/${firstName}`, mode: 'flip' });
  engine.createNote({ noteId: 'note-corrupt', body: { title: 'corrupt', text: 'x'.repeat(64) } });
  await engine.syncNow();

  const headData = decodeHead(world);
  assert.equal(headData.segments.length, 1);
  assert.notEqual(headData.segments[0].name, firstName, 'the bad name is never reused');
  const goodName = headData.segments[0].name;
  const goodBytes = world.mock.rawBytes(`${ops}/${goodName}`);
  assert.equal(sha(goodBytes), headData.segments[0].sha256);
  assert.equal(JSON.stringify(engine.state()), JSON.stringify(engine.replica.state()));
  assert.equal(engine.state().appliedOps, 1);

  // The corrupted first upload stays as an orphan and is not listed.
  assert.equal(world.mock.rawExists(`${ops}/${firstName}`), true);
  assert.notEqual(sha(world.mock.rawBytes(`${ops}/${firstName}`)), headData.segments[0].sha256);
  assert.equal(headData.segments.some((entry) => entry.name === firstName), false);
  assert.ok(engine.logs().some((entry) => entry.event === 'push.verify-mismatch'));
  assert.equal(engine.status().lastCycle.pushedSegments, 1);
});

test('S2-03 a name collision (unlisted foreign file) is detected with GET and a new name is used', async () => {
  const firstSuffix = '1'.repeat(32);
  const secondSuffix = '2'.repeat(32);
  const world = makeWorld({
    deviceIds: [DEVICE_A],
    engineOptions: () => ({ segmentNameSuffix: suffixSequence([firstSuffix, secondSuffix]) }),
  });
  const engine = world.device(0).engine;
  const { head, ops } = paths(world);
  const collidingPath = `${ops}/seg-1-${firstSuffix}.json`;
  world.mock.seedFile(collidingPath, Buffer.from('{"foreign":true}'));
  engine.createNote({ noteId: 'note-collision', body: { title: 'collision' } });
  await engine.syncNow();

  assert.equal(world.mock.rawBytes(collidingPath).toString(), '{"foreign":true}', 'the foreign file is untouched');
  const headData = decodeHead(world);
  assert.equal(headData.segments.length, 1);
  assert.equal(headData.segments[0].name, `seg-1-${secondSuffix}.json`);
  assert.equal(sha(world.mock.rawBytes(`${ops}/${headData.segments[0].name}`)), headData.segments[0].sha256);
  assert.ok(engine.logs().some((entry) => entry.event === 'push.name-collision'));
  assert.equal(engine.state().appliedOps, 1);
});

test('S2-03 a lost PUT response is treated as an unknown upload and retried under a new name', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const engine = world.device(0).engine;
  const { head, ops } = paths(world);
  const firstName = `seg-1-${suffixSource(1, 0)()}.json`;
  world.mock.injectFault({ kind: 'lost-response', method: 'PUT', path: `${ops}/${firstName}` });
  engine.createNote({ noteId: 'note-lost', body: { title: 'lost' } });
  await engine.syncNow();

  // The server applied the first write even though the client saw an error: it stays as an orphan.
  assert.equal(world.mock.rawExists(`${ops}/${firstName}`), true);
  const headData = decodeHead(world);
  assert.equal(headData.segments.length, 1);
  assert.notEqual(headData.segments[0].name, firstName);
  assert.equal(sha(world.mock.rawBytes(`${ops}/${headData.segments[0].name}`)), headData.segments[0].sha256);
  const listedNames = headData.segments.map((entry) => entry.name);
  assert.equal(listedNames.filter((name) => name === firstName).length, 0);
  assert.equal(engine.state().appliedOps, 1);
  assert.ok(engine.logs().some((entry) => entry.event === 'push.put-uncertain'));
});

test('S2-03 a self-inflicted 412 on the own HEAD re-reads it and retries', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const engine = world.device(0).engine;
  const { head } = paths(world);
  world.mock.injectFault({ kind: 'status', status: 412, method: 'PUT', path: head });
  engine.createNote({ noteId: 'note-412', body: { title: '412' } });
  await engine.syncNow();

  const headData = decodeHead(world);
  assert.equal(headData.segments.length, 1);
  const headGets = world.mock.requests().filter((item) => item.method === 'GET' && item.path === head);
  const headPuts = world.mock.requests().filter((item) => item.method === 'PUT' && item.path === head);
  assert.ok(headGets.length >= 2, 'the HEAD is re-read after the 412');
  assert.deepEqual(headPuts.map((item) => item.status), [412, 201]);
  assert.equal(engine.state().appliedOps, 1);
});

test('S2-03 the current seen vector is written into HEAD and If-Match protects the second write', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const engine = world.device(0).engine;
  engine.store.setSeen(DEVICE_B, 7);
  engine.createNote({ noteId: 'note-seen', body: { title: 'seen' } });
  await engine.syncNow();
  const firstHead = decodeHead(world);
  assert.equal(firstHead.seen[DEVICE_A], 1);
  assert.equal(firstHead.seen[DEVICE_B], 7);

  engine.editNote('note-seen', { title: 'seen-edited' });
  await engine.syncNow();
  const headPuts = world.mock.requests().filter((item) => item.method === 'PUT' && item.path === paths(world).head);
  assert.equal(headPuts.length, 2);
  assert.equal(typeof headPuts[0].ifMatch, 'undefined');
  assert.equal(typeof headPuts[1].ifMatch, 'string', 'the second HEAD write carries If-Match');
  const secondHead = JSON.parse(world.mock.rawBytes(paths(world).head).toString());
  assert.equal(secondHead.seen[DEVICE_A], 2);
  assert.equal(secondHead.seen[DEVICE_B], 7);
});

test('S2-03 a transient HEAD failure keeps the segment queued and retries', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A] });
  const engine = world.device(0).engine;
  const { head } = paths(world);
  world.mock.injectFault({ kind: 'transient', method: 'PUT', path: head, times: 1 });
  engine.createNote({ noteId: 'note-head-fail', body: { title: 'head failure' } });
  const error = await rejection(engine.syncNow());
  assert.equal(error.code, 'TRANSPORT_HTTP_5XX');

  const unlisted = engine.store.unlistedSegments();
  assert.equal(unlisted.length, 1, 'the segment stays queued for the next cycle');
  assert.equal(unlisted[0].state, 'verified');
  assert.equal(world.mock.rawExists(head), false, 'no HEAD was written');

  await engine.syncNow();
  assert.equal(engine.store.unlistedSegments().length, 0);
  const headData = decodeHead(world);
  assert.equal(headData.segments.length, 1);
  assert.equal(headData.lastSeq, 1);
  assert.equal(engine.state().appliedOps, 1);
});

test('S2-03 push never writes outside the device\'s own subtree and never removes a file', async () => {
  const world = makeWorld({ deviceIds: [DEVICE_A, DEVICE_B] });
  const [a, b] = world.devices;
  a.engine.createNote({ noteId: 'note-a', body: { title: 'a' } });
  b.engine.createNote({ noteId: 'note-b', body: { title: 'b' } });
  await a.engine.syncNow();
  await b.engine.syncNow();
  assert.deepEqual(writeScopeViolations(world), []);
  assert.equal(world.mock.deleteAttempts, 0);
  for (const record of world.mock.requests()) {
    if (record.method === 'PUT' || record.method === 'MKCOL') {
      assert.ok(
        record.path === '/LMS'
        || record.path === `/LMS/${world.vaultId}`
        || record.path === `/LMS/${world.vaultId}/devices`
        || record.path === `/LMS/${world.vaultId}/vault.json`
        || record.path.startsWith(`/LMS/${world.vaultId}/devices/${record.caller}`),
        `unauthorized write ${record.method} ${record.path} by ${record.caller}`,
      );
    }
  }
});
