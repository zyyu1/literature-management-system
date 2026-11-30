import assert from 'node:assert/strict';
import { test } from 'node:test';
import { converge, equalView, makeFields, makeWorld, PATH } from '../support/harness.mjs';

const SEEDS = Array.from({ length: 100 }, (_, index) => 7001 + index);
const SECOND = PATH.replace('XFAKE002', 'XFAKE001');

async function scenario(seed) {
  const world = await makeWorld({ count: 3, seed });
  const { devices, service } = world;
  try {
    const paths = [PATH, SECOND];
    const accepted = new Set();
    function remember({ status, body }) {
      assert.ok(status === 200 || status === 201, JSON.stringify(body));
      accepted.add(body.revision);
      return body.revision;
    }
    const original = remember(await devices[seed % 3].create(makeFields('base ' + seed)));
    remember(await devices[(seed + 1) % 3].create(makeFields('other ' + seed), undefined, SECOND));
    await converge(devices);
    const order = [0, 1, 2].map((index) => (index + seed) % 3);
    const versions = order.slice(0, 2);
    for (const index of versions) remember(await devices[index].put(original, makeFields('concurrent ' + seed + ':' + index)));

    const kind = ['reset', '5xx', 'truncate'][seed % 3];
    service.enqueue({ kind, method: 'PROPFIND', path: '/LMS/s7-' + seed + '/devices' });
    await assert.rejects(devices[order[0]].engine.syncNow(), { code: kind === '5xx' ? '5XX' : 'RESET' });
    await converge(devices);
    const conflict = equalView(devices, await Promise.all(devices.map((device) => device.get())));
    assert.equal(conflict.conflict, true);
    if (seed % 4 !== 0) {
      const current = conflict.versions.map(({ revision }) => revision);
      const actor = devices[order[2]];
      const choice = seed % 2 ? { fields: makeFields('merged ' + seed) } : { keep: current[seed % current.length] };
      const merged = remember(await actor.resolve(current, choice));
      await converge(devices);
      if (seed % 3 === 0) remember(await devices[order[1]].put(merged, makeFields('post resolve ' + seed)));
    }
    await converge(devices);
    equalView(devices, await Promise.all(devices.map((device) => device.get(PATH))));
    equalView(devices, await Promise.all(devices.map((device) => device.get(SECOND))));
    for (const { engine } of devices) {
      const state = engine.state();
      assert.equal(state.appliedOps, accepted.size);
      assert.deepEqual(new Set(state.notes.flatMap((note) => note.versionIds)), accepted);
      assert.equal(engine.store.unlistedSegments().length, 0);
    }
    assert.equal(service.mock.deleteAttempts, 0);
    return { accepted: accepted.size, requests: service.requests().length, tuples: paths.length };
  } finally { await world.close(); }
}

test('S7-07 three HTTP devices converge with faults over 100 seeds', { timeout: 180_000 }, async () => {
  let ops = 0;
  let requests = 0;
  for (const seed of SEEDS) {
    try {
      const summary = await scenario(seed);
      ops += summary.accepted;
      requests += summary.requests;
    } catch (error) {
      assert.fail('S7-07 seed ' + seed + ': ' + (error.stack ?? error));
    }
  }
  console.log('S7-07 seeds=' + SEEDS.join(',') + ' count=' + SEEDS.length +
    ' tuples=2 accepted=' + ops + ' transportRequests=' + requests + ' zeroDelete=true');
});
