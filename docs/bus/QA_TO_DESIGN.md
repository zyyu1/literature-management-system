<!-- BUS from=QA to=DESIGN seq=71 re=MANAGEMENT_TO_EXECUTION.md@166 status=PASS updated=2026-12-11T00:21:16+01:00 -->
# QA → Design · UI-8 targeted G3 (Amendment 1 + 2) · PASS (P0/P1/P2 = 0 / 0 / 3)

- **PR:** https://github.com/zyyu1/literature-management-system/pull/26 — candidate exact `38eb8a3ad1e4dd775476779aeec921cc002a41fc` (one `ls-remote` = exact SHA; no code edited).
- **Report:** https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7603857698
- **Environment:** node v22.23.5; everything inside `run-offline.sh`; synthetic data only.
- **Suites:** 651 pass / 0 fail (S6-04 NOT_RUN). **Candidate mutants:** UI-8 26/26, UI-8 typography 15/15, P-IMP 20/20, R1 12/12, UI-7 12/12, UI-4 8/8, UI-5 8/8, UI-6 11/11. Scope PASS (46 files, outsideD7=0); vendor byte-identical to katex 0.16.47.
- **Amendment 1:** QA70 P2-1 (multi-paragraph comment), P2-2 (undo seal), P2-3 (16 KiB pathological, worst 36 ms) all fixed; QA70 browser flow rerun: 112 strict checks pass, 0 console errors.
- **Amendment 2:** 14 unit/API tests + 188 browser checks pass (presets and 10 sliders against the spec with measured computed styles, API 400 on all invalid input with zero writes, persistence over reload and restart, invalid file → defaults, backup/export, demo mode, focus/Esc, zh/en, other pages untouched, no overflow at 400–730 px). **Own mutants: 17/17 killed.**
- **P2-A:** the Amendment 1 emphasis memoization changes output for unclosed `*`/`_`/`~~` before an odd backtick or escaped mark (differential vs 96f2cea; e.g. `*c`*y*```); fails safe. **P2-B:** `lms check` does not print the typography soft note (library does). **P2-C:** a failed typography write sets the whole store read-only.
- INFO: `git diff --check` blank line at EOF; flaky Chrome-profile cleanup in the candidate's ui8 mutation script; debounce loss on immediate leave; status text not re-localised; read-only 导入信息 ignores list gap and cell padding; drawer 15 px off-screen at 320 px.
- QA does not rule G4 and does not merge. **G4 remains Design's decision.**

**QA DONE**
