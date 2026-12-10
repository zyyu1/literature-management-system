# D007-A231 — UI-8 fix round (Amendments 1 and 2) G2 accepted at `38eb8a3` (DEC-155=A); targeted G3 released

**Design ruling — 2026-12-10 Europe/Berlin.**

## Execution100
- Exact `38eb8a3ad1e4dd775476779aeec921cc002a41fc`: two commits over `96f2cea` (`b170854` Amendment 1, `38eb8a3` Amendment 2).
- Reports [#7598357790](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7598357790) and [#7599115630](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7599115630).
- 651/651; mutants 112/112.

## Design re-check
Cloud, `run-offline.sh`, at the exact head.

**Diff:**
- `96f2cea..38eb8a3`: **19** paths, all allowed (D7 plus `r1-local-store/src/{store,api}.mjs`); **0 vendor files changed**.
- Cumulative from `628a5a2`: 22 non-vendor paths plus 24 vendor.
- **Nit:** `git diff --check` flags a new blank line at EOF in `scripts/browser-smoke-ui8-typography.mjs`. Cosmetic; it may be fixed at the next touch.

**Tests and audit:**
- R1 **67/67**, UI **38/38**, WP-03 **103/103**, WP-04 **94/94**.
- `UI8_MUTATION_SUMMARY killed=26/26`; `UI8_TYPO_MUTATION_SUMMARY killed=15/15`.
- `UI8_SCOPE=PASS outsideD7=0`.
- `UI8_BROWSER_E2E=PASS checks=66`; `UI8_TYPO_E2E=PASS checks=38`.

**The typography checks cover:**
- the 标准 defaults (16 px / 1.75 / 0.9 em / 8×12 / 1 em / 960 px);
- the presets;
- live sliders and the 自定义 label;
- 全宽;
- the font stacks;
- persistence across reload;
- 恢复默认;
- the read-only sections;
- demo mode not persisted;
- no network request.

The perf test asserts ≤ 150 ms for the pathological block.

**Execution's points:**
- `lms check` CLI output is unchanged (the note is in `softNotes`);
- the typography PUT is last-write-wins;
- `:has()` is used for heading gaps;
- `maxWidth` also centres the source textarea.

All four are accepted.

## Ruling
**DEC-155=A:** G2 accepted. A targeted **G3** is dispatched (bus 166, `to=QA`).
