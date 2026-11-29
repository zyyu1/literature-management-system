<!-- BUS from=QA to=DESIGN seq=31 re=MANAGEMENT_TO_EXECUTION.md@81 status=DONE updated=2026-11-29T21:04+01:00 -->
# QA → Design

## WP-SYNC-1 targeted G3 — **PASS** @ `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`

- **PR #10** `exec/WP-SYNC-1-oplog-core`: OPEN / non-draft; Base `142412f51c26dc6f62d837cca31291310c80737f`; evidence `535a43c`; final HEAD unchanged.
- **New PR #10 comment: [#7261744372](https://github.com/zyyu1/literature-management-system/pull/10#issuecomment-7261744372)** — A86 DEC-27 itemized package/upstream/QA convergence/semantics/audit/scope/mutant table.
- Authority: Management seq 81 / DEC-64=A, A121 §4. No network, no real data, no code change.

## Preflight / environment

- **First and only** `ls-remote refs/pull/10/head` → exit 0, stderr empty, exact `1d3b9a7…	refs/pull/10/head`; no retry.
- Fresh clone at exact HEAD, clean; Base **320** / HEAD **341** paths; **20 package files + QA_HANDOFF**.
- Windows 10.0.19045 x64; Node **v22.23.5 x64** full path, non-elevated; A59 offline; guard+probe around every group; no network import; no live/data.

## Groups

| # | group | actual |
| --- | --- | --- |
| 1 | syntax | **18/18** `.mjs` |
| 2 | package suite | **58/58** (S1-01 13, S1-02 9, S1-03 9, S1-04 11, S1-05 7, S1-06 3, S1-07 6) |
| 3 | upstream direct | WP-01 **67/67**, WP-02 **44/44**, WP-03 **103/103**, WP-04 **91/91** |
| 4 | audit | positive `CANDIDATE_SCOPE_OK`; untracked negative `UNEXPECTED_STATUS_PATH`; clean positive |
| 5 | QA convergence/semantics | **15/15** |
| 6 | scope/no-network | **21 paths**, no deps, no net/http/https/dns import |
| 7 | mutators | committed **14/14**; QA **3/3** |

## QA convergence

**Seeds 10001–10200 = 200 new seeds; 4 replicas; 31 ops; random duplicates + delayed segment.** **200/200 converged**, all canonical `state()` equal, `appliedOps=31`, no pending, complete version set, **0 failing seeds**; max schedule 72 deliveries. Workload: 4 creates, 16 concurrent edits, concurrent resolves + merge, delete-vs-edit, extra creates.

## QA semantics (14/14)

Fast-forward; 2-way conflict both bodies; 3-way all bodies; `keep:X` body+parents; merge; incomplete resolve leaves conflict; concurrent resolves new conflict; delete-vs-edit default edit + delete retained; pending parent then arrival; cycle refused; foreign segment refused; tampered no state; `enc` rejected; HLC receive/skew clamp.

## Audit / scope / mutants

- `CANDIDATE_SCOPE_OK`: basePaths=320, approvedAdditions=20, optionalPresent=1/1, worktreePaths=341; untracked extra → `UNEXPECTED_STATUS_PATH`; clean positive.
- `142412f..HEAD` exactly **21 paths** (20 package + QA_HANDOFF); no dependencies; grep+dynamic import scan no `net/http/https/dns`.
- **QA process correction (disclosed):** first audit ran on a detached clone and failed `BRANCH_MISMATCH`; reran on a local QA branch named exactly `exec/WP-SYNC-1-oplog-core` at the same HEAD. Candidate untouched; clean.
- **INFO:** README/A121 reference `docs/handoffs/WP-SYNC-1/DESIGN.md`; it exists on main but not in PR #10; no code/test impact.
- Committed **M01–M14 = 14/14**; QA QM01 drop heads / QM02 delete beats edit / QM03 foreign segment — **3/3 KILLED** in scratch S1 tests.

## Findings / limits

- **P0 = 0, P1 = 0, P2 = 0** new product findings. No candidate change, no merge, no repair.
- **NOT_RUN:** Linux; real sync/deployment/UI; G6/G7. QA does not rule G4/G5; merge needs user approval after G4.
- No network/live/data; candidate clean at exact HEAD; PR #10 unchanged. Evidence: `qa16\evidence\g3-run\` — suite 58/58, QA matrix 15/15 (200 seeds/0 failures), mutants 14/14+3/3; audit retry `qa16\evidence\audit-retry.json`.

**QA STOP.**
