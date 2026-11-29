# D007-A124 — WP-SYNC-1 combined G5 VERIFIED (merge `4bc5ab3`), Q4-12 carried forward under A103

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@734a255` (QA33). Acted on an explicit user poll. Receipt and ruling in one commit (A47 R1). Completes DEC-66 (A122 §4) and DEC-67 (A123 §3).

## 1. Evidence
- **QA33** (`734a255`, PR #10 [#7262051777](https://github.com/zyyu1/literature-management-system/pull/10#issuecomment-7262051777)); both read in full, they agree. S_main2 = `1e0d207a5980574018a5c7f50a4cf084280654ab` (first and only `ls-remote`, 20:20:51Z, after Management83). Preconditions PASS: `4bc5ab3` ancestor; `bbdc190..S_main2` = 6 docs files only.
- `node --test --test-concurrency=1` in WP-04, once, A59 offline, pinned Node, non-elevated: **91 tests, 90 pass, 1 fail**; Q4-01…Q4-12 present. The only failure is **Q4-12** (nested WP-03 child run) with child exit 1 — the frozen A59 guard class (LIM-P0S-2); the child's stderr is not captured by the test. No retry, no substitution. Correct.

## 2. Carry-forward basis (A103, DEC-46; applied before in A108/A112/A117)
Q4-12 asserts that the untouched WP-03 suite passes 103/103. Design verified:
- package trees on S_main2 equal those on `61df6b1` (A89: post-merge 91/91 PASS) and on QA32's S_main `bbdc190`: WP-01 `e52af45`, WP-02 `fadc6a7`, **WP-03 `5db097a`**, **WP-04 `74ef86b`** — byte-identical;
- the same WP-03 tree ran directly **103/103** in QA32 on `bbdc190` (A123 §1).
So Q4-12's content is proven directly on the same bytes in the same G5; the nested-child failure is the host guard, not the code. P0/P1/P2 = 0.

## 3. Ruling
**WP-SYNC-1 combined G5 VERIFIED** at merge `4bc5ab3349fb48878fcb3ae4aae58ccaa448bca1` (tested HEAD `1d3b9a7`, A122 G4 PASS_LOCAL). Post-merge regression **PASS_LOCAL** on `bbdc190`/`1e0d207`: WP-01 67, WP-02 44, WP-03 103, WP-SYNC-1 58, WP-04 90/91 + Q4-12 carried forward (A103). WP-SYNC-1 is complete at the local-synthetic level.

Limitations: LIM-SYNC1-1 (keep-delete resolve), LIM-P0S-2 (host guard under concurrency, now also for nested Q4-12 children), Linux NOT_RUN; A122 §4 command omission recorded in A123 §2.

## 4. Next
No Execution/QA task is open. Next work per the [sync-layer design](P0STORE2_SYNC_LAYER_DESIGN.md) §9 needs a user decision (WP-SYNC-2 sync cycle against a local mock; conflict-UI slice incl. keep-delete; R8 GC probe). G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
