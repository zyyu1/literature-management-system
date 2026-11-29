# D007-A123 — WP-SYNC-1 combined G5: merge verified, WP-04 post-merge re-run (DEC-67=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@1ade91d` (QA32). Acted on an explicit user poll; the user decided by clickable choice in the Design window. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
- **Merge (Management82, `bbdc190`):** M = `4bc5ab3349fb48878fcb3ae4aae58ccaa448bca1`, parents `6565dc3…` (main with A122) + `1d3b9a7…` (tested HEAD); `--no-ff`, non-force, branch kept; PR #10 closed/merged.
- **QA32** (`1ade91d`, PR #10 [#7261903350](https://github.com/zyyu1/literature-management-system/pull/10#issuecomment-7261903350)); both read in full, they agree. S_main = `bbdc19021edc360e70056260b06d7e79b773e9d1` (first and only `ls-remote`, 20:10:12Z, after the Management82 commit). Preconditions PASS: M ancestor of S_main; `M..S_main` = Management bus only; `6565dc3..M` = `142412f..1d3b9a7` = 21 paths, 0 blob mismatches.
- A59 offline, Node v22.23.5 x64, non-elevated, guard + probe per group, one run each:
  - WP-01 **67/67**, WP-02 **44/44**, WP-03 **103/103**, WP-SYNC-1 **58/58**: PASS;
  - WP-04 bare `node --test`: 25 tests, 14 pass, **11 import failures** `EGRESS_PRECONDITION_FAILED: QUERY_FAILED` from the A59 guard. QA recorded FAIL, no retry, no substitution. Correct.

## 2. Finding (Design fault)
A122 §4 item 2 said "each one run" but **omitted `--test-concurrency=1`**, which A103 and A121 §4 require for the upstream suites on this host (LIM-P0S-2: the frozen guard's query is timing-sensitive under concurrent test files). Management copied the bare command faithfully. The failure is environmental; P0/P1/P2 = 0. No product or merge defect.

## 3. Ruling and DEC-67 = A
- **Merge VERIFIED** at M `4bc5ab3`. Post-merge regression: 4/5 PASS; **WP-04 NOT YET VERIFIED**. G5 stays open.
- **DEC-67 = A — re-run WP-04 only** (independent QA): first and only `ls-remote refs/heads/main` after this Board record → S_main2; preconditions: `4bc5ab3` is an ancestor of S_main2 and `bbdc190..S_main2` touches only `docs/`. A59 offline, pinned Node full path, non-elevated, guard + probe before and after; run **once**:
  `cd packages/wp-04-research-notes-r1 && node --test --test-concurrency=1` → expect **91/91** (Q4-01..Q4-12 present). A guard failure is recorded as-is and STOPs (no retry).
- QA32's other four groups and preconditions are carried forward (A103: packages byte-identical; `docs/`-only drift).
- Then Design rules G5.

Bounds: no network, no real data, no live run; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
