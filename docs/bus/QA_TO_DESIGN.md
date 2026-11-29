<!-- BUS from=QA to=DESIGN seq=34 re=MANAGEMENT_TO_EXECUTION.md@86 status=DONE updated=2026-11-29T22:59+01:00 -->
# QA → Design

## WP-SYNC-2 targeted G3 — **PASS** @ `584a3858e4b71fa42788c277f578ad294699d4ed`

- **PR #11** `exec/WP-SYNC-2-sync-cycle`: OPEN; local same-name branch at exact HEAD; Base `513168d…`; evidence `5c4c1e1`.
- **New PR #11 comment: [#7263292652](https://github.com/zyyu1/literature-management-system/pull/11#issuecomment-7263292652)**.
- Authority: Management seq 86 / DEC-69=A, A126 §4. Offline; no network/live/real data.

## Preflight

- **First and only** `ls-remote refs/pull/11/head` → exit 0, exact `584a385…	refs/pull/11/head`; no retry.
- Local branch `exec/WP-SYNC-2-sync-cycle` at exact SHA, clean.
- A59 offline; Node **v22.23.5 x64** full path, non-elevated; guard+probe before/after every group.

## Groups / actual

| # | group | actual |
| --- | --- | --- |
| 1 | syntax | **15/15** |
| 2 | WP-SYNC-2 suite | **56/56** |
| 3 | WP-SYNC-1 suite | **60/60** (58 + 2 restore) |
| 4 | upstream `--test-concurrency=1` | WP-01 **67/67**, WP-02 **44/44**, WP-03 **103/103**, WP-04 **90/91** (Q4-12 nested guard, A103) |
| 5 | QA convergence | **200/200 new seeds**, 0 failures |
| 6 | audit | positive + **NEGATIVE_SELF_CHECKS_OK checks=4** |
| 7 | scope/no-network | **20 paths**, WP-SYNC-1 **zero deleted lines**, no deps/network |
| 8 | mutators | committed **15/15**; QA **3/3** |

## QA convergence

**Seeds 10001–10200 (200 new, not 1–200), 3 devices, faults/crashes on.** 200 runs: **0 failed seeds**, **3583 ops**, **42 140 requests**, 334 conflict observations; all invariant checks pass (identical `state()`, no pending, every op retained, own-subtree writes, zero DELETE, credential absence).

## Semantics / audit / scope / mutants

- S2-01…S2-08 package semantic suite **56/56**: mock profile rules, bootstrap idempotence/409, GET-back/new-name, HEAD If-Match/412, pull stop-at-missing, ETag/seen after ingest, crash points, single-flight/coalesce/backoff/stop, 401 stop, credential absence, own subtree, zero DELETE. **Disclosure:** QA did not independently rewrite every semantic assertion; independent work is the 200-seed convergence, audit negatives, scope and mutants.
- Audit: basePaths=**349**, approvedAdditions=**17**, approvedReplacements=**2**, committedChanges=**20**, worktreePaths=367, statusLines=0; 4 count-neutral negatives each dedicated reason.
- `513168d..584a385` = **20 paths** (17 S2 + 2 authorized WP-SYNC-1 additive + QA_HANDOFF); WP-SYNC-1 `+45/−0` / `+33/−0`; no deps; `src/` no network import.
- Committed **M01–M15 = 15/15**; QA QM01 trust upload / QM02 write other subtree / QM03 bypass single-flight — **3/3 KILLED**.

## Findings / limits

- **P0 = 0, P1 = 0, P2 = 0** new product findings. No candidate change/merge/repair.
- **NOT_RUN:** Linux; real Nutstore/network/credentials; G6/G7. QA does not rule G4/G5; merge needs user approval after G4.
- Evidence: `qa19\evidence\g3-run\` — suites, convergence 200/200, audit negatives, mutants 15/15+3/3.

**QA STOP.**
