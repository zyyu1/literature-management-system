// S1-07 isolation: a replica never writes a segment for another device, foreign or tampered
// segments change nothing, and the package sources never import a network module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256Hex } from '../src/canonical.mjs';
import { Replica } from '../src/replica.mjs';
import {
  DEVICE_A, DEVICE_B, DEVICE_C, seededBytes, wallClock, stateJson, throwsCode,
} from '../support/helpers.mjs';

const PKG = fileURLToPath(new URL('../', import.meta.url));
const FORBIDDEN_MODULES = ['net', 'http', 'https', 'dns'];

function makeReplica(deviceId, seed = 1) {
  return new Replica({ deviceId, randomBytes: seededBytes(seed), now: wallClock(1_700_000_000_000) });
}

test('S1-07 a replica generates segments only for its own deviceId', () => {
  const replica = makeReplica(DEVICE_A, 7);
  const createOp = replica.createNote({ noteId: 'n-isolation', body: { title: 'own' } });
  assert.equal(createOp.deviceId, DEVICE_A);
  assert.equal(replica.pendingOps().length, 1);
  throwsCode(() => replica.buildSegment({ deviceId: DEVICE_B }), 'REPLICA_FOREIGN_SEGMENT_GENERATION');
  // The refusal did not consume the outbox.
  assert.equal(replica.pendingOps().length, 1);
  const segment = replica.buildSegment();
  assert.equal(segment.deviceId, DEVICE_A);
  assert.equal(segment.entry.name.startsWith(`seg-${createOp.seq}-`), true);
  assert.deepEqual(JSON.parse(segment.bytes.toString('utf8')).map((op) => op.deviceId), [DEVICE_A]);
  assert.equal(replica.pendingOps().length, 0);
  assert.equal(replica.state().appliedOps, 1);
  // Another replica cannot be tricked into packing this replica's queue either.
  const other = makeReplica(DEVICE_B, 8);
  throwsCode(() => other.buildSegment({ deviceId: DEVICE_A }), 'REPLICA_FOREIGN_SEGMENT_GENERATION');
  throwsCode(() => other.buildSegment(), 'REPLICA_NO_PENDING_OPS');
});

test('S1-07 a replica refuses a segment carrying another device\'s ops and changes no state', () => {
  const producer = makeReplica(DEVICE_A, 11);
  producer.createNote({ noteId: 'n-foreign', body: { title: 'foreign' } });
  const segment = producer.buildSegment();
  const consumer = makeReplica(DEVICE_B, 12);
  const before = stateJson(consumer);
  throwsCode(
    () => consumer.ingestSegment(DEVICE_C, segment.bytes, segment.entry),
    'REPLICA_FOREIGN_SEGMENT',
  );
  assert.equal(stateJson(consumer), before);
  assert.deepEqual(consumer.state().notes, []);
  // The same bytes are accepted when attributed to their real device.
  const report = consumer.ingestSegment(DEVICE_A, segment.bytes, segment.entry);
  assert.equal(report.applied, 1);
  assert.equal(report.duplicate, 0);
  assert.equal(consumer.state().appliedOps, 1);
  // A HEAD entry whose seq range does not match the bytes is refused with no state change.
  const afterValid = stateJson(consumer);
  throwsCode(
    () => consumer.ingestSegment(DEVICE_A, segment.bytes, { ...segment.entry, lastSeq: segment.entry.lastSeq + 1 }),
    'REPLICA_SEGMENT_RANGE_MISMATCH',
  );
  assert.equal(stateJson(consumer), afterValid);
});

test('S1-07 tampered segment bytes are refused and leave state unchanged', () => {
  const producer = makeReplica(DEVICE_A, 21);
  producer.createNote({ noteId: 'n-tamper', body: { title: 'original', text: 'body' } });
  const segment = producer.buildSegment();
  const consumer = makeReplica(DEVICE_B, 22);
  consumer.ingestSegment(DEVICE_A, segment.bytes, segment.entry);
  const before = stateJson(consumer);

  const tamperedText = segment.bytes.toString('utf8').replace('"original"', '"tampered"');
  assert.notEqual(tamperedText, segment.bytes.toString('utf8'));
  const tampered = Buffer.from(tamperedText, 'utf8');
  throwsCode(() => consumer.ingestSegment(DEVICE_A, tampered, segment.entry), 'REPLICA_SEGMENT_HASH_MISMATCH');
  assert.equal(stateJson(consumer), before);

  // Even with a recomputed segment hash, the op-level bodyHash still refuses the tampered op.
  const rehashedEntry = { ...segment.entry, sha256: sha256Hex(tampered) };
  throwsCode(() => consumer.ingestSegment(DEVICE_A, tampered, rehashedEntry), 'OP_BODY_HASH_MISMATCH');
  assert.equal(stateJson(consumer), before);

  // Malformed bytes cannot partially mutate anything either.
  const truncated = Buffer.from(segment.bytes.toString('utf8').slice(0, 10), 'utf8');
  throwsCode(
    () => consumer.ingestSegment(DEVICE_A, truncated, { ...segment.entry, sha256: sha256Hex(truncated) }),
    'SEGMENT_DECODE_INVALID',
  );
  assert.equal(stateJson(consumer), before);
  throwsCode(
    () => consumer.ingestSegment('not-a-device', segment.bytes, segment.entry),
    'REPLICA_INVALID_DEVICE_ID',
  );
  assert.equal(stateJson(consumer), before);
});

