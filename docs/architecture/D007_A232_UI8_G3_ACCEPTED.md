# D007-A232 — UI-8 targeted G3 accepted at `38eb8a3` (QA71); three P2 deferred (DEC-156=A); UX-R next

**Design ruling — 2026-12-11 Europe/Berlin.**

**QA71:**
- [#7603857698](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7603857698).
- 651/651; all candidate mutants killed; vendor byte-identical.
- Amendment 1 fixed (pathological block worst 36 ms); the QA70 browser flow is 112/112.
- Amendment 2: 14 unit/API tests plus 188 browser checks.
- P0/P1/P2 = 0/0/3, plus INFO.

**User decision DEC-156=A:** do not fix now; merge after the user's typography trial. The three P2 items go to the backlog:
- **P2-A:** the memoized emphasis scan differs, fail-safe, for unclosed `*`/`_`/`~~` before an odd backtick or an escaped mark;
- **P2-B:** `lms check` does not print the typography soft note (the library does);
- **P2-C:** a failed typography write sets the whole store read-only. This is conservative; a future refinement would scope it to the settings file.

The INFO items, including the EOF blank line, the drawer 15 px off-screen at 320 px, and the 导入信息 section ignoring list gap and cell padding, go to the backlog too.

**G3 accepted.** Next: the user tries typography on real data at `38eb8a3`, then the merge.
