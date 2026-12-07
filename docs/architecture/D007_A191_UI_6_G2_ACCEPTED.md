# D007-A191 — UI-6 G2 ACCEPTED at exact `ad275a7` (PR #22); G3 released (DEC-120=A)

**Design ruling — 2026-12-07 Europe/Berlin.** The user decided by clickable choice.

## 1. Evidence
Execution88 / [#7483024418](https://github.com/zyyu1/literature-management-system/pull/22#issuecomment-7483024418), at exact `ad275a7e960bb3e922600b8712f70906063bed94`.
- Base `a9f74db` and dispatch start `3a8ac92` are both ancestors. 16 paths; no bus paths.
- **582/582** applicable tests:
  - WP-04 94 = the original 91 + 3 `extraPapers` tests;
  - UI package 36 = 27 + 9 note tests;
  - S6-04 NOT_RUN.
- Mutants: UI-6 9/9, UI-4 8/8, UI-5 8/8.
- Audit: 16 paths, 0 byte mismatches, 3 negatives; WP-03 and Q4-12 unchanged.
- Browser UX-R6 and native undo: NOT_RUN by Execution.

## 2. Design independent re-check
Cloud, `run-offline.sh`, local branch at the exact head.
- Suites: UI package **36/36**, WP-03 **103/103**, WP-04 **94/94**, WP-SYNC-3 **47/47**, WP-SYNC-7 **10/10**, UI-1 **13/13**, UI-2 **12/12**.
- Mutants 8/8 + 8/8 + 9/9.
- `verify-ui6-scope.mjs`: `AUDIT=PASS changedPaths=16 byteMismatches=0 countNeutralNegatives=3 wp03=UNCHANGED q4=UNCHANGED`.
- `git diff --name-only 3a8ac92 ad275a7` = **16** paths (counted), 0 under `docs/bus/`.
- Headless Chrome via CDP:
  - `summary` `list-style: none` (no `▶`);
  - list titles link to `/papers/…?from=project_synth_alpha` for all 7 papers, including the 5 XLIST overlay papers;
  - XLIST005 detail page: metadata `来自 Zotero`, five fields;
  - typing → `有未保存的更改`, then after ~2 s → `已保存在此设备`;
  - reload keeps the saved text.
- Preview of a payload with `<script>`, `<img onerror>`, a `javascript:` link, a heading, bold and `$E=mc^2$`:
  - no `script`/`img` elements;
  - the only link is `https://example.org/` with `rel="noopener noreferrer"`;
  - `strong` and heading rendered;
  - math shown as source;
  - no injected globals set.
- Export of a paper with no saved note → `409 NO_SAVED_NOTE`, as specified.
- A screenshot was sent to the user.

**UX note for UX-R6 (user decision DEC-121=A: review then):** each of the five fields shows its own full 11-button toolbar, which takes vertical space. Alternative: show the toolbar only on the focused field.

## 3. Ruling
**UI-6 G2 ACCEPTED** (DEC-120=A).

**Independent G3 (QA, DESKTOP-M70S9LP):**
- first and only `ls-remote refs/pull/22/head`; local branch of the same name;
- all suites (WP-04 94, UI package 36);
- QA's own semantic file, importing only `packages/ui-04-projects-home/src/` (incl. `note-model.mjs` and `note-preview.mjs`), `web/note-strings.mjs` and WP-04 public exports, with one assertion per row U6-01…U6-07. It must cover renderer XSS cases, the save state machine (debounce, single flight, queued edit, timeout → GET first), the 412 path, and `extraPapers` default-identical behaviour;
- the audit via `verify-ui6-scope.mjs`;
- mutants 9/9 + 8/8 + 8/8, plus ≥ 3 QA mutants (at least one on the renderer);
- a DEC-27 report.
