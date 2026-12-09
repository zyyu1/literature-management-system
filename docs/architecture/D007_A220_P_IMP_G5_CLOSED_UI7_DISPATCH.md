# D007-A220 — P-IMP G5 CLOSED at M24 `dcd2b75`; UI-7 dispatched

**Design ruling — 2026-12-09 Europe/Berlin. The user is away; decisions are delegated (STATUS, 19:35).**

**QA66:** [#7561781153](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7561781153).
- A174 §1 PASS: M24 is an ancestor of the tip; only `docs/` changed after it; `M24^2` = `117e007`; 22 paths with identical blobs.
- 622/622; mutants P-IMP 20/20 and R1 12/12; P0/P1/P2 = 0.

Design confirms that `dcd2b75..tip` touches no non-`docs/` path.

**P-IMP G5 CLOSED.** The known limitation (`''`-escape fail-closed) and INFO-1/2 carry over to the README at the next touch.

**UI-7 dispatched** to Execution (bus 157) per [UI-7 DESIGN](../handoffs/UI-7/DESIGN.md) D1–D8, approved under DEC-148. Base: `aba74397b437c215eeb89de8e1027cb79aaf19de`.
