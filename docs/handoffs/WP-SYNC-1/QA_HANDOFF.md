# WP-SYNC-1 — Execution QA handoff (op-log core G1, offline evidence recorded)

**Status: evidence recorded for candidate commit `535a43cf749239d27bca5268b4718fa887ac0758` on a valid A59 Windows offline interval; this handoff file itself is added by a later docs-only commit on the same branch.** Sanitized: no credentials, real data, network endpoints or machine-local absolute paths. QA-owned rows remain `NOT_RUN` until the targeted G3.

## 1. Immutable execution point

| Field | Value |
| --- | --- |
| Repository | `zyyu1/literature-management-system` |
| Base | `142412f51c26dc6f62d837cca31291310c80737f` |
| Branch | `exec/WP-SYNC-1-oplog-core` (PR #10) |
| Evidence commit | `535a43cf749239d27bca5268b4718fa887ac0758` (single parent = Base) |
| New paths | 20, all under `packages/wp-sync-1-oplog-core/` (BASE tree 320 paths unchanged) |
| Runtime | Node `v22.23.5` x64, non-elevated; builtins only, no dependencies |
| Authority | A120 + `docs/handoffs/WP-SYNC-1/DESIGN.md` (DEC-63=A) |

## 2. Offline interval and probe map (manual user-controlled)

- `OFFLINE_PROVEN` at `2026-11-29T17:36:56Z`; last probe after every group at `17:40:26Z` (local 18:36:56–18:40:26); user reconnected afterwards (script does not touch the network).
- `EGRESS_PROBE=PASS` **14/14** (guard+probe around each of 7 groups: package suite, WP-01..WP-04, audit, mutants). Classifier `OFFLINE_PROVEN`; loopback positive; external IPv4/IPv6/LAN and `.invalid` DNS negative; no proxy/credential variables in child envs.
- The package never opens a socket; its suite includes an assertion that `net`, `http`, `https` and `dns` are never imported; the audit re-checks the same import rule.

## 3. Observed commands and results

| Item | Command | Observed |
| --- | --- | --- |
| Package suite | `node --test --test-concurrency=1` (cwd `packages/wp-sync-1-oplog-core`) | **PASS 58/58**, `# pass 58 / # fail 0 / cancelled 0 / skipped 0 / todo 0`; S1-01 13, S1-02 9, S1-03 9, S1-04 11, S1-05 7, S1-06 3, S1-07 6 |
| WP-01 direct | `node --test --test-concurrency=1` | **PASS 67/67** |
| WP-02 direct | `node --test --test-concurrency=1` | **PASS 44/44** |
| WP-03 direct | `node --test --test-concurrency=1` | **PASS 103/103** |
| WP-04 direct | `node --test --test-concurrency=1` | **PASS 91/91** |
| Candidate audit | `node scripts/verify-candidate-scope.mjs` | **PASS** `CANDIDATE_SCOPE_OK base=142412f… head=535a43c… branch=exec/WP-SYNC-1-oplog-core basePaths=320 approvedAdditions=20 optionalPresent=0/1 worktreePaths=340` |
| Mutation driver | `node scripts/mutation-check.mjs` | **PASS** `MUTATION_SUMMARY killed=14/14` |

## 4. S1-06 convergence (seeds and summary)

- Seeds: **1…200** (`S1_06_SEEDS = Array.from({length: 200}, (_, i) => i + 1)`), fixed and reproducible; seed 42 re-run reproduces byte-identical state.
- Workload: 3 replicas / 3 notes (`n-alpha`, `n-beta`, `n-gamma`) / 12 one-op segments; phases create, concurrent edits, delete-vs-edit, concurrent resolves, merge, fast-forward edit.
- Each schedule shuffles all 36 (replica, segment) deliveries, inserts 3–7 seeded duplicates and delays one segment's deliveries (≥3) to the end.
- Result: **200/200 schedules converged**; all 3 replicas' canonical `state()` identical, heads and head bodies identical per note, `appliedOps=12` on every replica, no pending, no refused, union of versionIds = all 12 expected opIds (no op lost).
- Final semantics asserted: alpha single merged+fast-forwarded head body `{title:'Alpha final',text:'f'}`; beta delete-vs-edit conflict true, display = edit, delete retained; gamma deleted with null body.

## 5. Scope, byte proof and no-network proof

- The audit proves: Base `142412f` resolvable and an ancestor of HEAD; branch exact; every one of the **320 Base paths** present and byte-identical (`git hash-object --no-filters` vs `git ls-tree` Base); the only worktree paths outside Base are the **20 enumerated package files** (+ this optional docs handoff); package sources import only `node:` builtins or relative modules; `net`, `http`, `https`, `dns` never imported; `package.json` dependencies/devDependencies empty and `type: module`.
- Mutation driver: 14 named mutants (losing head dropped, hidden conflict, partial resolve, altered keep body, ignored hash, accepted `enc`, delete-beats-edit, arrival-order heads, dropped pending op, duplicate opId at both levels, foreign-device segment, non-parent keep target, non-contiguous seqs) — **14/14 killed** by the named test assertions.

## 6. QA-owned rows (still NOT_RUN before the targeted G3)

| QA item | Status |
| --- | --- |
| QA-written S1 matrix and independent convergence run (own seeds, ≥200) | `NOT_RUN` (QA-owned) |
| QA base-byte and scope re-proof, no-network import proof | `NOT_RUN` (QA-owned) |
| QA mutation review and extra mutants | `NOT_RUN` (QA-owned) |
| Linux x86_64 (A54/A55) | `NOT_RUN` |

## 7. NOT_RUN / limitations

- No network, no transport, no persistence beyond memory, no UI, no real data, no live request.
- A v1 resolve body is a whole-note object, so "keep the delete" of a delete-vs-edit conflict is not representable; the edit/merge resolutions are implemented and tested and the delete is retained as a head.
- `pendingOps()` is the local push queue; unknown-parent ops are exposed by `pendingParentOps()` / `state().pending` (documented in the package README).
- P0-STORE route status is unchanged by this slice; G6/G7 remain NOT_AUTHORIZED; WP-SYNC-1 merge (G5) needs the user's approval.
- No performance/SLA claim; Linux `NOT_RUN`.

## 8. Fill-in rules

1. Record only observed results; a failed/skipped/timed-out group is a failure, not `PASS`.
2. Keep values sanitized; never record credentials, real data or real endpoints.
3. The evidence commit above is the exact SHA for the G2 report; any later docs-only change must be disclosed as such.