test('S1-07 a device seq reused by a different op is refused at ingest', () => {
  const firstProducer = makeReplica(DEVICE_A, 31);
  firstProducer.createNote({ noteId: 'n-seq-one', body: { title: 'one' } });
  const firstSegment = firstProducer.buildSegment();
  const secondProducer = makeReplica(DEVICE_A, 32);
  secondProducer.createNote({ noteId: 'n-seq-two', body: { title: 'two' } });
  const secondSegment = secondProducer.buildSegment();
  const consumer = makeReplica(DEVICE_B, 33);
  consumer.ingestSegment(DEVICE_A, firstSegment.bytes, firstSegment.entry);
  const before = stateJson(consumer);
  throwsCode(
    () => consumer.ingestSegment(DEVICE_A, secondSegment.bytes, secondSegment.entry),
    'REPLICA_SEQ_CONFLICT',
  );
  assert.equal(stateJson(consumer), before);
});

test('S1-07 package sources never import net, http, https or dns', () => {
  const files = [];
  for (const directory of ['src', 'scripts']) {
    const absolute = path.join(PKG, directory);
    for (const name of fs.readdirSync(absolute).sort()) {
      if (name.endsWith('.mjs')) files.push(path.join(absolute, name));
    }
  }
  assert.ok(files.length >= 10, 'the scan must cover every source module');
  const specifierPattern = /\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
  const forbidden = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const relative = path.relative(PKG, file);
    for (const match of source.matchAll(specifierPattern)) {
      const specifier = match[1];
      assert.ok(
        specifier.startsWith('node:') || specifier.startsWith('./') || specifier.startsWith('../'),
        `${relative} imports non-builtin module ${specifier}`,
      );
      const bare = specifier.startsWith('node:') ? specifier.slice('node:'.length) : specifier;
      if (FORBIDDEN_MODULES.includes(bare)) forbidden.push(`${relative}: ${specifier}`);
    }
    assert.equal(/\bfetch\s*\(/.test(source), false, `${relative} must not use fetch()`);
    assert.equal(/\bnew\s+WebSocket\b/.test(source), false, `${relative} must not use WebSocket`);
  }
  assert.deepEqual(forbidden, []);
});

test('S1-07 package metadata declares no dependencies and only the Node engine', () => {
  const metadata = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'));
  assert.equal(metadata.name, 'wp-sync-1-oplog-core');
  assert.equal(metadata.type, 'module');
  assert.equal(metadata.private, true);
  assert.deepEqual(metadata.dependencies ?? {}, {});
  assert.deepEqual(metadata.devDependencies ?? {}, {});
  assert.match(metadata.engines.node, /22\.23\.5/);
});

test('S1-07 restoreLocal replays the own op log, restores lastSeq and the pending queue', () => {
  const replica = makeReplica(DEVICE_A, 41);
  replica.createNote({ noteId: 'n-restore', body: { title: 'first' } });
  replica.editNote('n-restore', { title: 'second' });
  const packed = [...replica.pendingOps()];
  replica.buildSegment();
  const edit2 = replica.editNote('n-restore', { title: 'third' });
  const restored = makeReplica(DEVICE_A, 42);
  const result = restored.restoreLocal([...packed, edit2], { pending: [edit2] });
  assert.deepEqual(result, { restored: 3, pending: 1 });
  assert.deepEqual(restored.state(), replica.state());
  assert.equal(stateJson(restored), stateJson(replica));
  assert.equal(restored.lastSeq, 3);
  assert.deepEqual(restored.pendingOps(), [edit2]);
  const next = restored.editNote('n-restore', { title: 'fourth' });
  assert.equal(next.seq, 4);
});

test('S1-07 restoreLocal refuses foreign ops and seq gaps without changing state', () => {
  const source = makeReplica(DEVICE_A, 51);
  const foreign = source.createNote({ noteId: 'n-restore-foreign', body: { title: 'x' } });
  const target = makeReplica(DEVICE_B, 52);
  const before = stateJson(target);
  assert.throws(() => target.restoreLocal([foreign]), /REPLICA_RESTORE_FOREIGN_OP/);
  assert.equal(stateJson(target), before);

  const own = makeReplica(DEVICE_B, 53);
  const op = own.createNote({ noteId: 'n-restore-gap', body: { title: 'y' } });
  const gapReplica = makeReplica(DEVICE_B, 54);
  assert.throws(() => gapReplica.restoreLocal([{ ...op, seq: 2 }]), /REPLICA_RESTORE_SEQ_GAP/);
  assert.equal(stateJson(gapReplica), before);
});
