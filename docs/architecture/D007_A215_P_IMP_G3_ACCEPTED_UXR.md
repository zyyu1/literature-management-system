# D007-A215 — P-IMP targeted G3 accepted at `117e007` (QA65); UX-R with the user's real notes begins

**Design ruling — 2026-12-09 Europe/Berlin.**

**QA65:**
- [#7560872806](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7560872806), exact `117e007`.
- 622/622; candidate mutants 59/59.
- QA's own tests 50/50; QA64 mutants 16/16; new mutants 17/18 (1 equivalent, justified).
- Browser end-to-end 61/61 with 0 console errors; items 1–6 verified.
- P0/P1/P2 = 0/0/1, plus 2 INFO.

## Rulings
- **The residual P2 is accepted as a known limitation.** A single-quoted value that uses the YAML `''` escape *and* contains `,` (array) or `#` (scalar) is rejected **fail-closed**: an error row with the line number, and nothing written. Examples: `authors: ['O''Brien, P.']`, `title: 'it''s # x'`. The user's templates use double quotes; the workaround is double quotes. It is listed in the README limitations at the next touch.
- **INFO-1** (ambiguous file re-preview) and **INFO-2** (a referenced listed project is created with the list's description even when the list row is deselected) are accepted as specified behaviour.
- **G3 accepted** at the exact `117e007`.

## Next
The **UX-R** is the user's real import, guided by Design. It runs on DESKTOP-M70S9LP in `~/lms-app`:
1. Check out the exact `117e007` (detached; UX-R only).
2. `lms backup`, then `lms check` on `/mnt/e/learning/lms-data`.
3. Start → `导入笔记` → `E:\learning\literature notes` → preview → resolve conflicts → confirm.

After that come G4 and the merge DEC.
