# D007-A199 — R1-LOCAL Amendment 1: Q4-12 pin-value rule for the WP-03 seam

**Design ruling — 2026-12-07 Europe/Berlin.**

Execution90 BLOCKED before writing code ([evidence](https://github.com/zyyu1/literature-management-system/pull/22#issuecomment-7486832236)). WP-03 has no storage seam, and WP-04 Q4-12 pins WP-03 blobs and the 72-path protected inventory. The R1 spec allowed additive seams but omitted the pin exception that UI-4/UI-5 had. **This is a spec defect** — the third of its kind (A175, A190). Execution's STOP and its recommendation, a pin-only exception with helpers kept in the new package, are correct.

**Ruling:** this spec correction implements the approved DEC-128, so no new user decision is needed. [R1-LOCAL DESIGN Amendment 1](../handoffs/R1-LOCAL/DESIGN.md) grants the same narrow pin-value rule as UI-4/UI-5, with no new WP-03 files. Execution continues on the same branch.

**Process fix for Design:** every future spec that touches a merged package has a mandatory "Pins & catalogs" section. It is written after running:
- `git grep` for that package's blob IDs and paths in all `test/` and `src/` directories;
- a check of which catalogs and fixtures the composed packages accept.
