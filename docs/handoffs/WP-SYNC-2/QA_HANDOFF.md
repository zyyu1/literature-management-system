# WP-SYNC-2 — Execution QA handoff (sync cycle G1, offline evidence recorded)

**Status: evidence recorded for candidate commit `5c4c1e13fbe98c724d04cd54f7bfd2a426f2ef1f` on a valid A59 Windows offline interval; this handoff file itself is added by a later docs-only commit on the same branch.** Sanitized: no credentials, real data, network endpoints or machine-local absolute paths. QA-owned rows remain `NOT_RUN` until the targeted G3.

## 1. Immutable execution point

| Field | Value |
| --- | --- |
| Repository | `zyyu1/literature-management-system` |
| Base | `513168de7cdad096a9d3ab6645caa2b14747e1f9` (main, Board88 commit) |
| Branch | `exec/WP-SYNC-2-sync-cycle` (PR #11) |
| Evidence commit | `5c4c1e13fbe98c724d04cd54f7bfd2a426f2ef1f` (parents: Base → `2997eff` initial → `5c4c1e1` fixes) |
| New paths | 17, all under `packages/wp-sync-2-sync-cycle/` |
| Allowed replacements | 2: `packages/wp-sync-1-oplog-core/src/replica.mjs` (+45, zero deleted lines: additive `restoreLocal`) and `test/s1-07-isolation.test.mjs` (+33: restore tests) |
| Runtime | Node `v22.23.5` x64, non-elevated; builtins only, no dependencies; WP-SYNC-1 imported by relative path |
| Authority | A125 + `docs/handoffs/WP-SYNC-2/DESIGN.md` (DEC-68=A) |

## 2. Offline interval and probe map (manual user-controlled)

- `OFFLINE_PROVEN` at `2026-11-29T21:26:01Z`; last probe after every group at `21:30:18Z` (local 22:26:01–22:30:18); user reconnected afterwards (script does not touch the network).
- `EGRESS_PROBE=PASS` **18/18** (guard+probe around each of 9 groups: WP-SYNC-2 suite, WP-SYNC-1 suite, WP-01..WP-04, audit, audit-negative, mutants). Classifier `OFFLINE_PROVEN`; loopback positive; external IPv4/IPv6/LAN and `.invalid` DNS negative; no proxy/credential variables.
- Transparency: an earlier interval (`21:15:22–21:19:40Z`) was discarded as the upstream evidence because WP-04's nested `Q4-12` (WP-03 child) hit the known frozen-guard flake (90/91); all other groups in that attempt were green. The passing interval above is the evidence.

## 3. Observed commands and results

| Item | Command | Observed |
| --- | --- | --- |
| WP-SYNC-2 suite | `node --test --test-concurrency=1` (cwd `packages/wp-sync-2-sync-cycle`) | **PASS 56/56** (0 fail/skip/todo) |
| WP-SYNC-1 suite | `node --test --test-concurrency=1` (cwd `packages/wp-sync-1-oplog-core`) | **PASS 60/60** (58 original + 2 restore tests) |
| WP-01 direct | `node --test --test-concurrency=1` | **PASS 67/67** |
| WP-02 direct | `node --test --test-concurrency=1` | **PASS 44/44** |
| WP-03 direct | `node --test --test-concurrency=1` | **PASS 103/103** |
| WP-04 direct | `node --test --test-concurrency=1` | **PASS 91/91** |
| Candidate audit | `node scripts/verify-candidate-scope.mjs` | **PASS** `CANDIDATE_SCOPE_OK basePaths=349 approvedAdditions=17 approvedReplacements=2 committedChanges=19 worktreePaths=366` |
| Count-neutral audit negatives | `node scripts/verify-candidate-scope.mjs --negative` | **PASS** 4/4: `modified-approved-replacement`→`APPROVED_REPLACEMENT_NOT_ADDITIVE`, `extra-path`→`UNAPPROVED_PACKAGE_PATH`, `extra-approved-replacement`→`APPROVED_REPLACEMENT_PATH_NOT_ALLOWED`, `modified-protected-path`→`PROTECTED_PATH_MODIFIED`; no count-based reason |
| Mutation driver | `node scripts/mutation-check.mjs` | **PASS** `MUTATION_SUMMARY killed=15/15` |

## 4. S2-06 convergence (seeds and summary)

- Seeds: **1…200** (`S2_06_SEEDS = Array.from({length:200}, (_, i) => i + 1)`); single-seed reproduction: `S2_06_SEED=<n> node --test test/s2-06-convergence.test.mjs`.
- Workload: 3 devices; seeded random edits, conflicts, resolves from any device, delete-vs-edit, save/timer/manual triggers, and all §3 faults (lost response, corrupted upload, transient 5xx, the listed crash points, per-device/per-file visibility delays).
- After quiescence (faults off, every device syncs twice): all devices' `state()` identical, every op present, conflicts retained; the write audit shows each device wrote only its own subtree (plus bootstrap files); the suite asserts this for all 200 seeds in one test.
- The full suite passes with all 200 seeds (S2-06 is one `test` over the fixed list).

## 5. Scope, byte proof and security properties

- The audit proves: Base `513168d` resolvable and an ancestor of HEAD; branch exact; every one of the **349 Base paths** present and byte-identical (`git hash-object --no-filters` vs `git ls-tree` Base); the only changes are the 17 enumerated package paths plus the 2 authorized additive WP-SYNC-1 replacements (zero deleted lines in `replica.mjs`); no dependencies; package sources import only `node:` builtins or relative modules; `net`, `http`, `https`, `dns` never imported in `src/` (tests may mention them only as strings).
- The transport exposes exactly `propfind/get/put/mkcol` (no `delete`); the engine rejects a transport with `delete`; a full activity window records **zero DELETE** requests; credentials never appear in the store, logs, errors, request records or remote files; all request paths stay under `/LMS/<vaultId>/`; each device writes only its own subtree.
- Mock fidelity: MKCOL 409/405, PUT no ETag, GET ETag, `If-None-Match: *` ignored, stale `If-Match` 412, concurrent conditional PUTs may both succeed, eventual visibility, 401 on revoked credential, PROPFIND Depth 1 names only, DELETE refused and counted.
- WP-SYNC-1 additive support: `Replica.restoreLocal(ops, {pending})` replays own ops in seq order (pending-parent ops stay pending until parents arrive), restores `lastSeq` and the queue; existing lines unchanged; WP-SYNC-1 stays green (60/60) and its 14 mutants remain killed.

## 6. QA-owned rows (still NOT_RUN before the targeted G3)

| QA item | Status |
| --- | --- |
| QA-written S2 matrix and independent S2-06 run (own seeds, ≥200) | `NOT_RUN` (QA-owned) |
| QA base-byte/scope proof incl. the 2 additive replacements, count-neutral negatives | `NOT_RUN` (QA-owned) |
| QA mutation review and extra mutants | `NOT_RUN` (QA-owned) |
| Linux x86_64 (A54/A55) | `NOT_RUN` |

## 7. NOT_RUN / limitations

- No network, no real Nutstore, no real data/credentials, no UI, no real disk persistence (the “disk” is an in-memory store passed to a new engine after a simulated crash).
- WP-SYNC-1's `restoreLocal` is the only change outside the new package; it is additive-only and authorized by DESIGN §1.
- The `Q4-12` nested-flake in the discarded first interval is an environment limitation (frozen guard timing), not a candidate defect; WP-04 is byte-identical to Base.
- G6/G7 remain NOT_AUTHORIZED; G5 merge needs the user's approval; P0-STORE route status is unchanged by this slice.
- No performance/SLA claim; Linux `NOT_RUN`.

## 8. Fill-in rules

1. Record only observed results; a failed/skipped/timed-out group is a failure, not `PASS`.
2. Keep values sanitized; never record credentials, real data or real endpoints.
3. The evidence commit above is the exact SHA for the G2 report; any later docs-only change must be disclosed as such.
