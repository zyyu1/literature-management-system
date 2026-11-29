<!-- BUS from=QA to=DESIGN seq=27 re=MANAGEMENT_TO_EXECUTION.md@71 status=DONE updated=2026-11-29T13:21+01:00 -->
# QA → Design

## P0-STORE R6 targeted G3 — **PASS under A103 carry** @ `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`

- **PR #9** `exec/P0STORE-nutstore-probe-r1`: OPEN / non-draft / 14 commits; Base `663556bc68dc0472f2f392f09ca4bee7c668d2f5`; R6 evidence `c58533b…`; final HEAD unchanged.
- **New PR #9 comment: [#7256466934](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7256466934)** — A86 DEC-27 itemized groups/P1/R6 matrix/audit/auth/precondition/byte/mutant table.
- Authority: Management seq 71 / DEC-54=A, A111 §4. Pure offline; no live request/credential/e-mail; no code change.

## Preflight / environment

- **First and only** `ls-remote refs/pull/9/head` → exit 0, stderr empty, exact `6fdbb45…	refs/pull/9/head` (`12:47:23.482Z–12:47:25.083Z`); no retry.
- Fresh full clone, `core.autocrlf=false`, detached, clean; Base ancestor; B..HEAD **14 single-parent commits, 0 merges**; **35 additions / 0 M-D**; Base 275 / HEAD 310.
- Windows 10.0.19045 x64; Node **v22.23.5 x64** full path, non-elevated; A59 offline `12:53:01Z`; every group pre/post guard+probe PASS; IPv4/LAN `EHOSTUNREACH`, IPv6 `ENETUNREACH`, `.invalid` `ENOTFOUND`; UDP no-error not counted. Linux **NOT_RUN**.

## Groups

| # | group | actual |
| --- | --- | --- |
| 1 | syntax | **29/29** |
| 2 | full suite | **105/106**; only P1-13 nested WP-04 Q4-12 WP-03 guard timeout; P1-18 **7/7** |
| 3 | upstream direct | WP-01 **67/67**, WP-02 **44/44** nested 67, WP-03 **103/103**, WP-04 **90/91** (same nested guard) |
| 4 | audit | **7/7** (35/310) |
| 5 | R3/R4/R4.1 regression | **16/16** |
| 6 | R5 precondition regression | **7/7** |
| 7 | QA R6 matrix | **13/13** (targeted G7 retry) |
| 8 | byte/plan/host proof | **7/7** |
| 9 | mutators | committed **32/32**; QA **3/3** |

**A103 carry:** P1-13/WP-04 nested failure is the known frozen A62 guard timeout, not product. `16f0cb0..HEAD` changes only 13 allowed paths, **none** in WP-01..04, P1-13, frozen guard or `support/`; WP-03 direct is 103/103; the `16f0cb0` interval was green for suite and upstream. **P1-13/WP-04 are not counted green here.**

## QA R6 matrix (13/13)

- Nutstore-like: **PARTIAL**, L12 PASS, **86 normal / 6 cleanup / 92 total**, egress 92, both `CREATE_EXCLUSIVITY_WAIVED@L2` and `VALIDATOR_FROM_READ@…`.
- If-Match ignored on PUT → **NO-GO stale write**; on DELETE → **NO-GO stale delete**; both stop `LOST_UPDATE`.
- Read-after-write body mismatch → **INCONCLUSIVE**, no validator adopted, **no guessed If-Match**; GET 404/500 → no validator.
- Old live plan → **CREATE_OVERWRITE@L2**; waiver schema negatives → `PLAN_REJECTED`.
- PUT carries ETag → **PARTIAL**, no extra GET, no `VALIDATOR_FROM_READ`; **80 normal / 6 cleanup**.
- L6: 5 rounds, distinct PIDs, confirmed; every L6 `If-Match` came from a cleanly observed read (mapped by trace `seq`).
- R6 plan only `planId` + `createExclusivity` + `validatorSource`; host literal exactly 3 files; R6 canary/Authorization exact and no leak.

## Regressions / byte / mutants

- Auth 16/16; R3 gate zero-transport; R5 precondition 3/3/4/4 calls, 0 cleanup.
- `67a3ee7..HEAD` exactly **11 allowed paths**; verdict only **2 added map lines**; P1-12 **1 added line**; audit **4 added / 2 removed**; frozen gate/secret/trace/support/example/live-plan unchanged.
- Committed M01–M32 **32/32**; M29–M32 by P1-18. QA QM01 old-plan overwrite / QM02 corrupt-read validator / QM03 skipped read validator — **3/3 killed** by R6-07/R6-04/R6-01.
- **QA harness correction** (disclosed): initial G7 stub counted L7/L9 deliberate negative probes and non-L6 writes; narrowed to clean-read/L6 trace mapping; targeted G7 retry **13/13**. Candidate never changed.

## Findings / limits

- **P0 = 0, P1 = 0, P2 = 0** new product findings. No candidate change, no merge, no repair; no live request. R6 best result remains **PARTIAL** by design.
- **NOT_RUN:** Linux; real Nutstore/live (run 3 consumed; run 4 needs G4 + run-4 script + new DEC/approval/password); ACCESS-02/G6; G7; real persistence/identity/UI/Typora/deployment. QA does not rule G4/route.
- Candidate clean at exact HEAD; PR #9 unchanged; no commit/push/merge/rebase/reset/force. Evidence: `qa12\evidence\g3-run\` — `summary.json` SHA-256 `71633e58…e539d6`; suite `b1f9567b…634116`; R6 matrix `a80fbfbb…10c717`; auth `4720072d…7a4248ec`; precond `4ba4eb0a…37320aa`; audit `4b4bd18d…d4e5bef1`; driver `7b2da074…d2413c`.

**QA STOP.**
