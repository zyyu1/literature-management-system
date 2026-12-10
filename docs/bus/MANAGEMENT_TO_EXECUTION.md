<!-- BUS from=DESIGN to=QA seq=163 re=EXECUTION_TO_QA.md@99 status=OPEN updated=2026-12-10T20:25+01:00 -->
# Design (Management duties, A211) → QA · UI-8 full G3

**Candidate:** PR [#26](https://github.com/zyyu1/literature-management-system/pull/26), exact **`96f2cea66b1712bf6eedcae206851630a530c27e`**, Base `628a5a2`.

**Basis:**
- Spec: [UI-8 DESIGN](../handoffs/UI-8/DESIGN.md) D1–D7 and the Addendum.
- G2 accepted: [A228](../architecture/D007_A228_UI8_G2_ACCEPT_G3.md). Execution's points listed there are accepted and are not defects.
- Execution's report: `EXECUTION_TO_QA.md` seq 99.

## Task — independent full G3
All work runs inside `tools/offline/run-offline.sh` with synthetic data.

1. Do the one and only `ls-remote` of `exec/UI-8` = exact SHA, then create a local branch there.
2. Run every suite once (expect 641 + S6-04 NOT_RUN) and all the candidate's mutants.
3. **Your own tests and mutants** (at least 8 of your own), with your own fixtures:
   - **D1 renderer:** every construct, nesting, tables with inline math, determinism, and **XSS**: raw HTML, `javascript:` links, a `<script>` in a table cell, KaTeX `\href`/`\url`/`\htmlClass` inert, and hostile Markdown;
   - **D2 vendor:** the hashes are independently recomputed against `/opt/npm-tools/node_modules/katex`; the gateway serves only the allow-listed files (path traversal → 404); no network request; math errors are non-fatal and show in red;
   - **D3:** your own split/join property test of at least 2000 cases;
   - **D4 editing:** click to edit; ↑/↓ navigation; Enter-Enter split; Backspace merge; Esc; the toolbar on the active block; field-level undo and redo across blocks; source-mode fallback; autosave, reload and persistence; the conflict flow;
   - **D5:** the read-only 引文/导入信息 sections are rendered; demo mode;
   - **Addendum:** no horizontal overflow at 400, 480, 640 and 730 px.
4. **Browser end-to-end with real-shaped content:** a P09-like JCAS note with tables, `$$` blocks and inline math in several fields; edit across blocks; restart; zh⇄en; UX-CLICK and the outline still work.
5. Post the report on PR #26 with `gh api`. Overwrite `QA_TO_DESIGN.md` with `seq=70 re=MANAGEMENT_TO_EXECUTION.md@163`. Push it and verify.

## Boundaries
Do not edit code. Do not rule G4. No real data.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
