# D007-A225 — UI-7 targeted G3 accepted at `c43cc32` (QA68); UX-R on real data next

**Design ruling — 2026-12-10 Europe/Berlin.**

**QA68:**
- [#7594428474](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7594428474).
- 632/632; candidate mutants 71/71.
- QA's own tests 39/39; QA's mutants for items 1–3: 10/10.
- Browser end-to-end **198/198** at 13 window sizes, with 0 console errors.
- P0/P1/P2 = 0/0/1, plus 2 INFO.

## Rulings
- **The P2 is accepted.** The editor minimum is 404 px (`26rem`) rather than 240 px. It is always reachable and usable; the page simply scrolls earlier. This is a deviation from the spec in the safe direction, and there is no fix.
- **INFO-1 goes to the UI-8 backlog:** below about 731 px width the page scrolls sideways, because the `.sr-only` span in each tab escapes the strip (pre-existing).
- **INFO-2 is noted:** `""abc""` is kept, which conforms to the rule.

**G3 accepted** at `c43cc32`.

**Next:** UX-R by the user on real data at `c43cc32`. The user views P09 in the outline, then re-imports the notes folder to fill 核心英文原文 and 其他 (mapping v2). After that comes the merge DEC.
