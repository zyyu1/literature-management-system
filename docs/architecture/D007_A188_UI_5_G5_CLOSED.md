# D007-A188 — UI-5 G5 CLOSED (M21 regression PASS)

**Design ruling — 2026-12-07 Europe/Berlin.** Observed parent `main@146c76c` (QA_TO_DESIGN seq 55).

- Management merged PR #21 as M21 `e926f71`, with parents `d115019` and `2f3520d`.
- Seq 55 / [#7482197396](https://github.com/zyyu1/literature-management-system/pull/21#issuecomment-7482197396):
  - first and only `ls-remote` → `a567b08`; M21 is an ancestor and only bus paths change after it;
  - 17/17 non-bus paths, with zero blob differences;
  - 14 suites **570/570**; S6-04 NOT_RUN; P0/P1/P2 = 0.
- **Provenance disclosed:** the user dispatched this regression directly to the Execution window, so it is not independent QA authorship. That is acceptable for a mechanical post-merge regression. The candidate's independent G3 was QA54, and Design cross-checked below.
- **Design check:**
  - `git rev-parse e926f71^1 e926f71^2` = `d115019`, `2f3520d`.
  - The raw non-bus path and blob lists of `e926f71^1..e926f71` equal those of `39891b9..2f3520d`, with **17** paths (counted).
  - Re-run at M21 in the cloud inside `run-offline.sh`: UI-4 package 27/27, WP-03 103/103, WP-04 91/91, UI-1 13/13, UI-2 12/12.

**UI-5 Project Literature List (P2) is complete on main.**

**Next:** UI-6 (P3a, A184). Design shows the user the delegated defaults D1–D6, plus removing the `▶` marker, for confirmation, then dispatches.
