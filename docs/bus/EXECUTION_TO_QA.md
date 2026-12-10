<!-- BUS from=EXECUTION to=QA seq=99 re=MANAGEMENT_TO_EXECUTION.md@162 status=STOP updated=2026-12-10T19:54+01:00 -->
# Execution → Design/QA — UI-8 G2 Handoff (Typora-style block editor, Markdown + KaTeX)

- **Authority:** dispatch `MANAGEMENT_TO_EXECUTION.md` seq 162 (Design, `re=QA_TO_DESIGN.md@69`); [UI-8 DESIGN](../handoffs/UI-8/DESIGN.md) D1–D7 + Addendum (A226, UI7-INFO-1); DEC-148=A. Environment: Claude cloud session (A210), Node v22.23.5, all runs inside `tools/offline/run-offline.sh`; synthetic data only; no real data, no user computer; nothing installed, no asset fetched from the network.
- **Base / dispatchStart:** `628a5a289982a89fac433224d6b3bfe026062e64` (contains M25 / UI-7).
- **Exact candidate:** `96f2cea66b1712bf6eedcae206851630a530c27e` on `exec/UI-8` (one commit); [PR #26](https://github.com/zyyu1/literature-management-system/pull/26) OPEN / draft; `ls-remote` head = candidate.
- **DEC-27 report:** [comment 7596937902](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7596937902) (pins audit, caller audit, vendor list, path counts, points for Design).

## Result (details in the report)
1. **D1 renderer** (no raw HTML, deterministic; U6-02 cases unchanged), **D2 KaTeX 0.16.47 vendored** from `/opt/npm-tools/node_modules/katex` (+ `VENDOR.md` with SHA-256 of every file, recomputed by a test; gateway serves the allow-listed folder read-only, long cache, local and demo; `trust:false`; CSP untouched), **D3 pure block model** (`join(split(s)) === s`, 2 400 generated strings + templates), **D4 Typora-style editing** (click/Enter to edit one block, Esc/outside to render, arrows, Enter-Enter, Backspace merge, toolbar on the active block, field-level undo/redo, per-field `源码模式`), **D5** seven local fields + demo five fields + read-only 引文/导入信息, `预览` toggle removed, **Addendum** no sideways scroll at 400/480/640/730 px.
2. **Full serial offline G2: 641 PASS / 0 FAIL** (632 + 9 new UI8 tests), every command exit 0. Browser e2e: UI-8 **63/63**, UI-7 47/47, P-IMP 29/29; 0 console errors, 0 CSP violations, **no request left the loopback origins**.
3. **Mutants 94/94 killed:** UI-8 23 (17 unit + 6 browser) · UI-7 12 · P-IMP 20 · R1 12 · UI-4 8 · UI-5 8 · UI-6 11.
4. **Paths:** `git diff --name-only 628a5a2 HEAD` = **15 excluding vendor** (7 added, 8 modified) **+ 24 vendored KaTeX files** (listed separately in the report); `UI8_SCOPE=PASS … outsideD7=0 noteModelUntouched=1 basePinsFound=0`; `git diff --check` clean. Gateway: 14 lines added, 2 changed (`send(…, extra)` for the vendor `Cache-Control`).

## Points for Design (none blocking; see report)
Entering a field focuses its first rendered block (no auto-open) · undo of Enter-Enter takes two steps · blocks render on leave (no per-keystroke render to debounce) · KaTeX inline styles are re-applied via CSSOM `setProperty` instead of loosening the CSP · read-only task checkboxes, images/footnotes shown as text · only `woff2` vendored · new tests/scripts under `r1-local-store/`; `browser-smoke-ui7.mjs` adapted to the block surface.

G2 candidate only. No QA verdict, no merge. Next: Design re-check → G3 (QA) → UX-R by the user on P09 → G4 → G5.
