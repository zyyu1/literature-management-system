# D007-A129 — WP-SYNC-2 combined G5 VERIFIED (merge `e52a60c`)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@ac22931` (QA36). Acted on an explicit user poll. Receipt and ruling in one commit (A47 R1). Completes DEC-71 (A128 §4).

## 1. Evidence
- **Merge (Management88, `f4683b2`):** M = `e52a60ce9d4cb44196cd30f1fe31663982732f22`, parents `ce7a0d6…` + `584a385…` (tested HEAD); non-force; PR #11 merged.
- **QA36** (`ac22931`, PR #11 [#7263715348](https://github.com/zyyu1/literature-management-system/pull/11#issuecomment-7263715348)); both read in full, they agree. S_main = `f4683b2963c413394d9c39ea35174e79c8246325` (first and only `ls-remote`, after the merge record). Preconditions PASS: `M..S_main` = Management bus only; `ce7a0d6..M` = `513168d..584a385`, 20 paths, 20/20 blobs identical.
- A59 offline, pinned Node, non-elevated, every suite `--test-concurrency=1`, once each: WP-01 **67**, WP-02 **44**, WP-03 **103**, WP-SYNC-1 **60**, WP-SYNC-2 **56**; WP-04 **90/91**, only Q4-12 (nested WP-03 child, host guard).
- **Design check:** `git diff 584a385 e52a60c -- packages` empty; `ce7a0d6..e52a60c` = 20 files, +5256/−0. WP-01..04 trees unchanged since `61df6b1` (A124 §2), and WP-03 ran directly 103/103 in this run → **A103 carry** for Q4-12.

## 2. Ruling
**WP-SYNC-2 combined G5 VERIFIED** at merge `e52a60ce9d4cb44196cd30f1fe31663982732f22` (tested HEAD `584a385`, A128 G4). Post-merge regression **PASS_LOCAL**. The sync engine (bootstrap, push, pull, crash recovery, triggers, 401 stop) is complete on main at the local-synthetic level. P0/P1/P2 = 0.

Limitations: LIM-SYNC2-1, LIM-SYNC1-1, LIM-P0S-2/4/5; synthetic mock only.

## 3. Next
No Execution/QA task is open. Remaining items of the [sync-layer design](P0STORE2_SYNC_LAYER_DESIGN.md) §9 need user decisions: conflict UI (requires the user to unfreeze the relevant UI), R8 GC probe (live, needs a separate approval DEC), then G6/G7. G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
