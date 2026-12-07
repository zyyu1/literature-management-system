# D007-A196 — UI-6 G5 CLOSED (M22 regression PASS); P3a complete

**Design ruling — 2026-12-07 Europe/Berlin.** Observed parent `main@9329d83` (QA58).

Management merged PR #22 as M22 `71d5be6`. Its parents are `55445d3` and `8fe1a11`.

QA58 / [#7486210866](https://github.com/zyyu1/literature-management-system/pull/22#issuecomment-7486210866):
- first and only `ls-remote` → `0482213`; M22 is an ancestor, and only bus paths change after it;
- 17/17 non-bus paths and blobs equal;
- 14 suites **584/584** (WP-04 94, UI package 38); S6-04 NOT_RUN;
- P0/P1/P2 = 0.

**Design check:**
- `git rev-parse 71d5be6^1 71d5be6^2` = `55445d3`, `8fe1a11`.
- The raw non-bus path and blob lists of `71d5be6^1..71d5be6` equal those of `3a8ac92..8fe1a11`: **17** paths, counted.
- `71d5be6..origin/main` touches `docs/bus/` only.

**UI-6 Literature Detail + Research Note editor (P3a) is complete on main.** The main path Projects Home → Literature List → Detail/notes now works end to end on synthetic data.

**Next (user choice):** P3b, the real-data step, or P-IMP (template import).
