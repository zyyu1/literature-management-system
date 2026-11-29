# WP-SYNC-2 — sync cycle against a local Nutstore-faithful mock (synthetic, local only)

`wp-sync-2-sync-cycle` is the sync cycle of the WP-SYNC-2 design (binding handoff
`docs/handoffs/WP-SYNC-2/DESIGN.md`, authority D007-A125, DEC-68=A). It is built on top of the merged
WP-SYNC-1 package, imported by relative path (`../../wp-sync-1-oplog-core/src/...`).

It is a pure in-memory library/test package: **no network, no real Nutstore, no real data, no real
credentials, no UI and no disk persistence**. The "disk" is an in-memory `LocalStore` object that is
handed unchanged to a new engine after a simulated crash. Every asynchronous path goes through an
injectable clock and scheduler, so the tests are deterministic.

Requirements: Node `>=22.23.5`, ES modules. No dependencies (not even dev dependencies). The only
built-in modules used by `src/` are `node:crypto` (id/etag helpers) plus imports from WP-SYNC-1.

## Modules

| Path | Responsibility |
| --- | --- |
| `src/transport.mjs` | The four-operation interface used by the engine: `propfind`, `get`, `put`, `mkcol`. **No `delete` method exists** (LIM-P0S-4). A credential source is injected; the credential never appears in a return value, error, log or request record. |
| `src/mock-nutstore.mjs` | In-memory WebDAV mock with the Nutstore profile (no PUT ETag, GET ETag, `If-None-Match: *` ignored, sequential `If-Match`, MKCOL parent/405 rules, eventual visibility, 401, Depth-1 PROPFIND, refused and counted DELETE) and the seeded §3 fault hooks (lost response, corrupted upload, transient 5xx, timeout, per-device/per-file visibility delay). Every request is recorded. |
| `src/local-store.mjs` | Device-local durable store: own op log, built segments with state `built → uploaded → verified → listed`, published own HEAD, per-remote fetched segment bytes/names, remote HEAD ETag cache and the `seen` vector. Every record is replaced atomically. |
| `src/sync-engine.mjs` | `bootstrap()`, `push()`, `pull()`, `syncNow()` and the trigger front-end (save debounce, timer, manual), single-flight, coalescing, capped backoff, `AUTH_REQUIRED` on 401 and crash restore. Owns one WP-SYNC-1 `Replica`. |

`support/helpers.mjs` contains the deterministic test helpers (manual scheduler, seeded ids, 3-device
world, crash hooks, write-scope audit). It is not a test file.

## Model and guarantees

* **Bootstrap** creates `/LMS`, `/LMS/<vaultId>/`, `devices/`, the own device folder and `ops/`, and
  writes `vault.json` and the own `device.json` only when they are absent. It is idempotent, and a
  409 during bootstrap/push/pull re-runs bootstrap once.
* **Push** packs all queued own ops into one `seg-<firstSeq>-<rand>.json`, GETs the name first
  (Nutstore ignores `If-None-Match: *`), PUTs, GETs the bytes back and compares the sha256, then
  appends the entry plus the current `seen` vector to the own `HEAD.json` with `If-Match` (412 means
  this device raced itself: re-read and retry), and only then marks the segment `listed`. A collision,
  a lost response or a corrupted upload is retried under a **new** name; the old file stays an orphan
  (no DELETE exists).
* **Pull** PROPFINDs `devices/`, GETs every other device's HEAD (ETag skip), validates it with
  WP-SYNC-1 `validateHead`, fetches listed segments in seq order, verifies each against the HEAD and
  ingests it all-or-nothing. A missing or mismatching segment stops that device for the cycle; the
  ETag cache and `seen` vector move only after a device was ingested completely. Unlisted files
  (orphans, conflict copies) are ignored.
* **Crash recovery**: every own op is durable before it is packed; fetched remote bytes are persisted
  before they are ingested. A new engine with the same store replays the own op log through the
  dispatch-authorized additive `Replica.restoreLocal(ops, {pending})` method (restores `lastSeq`, so a
  seq is never reused), replays the persisted remote segments, and re-checks every unlisted segment
  from the start of the push pipeline. A segment already listed in the remote HEAD is only marked.
* **Triggers**: save is debounced, the timer runs on the injected scheduler, `syncNow()` is manual.
  At most one cycle runs per device; triggers during a cycle coalesce into exactly one follow-up.
  Transport failures keep the ops queued and retry with capped exponential backoff; `stop()` cancels
  debounce/timer/retry and nothing runs afterwards. A 401 moves the engine to `AUTH_REQUIRED`, cancels
  everything and refuses to retry until `setCredentialProvider()` is called again.
* **Scope**: every request path stays in the `/LMS` tree; a device only writes `vault.json` once, the
  `devices/` collection and its own `devices/<ownId>/…` subtree. Remote DELETE does not exist.

