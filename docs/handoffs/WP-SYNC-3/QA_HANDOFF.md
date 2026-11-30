# WP-SYNC-3 — Execution QA handoff (notes bridge G1, offline evidence recorded)

**Status: evidence recorded for candidate commit `f06601e10faa53000c411098a2bccd6813c08466` on a valid A59 Windows offline interval; this handoff file itself is added by a later docs-only commit on the same branch.** Sanitized: no credentials, real data, network endpoints or machine-local absolute paths. QA-owned rows remain `NOT_RUN` until the targeted G3.

## 1. Immutable execution point

| Field | Value |
| --- | --- |
| Repository | `zyyu1/literature-management-system` |
| Base | `6fc4a71a3a1b26d6bbae6af30f38fbc67cff867f` (main, Board93 commit) |
| Branch | `exec/WP-SYNC-3-notes-bridge` (PR #12) |
| Evidence commit | `f06601e10faa53000c411098a2bccd6813c08466` (single parent = Base) |
| New paths | 19, all under `packages/wp-sync-3-notes-bridge/` |
| Existing packages | **zero changes** (WP-01..04, WP-SYNC-1, WP-SYNC-2 read-only relative imports) |
| Runtime | Node `v22.23.5` x64, non-elevated; builtins only, no dependencies |
| Authority | A130 + `docs/handoffs/WP-SYNC-3/DESIGN.md` (DEC-73=A) |

## 2. Offline interval and probe map (manual user-controlled)

- `OFFLINE_PROVEN` at `2026-11-30T14:12:40Z` (first pre-probe); last probe after every group at `14:17:09Z` (local 15:12:40–15:17:09); user reconnected afterwards (script does not touch the network).
- `EGRESS_PROBE=PASS` **20/20** (guard+probe around each of 10 groups: WP-SYNC-3 suite, WP-SYNC-1, WP-SYNC-2, WP-01..WP-04, audit, audit-negative, mutants). Classifier `OFFLINE_PROVEN`; loopback positive; external IPv4/IPv6/LAN and `.invalid` DNS negative; no proxy/credential variables.
- No network, no real Nutstore, no real data/credentials, no HTTP server, no UI.

## 3. Observed commands and results

| Item | Command | Observed |
| --- | --- | --- |
| WP-SYNC-3 suite | `node --test --test-concurrency=1` (cwd `packages/wp-sync-3-notes-bridge`) | **PASS 47/47** (S3-01 6, S3-02 6, S3-03 8, S3-04 3, S3-05 5, S3-06 5, S3-07 6, S3-08 3, S3-09 4, S3-10 1; 0 fail/skip/todo) |
| WP-SYNC-1 suite | `node --test --test-concurrency=1` | **PASS 60/60** |
| WP-SYNC-2 suite | `node --test --test-concurrency=1` | **PASS 56/56** |
| WP-01 direct | `node --test --test-concurrency=1` | **PASS 67/67** |
| WP-02 direct | `node --test --test-concurrency=1` | **PASS 44/44** |
| WP-03 direct | `node --test --test-concurrency=1` | **PASS 103/103** |
| WP-04 direct | `node --test --test-concurrency=1` | **PASS 91/91** |
| Candidate audit | `node scripts/verify-candidate-scope.mjs` | **PASS** `CANDIDATE_SCOPE_OK basePaths=373 approvedAdditions=19 approvedReplacements=0 committedChanges=19 worktreePaths=392 checkoutCrlfPaths=0` |
| Count-neutral audit negatives | `node scripts/verify-candidate-scope.mjs --negative` | **PASS 6/6**: modified-path, extra-path, protected-path, non-additive-replacement, missing-path, over-broad-replacement — each with its own dedicated reason, per-path checks before any count |
| Mutation driver | `node scripts/mutation-check.mjs` | **PASS** `MUTATION_SUMMARY killed=18/18` |

## 4. S3-10 convergence (seeds and summary)

- Seeds: **1…200** (`S3_10_SEEDS`); single-seed reproduction: `$env:S3_10_SEED=<n>; node --test test/s3-10-convergence.test.mjs` (`runSeed` exported).
- Final line: `S3-10 seeds=1..200 count=200 ops=3391 accepted=3391 requests=28180 conflictSeeds=200`.
- Each seed: 3 devices × 3 rounds of random creates/updates/deletes/resolves (keep + merge) with WP-SYNC-2 lost-response/corrupt/transient/timeout faults, per-file visibility delays and mid-sync crashes; after quiescence every device has identical `list()`/`conflicts()`/`read()` per tuple and identical canonical `engine.state()`; every accepted revision is present in every version graph; contiguous seq; no pending ops; zero DELETE attempts.

## 5. Scope, byte proof and behaviour

- The audit proves: Base `6fc4a71` resolvable and an ancestor of HEAD; branch exact; every one of the **373 Base paths** present and byte-identical (`git hash-object --no-filters` vs `git ls-tree` Base); the only additions are the 19 enumerated package paths; **zero replacements**; no dependencies; sources import only `node:` builtins or relative modules; `net`, `http`, `https`, `dns` never imported in `src/`.
- Checkout note: this Windows checkout initially had 307 Base paths as the exact CRLF expansion of their Base blobs (git-clean). Before committing, every Base path was restored to its exact Base blob bytes; the audit then reports `checkoutCrlfPaths=0`, and the frozen WP-01/WP-02 fixtures are byte-identical (WP-04 `q4-01` passes offline).
- Body codec: closed schema, five WP-04 fields, no lone surrogate, no U+0000, ≤16 KiB per field / ≤48 KiB total UTF-8, byte fidelity (TAB/CR/LF/Markdown/U+0001), each rule with its own reason code.
- Note service: create/update/delete/resolve mapped to exactly one WP-SYNC-1 op per successful write with `notifySave()`; `NOTE_EXISTS`, `STALE_REVISION` (with `currentRevision`), `NOTE_IN_CONFLICT` (no op), codec refusals (no op); read returns absent/single/conflict with deterministic versions and edit-beats-delete default; resolve from any device by keep or fields; keep-delete and unreadable keep refused (LIM-SYNC1-1); delete is a tombstone with no remote DELETE; export byte-identical to the WP-04 renderer and never writes state; restart over the WP-SYNC-2 local store shows the same state.
- Documented decisions (README §“Documented decisions beyond the literal §3 text”): single unreadable head returns `{exists:true, fields:null, revision}` and export refuses with `NOTE_UNREADABLE`; export of a paper absent from the frozen WP-02 catalog → `UNKNOWN_PAPER`; `resolve` requires a real conflict; updating a deleted note → `STALE_REVISION` with `currentRevision:null`, resurrection via `{create:true}` as one edit op parented on the tombstone; `list()` entries exactly `{tuple, revision}`; owner scope uses the WP-01 principal shape (WP-02 has no owner regex).

## 6. QA-owned rows (still NOT_RUN before the targeted G3)

| QA item | Status |
| --- | --- |
| QA-written S3 matrix and independent S3-10 run (own seeds, ≥200) | `NOT_RUN` (QA-owned) |
| QA byte/scope proof and count-neutral negatives | `NOT_RUN` (QA-owned) |
| QA mutation review and extra mutants | `NOT_RUN` (QA-owned) |
| QA semantic file must not import the package's test-support helpers (A127/A128) | `NOT_RUN` (QA-owned) |
| Linux x86_64 (A54/A55) | `NOT_RUN` |

## 7. NOT_RUN / limitations

- No network, no real Nutstore, no real data/credentials, no HTTP server, no UI; no WP-04 ledger/quarantine/fault controls (those belong to the later HTTP layer).
- Keep-delete remains **LIM-SYNC1-1**; a remote delete is a tombstone only (LIM-P0S-4).
- G6/G7 remain NOT_AUTHORIZED; G5 merge needs the user's approval; P0-STORE route status is unchanged by this slice.
- No performance/SLA claim; Linux `NOT_RUN`.

## 8. Fill-in rules

1. Record only observed results; a failed/skipped/timed-out group is a failure, not `PASS`.
2. Keep values sanitized; never record credentials, real data or real endpoints.
3. The evidence commit above is the exact SHA for the G2 report; any later docs-only change must be disclosed as such.
