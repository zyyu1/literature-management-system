# D007-A177 — UI-4 G3 accepted; UX-R4 next; two P2 items to settle after UX-R4

**Design ruling — 2026-12-06 Europe/Berlin.** Observed parent `main@88f9fa2` (QA51).

## 1. G3 — ACCEPTED
QA51 / [#7461420676](https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7461420676), at exact `21cb241cd110f69cf2207012b0ce68a71651170c`. QA spent its first and only `ls-remote`; Design re-confirmed the head.
- 14 suites, **557/557**, WP-04 91/91; S6-04 NOT_RUN.
- QA semantic U4-01…07 **7/7** (seed 1265127, sha256 `a11fe564…a77a01`).
- Audit 26+1, 0 mismatches, 5/5 negatives; Q4-12: 9 values independently checked.
- Mutants 6/6 + QA 3/3.
- P0/P1 = 0.

## 2. Open P2 items (non-blocking for G3)
- **UI4-QA-001 (QA):** after a successful edit save, the list re-render removes the focused element, so focus is lost. DESIGN_APPROVED §2 requires "safe focus restoration". Fix: after the final re-render, restore focus by Project id and action.
- **UI4-D-001 (Design, A176):** the total reads `篇文献 2`; natural Chinese is `共 2 篇文献`.

**Plan:** the user does UX-R4 on `21cb241` first. Then one small Execution fix commit takes UI4-QA-001, UI4-D-001 and any UX-R4 findings. The fix gets a targeted G2/G3 re-check before G4. If UX-R4 finds nothing else, the fix covers only these two items.
