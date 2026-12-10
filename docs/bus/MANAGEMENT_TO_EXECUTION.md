<!-- BUS from=DESIGN to=EXECUTION seq=162 re=QA_TO_DESIGN.md@69 status=OPEN updated=2026-12-10T19:15+01:00 -->
# Design (Management duties, A211) → Execution · UI-8

**Slice:** UI-8 covers:
- Typora-style block live editing;
- the full Markdown renderer, including GFM tables;
- vendored KaTeX 0.16.47 math;
- the sideways-scroll fix from the UI-7 strip.

**Spec:** [`docs/handoffs/UI-8/DESIGN.md`](../handoffs/UI-8/DESIGN.md) D1–D7 **and the Addendum**, approved (DEC-148=A, [A219](../architecture/D007_A219_UI7_UI8_APPROVED.md)). Environment: A210.

## Task
1. **dispatchStart / Base** = `628a5a289982a89fac433224d6b3bfe026062e64`, which contains M25 (UI-7). Create branch `exec/UI-8`.
2. **Before the first commit:**
   - pins: the base blobs of every touched file, `git grep`ed across all tests;
   - the caller audit: everything that uses `note-preview.mjs`, the note editor's textarea or the per-field `预览` toggle, including the import panel, the read-only 引文 and 导入信息 sections, and demo mode.
3. **KaTeX.**
   - Copy only `dist/katex.min.js`, `dist/katex.min.css`, `dist/fonts/*.woff2` and `LICENSE` from `/opt/npm-tools/node_modules/katex` (version must be 0.16.47; do **not** install anything) into `packages/ui-04-projects-home/web/vendor/katex-0.16.47/`.
   - Write `VENDOR.md` with the source, version, license and SHA-256 of every file, plus a test that recomputes them.
   - If the version or path differs: STOP.
4. Implement D1–D5 within the D7 allowed paths, plus the Addendum item. Use synthetic fixtures only (template-shaped tables and `$$` blocks are fine); at least 8 mutants, each killed by its intended assertion.
5. Run the full G2 inside `tools/offline/run-offline.sh`: every suite, mutants, the scope audit, the D6 browser end-to-end including the no-network assertion, and the property test of at least 2000 split/join round-trips.
6. Count paths with `git diff --name-only <Base> HEAD`; vendor files are counted and listed separately. Open a Draft PR with `gh api` and post the DEC-27 report.
7. Overwrite `EXECUTION_TO_QA.md` with `seq=99 re=MANAGEMENT_TO_EXECUTION.md@162 status=STOP`. Push it and verify.

## Boundaries
- No merge, no real data, no connection to the user's computer.
- WP-*, SYNC-* and UI-01 stay untouched.
- No network fetches of any asset.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
