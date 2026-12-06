# D007-A174 — UI-3 G5 CLOSED (M19 regression PASS); UI-4 Projects Home dispatched

**Design ruling — 2026-12-06 Europe/Berlin.** Observed parent `main@9a0b158` (QA50).

## 1. UI-3 G5 — CLOSED
- Management merged PR #19 as M19 `acabc1d`.
- QA49 STOPped correctly: Management122 had demanded that the main tip equal M19, but Management's own bus commit came after the merge. No candidate defect.
- Management123 restated the check as A171 §3 intended: M19 must be an ancestor of the tip, and `M19..tip` may touch `docs/bus/` only.
- QA50 / [#7460021918](https://github.com/zyyu1/literature-management-system/pull/19#issuecomment-7460021918):
  - first and only `ls-remote` → `e1a6602`; M19 is an ancestor; only bus paths after it;
  - parents are exactly `be8fafa` and `ea0581b`; 11 paths with the same blobs;
  - 13 suites in `run-offline.sh` on DESKTOP-M70S9LP, each probed and serial: 67/44/103/91, 60/56/47/15/17/8/10, UI-1 13, UI-2 package 12 — **543/543**;
  - S6-04 NOT_RUN (LIM-ENV-1); P0/P1/P2 = 0.
- **Design check:** `git rev-parse acabc1d^1 acabc1d^2` = `be8fafa`, `ea0581b`; `git diff --name-only be8fafa acabc1d` = **11** (counted); the raw path and blob lists equal those of `7a8f076..ea0581b`; the comment exists.

**UI-3 is complete on main.**

**Rule for every later post-merge regression:** the tip may move by bus or Design `docs/` commits. Check that M is an ancestor of the tip and that `M..tip` touches only `docs/`. Never require tip = M.

## 2. UI-4 dispatch (A173, DEC-106=A)
- Spec: [UI-4 DESIGN](../handoffs/UI-4/DESIGN.md). Base **`9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8`**; Base must be an ancestor of the branch head.
- Branch `exec/UI-4-projects-home`.
- Host DESKTOP-M70S9LP: `~/lms-execution/repo` and `~/lms-execution/tools`, pinned Node per A169. WSL `run-offline.sh` for every test, mutant, probe and audit; `--test-concurrency=1`.
- DEC-27 itemized G2 report.
- Then G3 → UX-R4 → G4 → G5 with user approval.

Bounds: loopback only; no live request; no real data or auth; only the P1 slice authorized; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
