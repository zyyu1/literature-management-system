# D007-A233 — UI-8 merged as M26 `d53c2c8` (DEC-157=A)

**Design ruling — 2026-12-24 Europe/Berlin.**

- **User decision DEC-157=A (2026-12-24):** merge UI-8. The user chose to merge without the typography trial on real data; the real-data rendering UX-R was done on 2026-12-10 at `96f2cea` (A230).
- **G4 PASS_LOCAL** at `38eb8a3`, from QA70/QA71 and A231/A232.
- **Merge.** Design marked PR #26 ready and merged it through `gh api … /merge` with `sha=38eb8a3…`, giving **M26 `d53c2c83ebd9eed3c19131703104c5cd1b215f24`** (parents `8161eab` and `38eb8a3`). The non-bus path count of `M26^1..M26` is **46** (22 non-vendor plus 24 vendored KaTeX).
- **Post-merge regression** dispatched to QA (bus 167).
- **The deferred backlog carries over:**
  - QA71 P2-A/B/C and the INFO items;
  - UI-7 P2-2 (the 16 KiB limit);
  - the A215 `''` limitation;
  - server-side DOI clean-up.
