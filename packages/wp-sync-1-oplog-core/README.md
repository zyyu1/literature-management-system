# WP-SYNC-1 — per-device op-log core (synthetic, local only)

`wp-sync-1-oplog-core` is the isolated core of the WP-SYNC-1 sync design (binding handoff
`docs/handoffs/WP-SYNC-1/DESIGN.md`, authority D007-A120). It is a pure in-memory library: **no
network, no transport, no persistence, no UI and no real data**. The only built-in module used by
`src/` is `node:crypto`; the audit and mutation scripts additionally use `node:child_process`,
`node:fs`, `node:path` and `node:url` to read Git and temporary scratch copies.

Requirements: Node `>=22.23.5`, ES modules. There are no dependencies (not even dev dependencies).

## Modules

| Path | Responsibility |
| --- | --- |
| `src/canonical.mjs` | Canonical JSON (recursively sorted keys, no whitespace, UTF-8) and SHA-256 helpers. |
| `src/ids.mjs` | 128-bit random ids (opId, deviceId, segment suffix) with an injectable RNG. |
| `src/hlc.mjs` | Hybrid logical clock with an injectable wall clock: `tick()`, `receive(remote)`, skew clamping and the `(hlc, deviceId, seq)` total order. |
| `src/op.mjs` | Closed op schema (`create` / `edit` / `delete` / `resolve`), parents rules, whole-note `body`, `bodyHash`, reserved `enc` refusal, dedicated reason codes. |
| `src/segment.mjs` | One device's contiguous ops as an immutable `seg-<firstSeq>-<rand>.json` array, ≤ 1 MiB, encode/decode/validate/sha256. |
| `src/head.mjs` | Per-device HEAD (`lastSeq`, ordered segment descriptors, `seen` vector), `appendSegment()` and `verifySegment()`; orphans are ignored until listed. |
| `src/graph.mjs` | Per-note version graph: heads, fast-forward, conflicts retaining every head body, resolve (keep / merge), concurrent resolves, delete-vs-edit, pending parents, refused cycles, deterministic application order. |
| `src/replica.mjs` | In-memory device replica: local create/edit/delete/resolve, local `pendingOps()` (push queue), `pendingParentOps()` / `state().pending` (parents not arrived yet), own-device segment packing, all-or-nothing segment ingest and deterministic `state()`. |

## Model in one screen

* A version is an op that produced content; `versionId = opId`.
* Heads are the applied versions that no applied op names as a parent. More than one head is a
  conflict; **all head bodies stay exposed and none is dropped**.
* A `resolve` op names every current head as a parent and carries either
  `choice: "merge"` (user-supplied body) or `choice: "keep:<versionId>"` (body byte-identical to that
  head's body). Any device may write it. Concurrent resolves are a new conflict and both are kept.
* Delete versus edit is a conflict; the edit is the default display head and the delete is retained.
* Ops are applied in `(hlc, deviceId, seq)` order and the resulting `state()` is a function of the op
  set only: segment arrival order does not matter and duplicate delivery is idempotent.
* An op whose parent has not arrived is held as `pending` until the parent arrives. A parent cycle is
  refused. An op that reuses a device seq for a different op is refused.
* `enc` is reserved for the later encryption work (Q8): any op carrying it is rejected with
  `OP_ENC_RESERVED` in v1. Unknown op keys are rejected with `OP_UNKNOWN_KEY`.

Every rejection carries a dedicated code (`OP_*`, `SEGMENT_*`, `HEAD_*`, `GRAPH_*`, `REPLICA_*`,
`HLC_*`, `ID_*`) and changes no note state.

## Tests

The suite is the DESIGN §3 minimum S1-01 … S1-07:

| Group | File | Focus |
| --- | --- | --- |
| S1-01 | `test/s1-01-codecs.test.mjs` | Canonical JSON, op/segment round trips, bodyHash, 1 MiB cap, `enc` refusal. |
| S1-02 | `test/s1-02-hlc.test.mjs` | HLC monotonicity, receive ahead/behind/equal, skew clamp, tie-break. |
| S1-03 | `test/s1-03-segment-head.test.mjs` | Segment contiguity/single device/duplicate opId, HEAD append, `verifySegment`, orphan. |
| S1-04 | `test/s1-04-graph.test.mjs` | Fast-forward, conflicts retaining both bodies, delete vs edit, pending parent, cycles, order independence. |
| S1-05 | `test/s1-05-resolve.test.mjs` | keep:A / keep:B / merge on every replica, byte-identical keep body, concurrent resolves. |
| S1-06 | `test/s1-06-convergence.test.mjs` | 3 replicas × 200 fixed seeds of shuffled, duplicated and delayed segment delivery; no op lost. |
| S1-07 | `test/s1-07-isolation.test.mjs` | Foreign-device segment refusal, tampered-bytes ingest leaves state unchanged, static no-network-import scan. |

S1-06 seeds are exactly `1 … 200` (`S1_06_SEEDS` in the test). Every schedule shuffles all
`(replica, segment)` deliveries, inserts seeded duplicates and moves one segment's deliveries to the
end. All three replicas must end with the same canonical `state()`, the same heads and head bodies per
note, and every op must be present.

```powershell
node --test test
node scripts/verify-candidate-scope.mjs   # prints CANDIDATE_SCOPE_OK
node scripts/mutation-check.mjs           # print and kill every MUTANT
```

`scripts/verify-candidate-scope.mjs` is read-only and verifies that the working tree still has
`HEAD = 142412f51c26dc6f62d837cca31291310c80737f` on `exec/WP-SYNC-1-oplog-core`, that every one of
the 320 Base paths is byte-identical (`git hash-object --no-filters`), and that the only new paths are
the 20 enumerated package files (plus, once authorized, `docs/handoffs/WP-SYNC-1/QA_HANDOFF.md`).

`scripts/mutation-check.mjs` copies this package to the OS temp directory, applies one exact text
replacement per mutant, runs the named test files and requires a failing test with a matching title.
It never writes to the repository.