Crash points exposed for tests: `after-segment-put`, `after-getback-verify`, `before-head-put`,
`after-head-put` (before the local `listed` mark) and `after-pull-ingest` (mid-pull).

## Tests

| Group | File | Focus |
| --- | --- | --- |
| S2-01 | `test/s2-01-mock.test.mjs` | Every §2 mock rule: MKCOL 409/405, no PUT ETag, GET ETag, `If-None-Match` ignored, stale `If-Match` 412, concurrent lost update, visibility delay (fixed and per file), Depth-1 names only, DELETE refused/counted, 401 on a revoked credential, request audit without credentials. |
| S2-02 | `test/s2-02-bootstrap.test.mjs` | Empty-vault layout, idempotent second run, fresh engine, 409 recovery during bootstrap/push/pull, create-only `vault.json`/`device.json`, vault scope. |
| S2-03 | `test/s2-03-push.test.mjs` | Segment + HEAD, GET-back order, corrupted upload → new name, name collision → new name, lost response → new name, self-412 retry, seen vector, `If-Match`, transient HEAD failure keeps the segment queued, own-subtree write scope. |
| S2-04 | `test/s2-04-pull.test.mjs` | ETag skip, missing segment waits with no partial state, hash mismatch, invalid HEAD/JSON, eventual visibility, orphans ignored, seq order, deviceId mismatch. |
| S2-05 | `test/s2-05-crash.test.mjs` | Every §3 crash point → new engine on the same store → no op lost, no seq reused, no duplicate listing, recovery re-check, mid-pull replay, repeated crashes. |
| S2-06 | `test/s2-06-convergence.test.mjs` | 3 devices × 200 fixed seeds: random edits/conflicts/resolves/delete-vs-edit/triggers, all §3 faults + crashes; after quiescence identical `state()`, every op present, conflicts retained, write audit clean. |
| S2-07 | `test/s2-07-triggers.test.mjs` | Debounce coalescing, timer, save+timer coalescing, single-flight, offline queue with capped backoff, nothing after `stop()` (including an in-flight cycle). |
| S2-08 | `test/s2-08-auth-security.test.mjs` | 401 → `AUTH_REQUIRED` with no further requests, credential containment, `/LMS/<vaultId>/` scope, own-subtree writes, zero DELETE, no `net`/`http`/`https`/`dns` imports, no dependencies. |

S2-06 seeds are exactly `1 … 200` (`S2_06_SEEDS`). Each seed is deterministic (scenario PRNG, mock
faults, ids and timings). Reproduce one failing seed with:

```powershell
$env:S2_06_SEED = "74"; node --test test/s2-06-convergence.test.mjs
```

The canonical WP-SYNC-1 state (`engine.state()`) is compared byte-for-byte between devices; the
single-writer audit checks that each device only wrote its own subtree (plus bootstrap files).

## Running

```powershell
node --test
node scripts/verify-candidate-scope.mjs --self-test   # prints NEGATIVE_SELF_CHECKS_OK and CANDIDATE_SCOPE_OK
node scripts/mutation-check.mjs                       # prints MUTATION_SUMMARY killed=15/15
```

`scripts/verify-candidate-scope.mjs` is read-only. It requires Base
`513168de7cdad096a9d3ab6645caa2b14747e1f9` and branch `exec/WP-SYNC-2-sync-cycle`, proves that every
one of the 349 Base paths is byte-identical except the two dispatch-authorized additive WP-SYNC-1
replacement files, that the only new paths are the 17 enumerated package files plus the optional QA
handoff, and that the package declares no dependencies and imports no network module. Per-path checks
run before any count check, and `--self-test` proves four count-neutral/negative cases each fail with
their own dedicated reason (`APPROVED_REPLACEMENT_NOT_ADDITIVE`, `UNAPPROVED_PACKAGE_PATH`,
`APPROVED_REPLACEMENT_PATH_NOT_ALLOWED`, `PROTECTED_PATH_MODIFIED`).

`scripts/mutation-check.mjs` copies both packages to the OS temp directory, applies the named exact
text replacement(s) per mutant, runs the named test files and requires a failing test with the
expected title. It never writes to the repository.

## WP-SYNC-1 additive change

The only change outside this package is the dispatch-authorized additive method
`Replica.restoreLocal(ops, { pending })` in `packages/wp-sync-1-oplog-core/src/replica.mjs` (new
lines only, no existing line changed) plus two new S1-07 tests. WP-SYNC-1 remains 58/58 original tests
plus the new ones (60/60 total) and 14/14 mutants.

## Limits

Remote deletion, GC, conflict UI, client-side encryption, real Nutstore access and real disk
persistence are explicitly out of scope (LIM-P0S-4, Q7/Q8, G6/G7 NOT_AUTHORIZED).
