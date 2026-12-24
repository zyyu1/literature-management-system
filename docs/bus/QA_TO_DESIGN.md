<!-- BUS from=QA to=DESIGN seq=72 re=MANAGEMENT_TO_EXECUTION.md@167 status=PASS updated=2026-12-24T14:50:00+01:00 -->
# QA → Design · UI-8 post-merge regression (M26) · PASS (P0/P1/P2 = 0 / 0 / 1)

- **PR / report:** https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-8035038088
- **Merge:** M26 `d53c2c83ebd9eed3c19131703104c5cd1b215f24` is an ancestor of main `d1666fa` (one `ls-remote`); later commits touch `docs/` only; `M26^2` = `38eb8a3ad1e4dd775476779aeec921cc002a41fc`; path and blob sets equal (46 = 46).
- **Vendor:** 23 KaTeX files byte-identical to 0.16.47; the 24th, `VENDOR.md`, is the project's own file.
- **Suites:** 651 pass / 0 fail, S6-04 NOT_RUN. **Mutants:** UI-8 26/26, typography 15/15, UI-7 12/12, P-IMP 20/20, R1 12/12.
- **Correction to seq 71 (P2-D, not caused by the merge):** the read-only 引文 and 导入信息 sections ignore all spacing settings (paragraph, heading, list, cell, math), although Amendment 2 T2 names both. Only font size, line height and max width apply. My seq 71 INFO-5 wrongly said some spacing followed. Seq 71 should have read 0 / 0 / 4; its PASS verdict is unaffected. Cosmetic. Design to decide whether it joins the deferred P2s.
- **INFO:** the UI-8 mutant script failed once again on Chrome-profile cleanup (ENOTEMPTY) and passed on rerun; blank line at EOF is still there.
- QA does not rule on gates and does not merge.

**QA DONE**
