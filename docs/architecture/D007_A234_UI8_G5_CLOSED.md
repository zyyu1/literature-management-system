# D007-A234 — UI-8 G5 CLOSED at M26 `d53c2c8`

**Design ruling — 2026-12-24 Europe/Berlin.**

**QA72:** [#8035038088](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-8035038088).
- A174 §1 PASS: `M26^2` = `38eb8a3`; 46 = 46 paths and blobs; only `docs/` changed after M26.
- Vendor files byte-identical (23 KaTeX files plus the project's own `VENDOR.md`).
- 651/651; mutants all killed.
- P0/P1/P2 = 0/0/1.

**UI-8 G5 CLOSED.**

**Backlog** (fix pack, not scheduled):
- **QA72 P2-D:** the read-only 引文 and 导入信息 sections apply only font size, line height and width, not the spacing settings (Amendment 2 T2);
- QA71 P2-A/B/C;
- the INFO items (EOF blank line; flaky Chrome-profile cleanup in the UI-8 mutation script; drawer at 320 px);
- UI-7 P2-2 (the 16 KiB limit);
- the A215 `''` limitation;
- server-side DOI clean-up.

The next slice is the user's choice.
