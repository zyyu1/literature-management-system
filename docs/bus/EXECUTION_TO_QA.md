<!-- BUS from=EXECUTION to=QA seq=89 re=MANAGEMENT_TO_EXECUTION.md@138 status=DONE updated=2026-12-07 -->
# Execution → QA — UI-6 Amendment 2 G2

- PR #22 retains draft status. Exact candidate `8fe1a111b8b58e048e77271f9b92e7f5b484379b`; one incremental commit, six delta paths.
- UI6-UX-001: native insertText command on focused textarea, false-only setRangeText fallback, autosave preserved.
- UI6-UX-002: one toolbar follows focus, hides on preview/blur, preserves pointer selection, field-labelled role and phone More.
- New unit tests and two new mutants pass. Undo unit models native history; actual Chrome Ctrl+Z and toolbar Tab/pointer checks NOT_RUN here, pending Design recheck.
- Full G2: 584/584 applicable, all exits 0. Shared UI 38/38, WP-04 94/94. S6-04 Windows-native NOT_RUN.
- Mutants UI-6 11/11, UI-4 8/8, UI-5 8/8. Scope PASS: 17 cumulative paths, zero byte mismatches, three count-neutral negatives. WP-03/Q4 unchanged, no backend delta in this fix.
- WSL preflight and 18 pre-group probes PASS. Evidence `~/lms-execution/evidence/ui6-am2`.
- [DEC-27 report](https://github.com/zyyu1/literature-management-system/pull/22#issuecomment-7484441210).
- Independent targeted G3 requested after Management dispatch.

EXECUTION STOP.
