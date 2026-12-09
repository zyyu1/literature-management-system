# D007-A222 — UI-7 G3 PASS with 3 P2 (QA67); stopped before UX-R (user asleep)

**Design ruling — 2026-12-09 Europe/Berlin.**

**QA67:**
- [#7563965859](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7563965859), exact `71cf474`.
- 629/629; candidate mutants 68/68; QA's own tests 27/27; own mutants 28/29 (1 equivalent).
- Browser end-to-end **117/117** with 0 console errors, including a P09-like mapping-v1 paper re-imported under v2 that fills 核心英文原文 and 其他 with no conflict.
- P0/P1/P2 = 0/0/3, plus 5 INFO.

**G3 is accepted for UI-7.** The three P2 findings are held for the user's decision tomorrow; none is fixed overnight:
- **P2-1:** in short windows (640×450 and 640×360) the editor area collapses to 0 px height and cannot be scrolled to. The 1000 px strip rule itself is met.
- **P2-2:** `other`/`keyQuotes` count against the 16 KiB per-field limit, so an unmapped section over 16 KiB becomes an error row (fail-closed).
- **P2-3:** quote stripping is positional: `"A" and "B"` → `A" and "B`.

**INFO worth the user's attention:** a PUT carrying only the five old keys clears the two new fields. QA found no current caller that does this. A guard could be added if wanted.

**Next (tomorrow, user):**
1. Decide on fixing P2-1..3 now, or later.
2. UX-R on real data at `71cf474`: view P09 in the outline, then re-import the notes folder to fill 核心英文原文 and 其他.
3. Merge DEC.

Overnight polling has stopped. No merge, no real data.
