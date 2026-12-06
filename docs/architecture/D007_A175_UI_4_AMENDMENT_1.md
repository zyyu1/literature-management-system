# D007-A175 — UI-4 Amendment 1: WP-04 Q4-12 pin update for the authorized WP-03-R1b change

**Design ruling — 2026-12-06 Europe/Berlin.** Observed Execution82 BLOCKED, [PR #20 #7460523899](https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7460523899), head `1531734`.

**Finding:** the defect is in the UI-4 spec, not in the candidate. WP-04 Q4-12 pins the blob IDs of all WP-03 files, and the spec forbade touching WP-04 while requiring WP-03 edits. Execution correctly did not bypass the assertion.
- Everything else Execution reported passes: UI-4 14/14, mutants 6/6, audit; WP-03 103/103; the other suites.
- Design counted `git diff --name-only 9a0b158 1531734 -- packages/wp-03-guarded-r1-writes` = **9** paths. Q4-12 lines 88–108 list 21 WP-03 pins.

**Ruling:** option 2 of Execution's report. Declaring Q4-12 not applicable would leave `main` permanently red after merge. Instead, Amendment 1 to [UI-4 DESIGN](../handoffs/UI-4/DESIGN.md) allows updating exactly those 9 pinned values in that one file, verified by audit plus a negative. This is a spec correction that implements DEC-106; no new user decision is needed. Lesson: before authorizing a change to a merged package, grep all packages for pins of its blobs.

**Next:**
1. Execution adds one commit on `exec/UI-4-projects-home` and re-runs the full G2 (WP-04 must be 91/91).
2. Execution updates the DEC-27 report and STOPs.
3. Then G3.

Bounds unchanged.
