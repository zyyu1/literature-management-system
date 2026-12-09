# D007-A213 — P-IMP G3 PASS with 4 P2 (QA64); fix round before UX-R (DEC-145=A, DEC-146=A+B)

**Design ruling — 2026-12-09 Europe/Berlin.**

**QA64:**
- [#7559482649](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7559482649), exact `33ae6d3`.
- 616/616; candidate mutants 51/51; QA's own tests 33/33 and mutants 16/16.
- Browser end-to-end 53/53 with 0 console errors; source byte-hash unchanged.
- P0/P1/P2 = 0/0/4, plus INFO-1.

**Design:**
- QA-P2-1 (apostrophes merging authors silently) is raised to **P1**, because it changes data silently.
- INFO-1 is accepted as the D4 behaviour.

**User decisions:**
- **DEC-145=A:** fix all four before importing real notes.
- **DEC-146:** also change two preview behaviours now: (A) error rows start deselected; (B) the project list creates only the projects referenced by notes.

See [P-IMP DESIGN Amendment 2](../handoffs/P-IMP/DESIGN.md). Dispatched to Execution (bus 154). Then come a targeted G2 re-check, a targeted G3, and UX-R with the user's real notes.
