# UI-6 — Literature Detail + Research Note editor (P3a) — spec DRAFT (G1)

**Status:** APPROVED by the user on 2026-12-07 (DEC-118=A): all defaults D1–D6 confirmed, plus D7 (math shown as source; rendering later). First drafted under the 2026-12-06 delegation. Dispatched in Board138 after UI-5 G5 (A188).

**Inputs:**
- DESIGN_APPROVED: UI-D005, D005.1, D005.1a, 1b, 1d, 1e, 1i (field-scoped selection), 1l (desktop toolbar; mobile common + More), 1n (shortcuts).
- UI-AMEND-01 and UI-AMEND-02.
- BUILD_PLAN P3.

## 1. Scope
**Base:** `main` after the UI-5 G5 closes; exact Base in Board138. Branch `exec/UI-6-detail-notes`.

**Part A — composition, no new backend semantics.**
- The UI-4 app's gateway additionally composes the merged **WP-04 R1** research-note server, read-only import, unchanged:
  - `GET/PUT …/research-note` (whole-note CAS: `If-None-Match: *` / strong `If-Match`);
  - `GET …/research-note/export` (saved version).
- Paper metadata and reading status keep coming from WP-03.
- WP-04 and WP-03 source stay byte-unchanged. If any pin or contract would need a change → STOP and report.

**Part B — page, inside `packages/ui-04-projects-home/`.**
- The route `/papers/{libraryType}/{libraryId}/{itemKey}?from={projectId}` and a back link `返回项目文献`.
- In the literature list, the title becomes a link to this page. Keyboard and screen-reader accessible; it does not conflict with the star or menu.

**Also in scope:** remove the native `▶` disclosure marker of the literature-list Actions trigger (A183 P2 note), e.g. `summary { list-style: none }` plus `::-webkit-details-marker { display: none }`, keeping the trigger's accessible name.

**Must not change:** UI-1, UI-2, WP-01…04, WP-SYNC, `tools/**`, frozen fixtures.

## 2. Behaviour
1. **Layout (UI-D005).**
   - Desktop: left column, the five note fields; right column, bibliographic metadata (title, authors, year, DOI), labelled `来自 Zotero`, read-only.
   - Phone: one column, metadata first, then the note.
   - Key Quotes and Open-in-Zotero are **not shown** in this slice (P5), with no placeholder.
2. **Five fields (UI-D005.1a, 1b).**
   - 研究问题 / 论点与内容 / 理论与方法 / 贡献与创新 / 局限 (glossary).
   - Each field has its own `编辑 / 预览` switch; Edit is the default; Preview is read-only.
   - Source is plain Markdown in a `<textarea>`.
3. **Toolbar and shortcuts (UI-D005.1d, 1l, 1n).**
   - Actions: heading, bold, italic, bulleted list, numbered list, quote, inline code, code block, link, inline math `$…$`, display math `$$…$$`.
   - Phone (< 720 px): bold, italic, list and link visible; the rest under `更多`. The adaptive keyboard placement is P3b.
   - Ctrl/Cmd+B/I/K act only on the focused field, keep the other fields' selections, and never use AT-reserved keys.
   - Edits use `setRangeText` so native undo still works where the browser supports it.
4. **Safe preview (UI-D005.1d).**
   - A zero-dependency renderer for a CommonMark subset: headings, emphasis, lists, blockquote, inline/fenced code, links, paragraphs.
   - **All raw HTML is escaped.** Links are allowed only for `http:`, `https:` and `mailto:` and get `rel="noopener noreferrer"`.
   - Math is shown as its source in a distinct monospace style, with the delimiters kept. No math renderer exists offline; this is an honest limitation, see §6 D3.
5. **Saving (UI-D005.1).**
   - Autosave 2 s after the last input; the `立即保存` button uses the same path.
   - Status follows UI-AMEND-01/02: `有未保存的更改 / 正在保存… / 已保存在此设备 / 保存失败，将重试`.
     - `已保存在此设备` appears only after the WP-04 PUT returns success with a new revision.
     - The remote-sync labels (`已同步` etc.) are not used here: there is no sync engine in this composition.
   - Create uses `If-None-Match: *`; update uses `If-Match` with the last confirmed revision.
   - One request in flight per note. Input during a save is queued, never dropped.
   - Failure keeps the text, shows `保存失败` with `重试`, and retries with back-off when the page is idle. A timeout counts as **unknown**: GET the note first, never blind-PUT.
6. **Stale revision (`412`).**
   - Nothing is overwritten. The editor keeps the user's text as unsaved, with the banner `笔记已在别处更改`.
   - `查看对方版本` shows the server version per field, read-only, side by side on desktop and stacked on phone.
   - The user chooses `保留我的版本并保存`, which PUTs with the **new** revision and does so explicitly, never automatically, or `使用对方版本`, which replaces the field text after a confirmation.
   - Field-level merge and sync conflicts use the UI-1 conflict dialog later, when the sync engine is composed (§6 D6).
7. **Export (UI-D005.1e, 1k).** `导出已保存版本` downloads WP-04's saved export as `<safe-title>_<itemKey>_SAVED.md`. When unsaved changes exist, it says `仅包含已保存的内容`. Local-draft export is P3b.
8. **Leaving.** With unsaved changes, `beforeunload` warns. In-app back navigation asks `仍有未保存的更改，确定离开吗？`.
9. **Accessibility.** Labels on every field and button; `aria-live` for save status; Preview and Edit keep focus on the switch; 200 % zoom; no horizontal scrolling for the text.

## 3. Required tests (Node, WSL `run-offline.sh`)
| ID | Requirement |
|---|---|
| U6-01 composition | Note routes reach WP-04 unchanged; WP-03/WP-04 byte-identical; gateway guard set as in UI-4 on the new routes. |
| U6-02 renderer safety | Escapes `<script>`, `<img onerror>`, `javascript:`/`data:` links, HTML entities and attribute injection; math delimiters kept verbatim; output is deterministic. |
| U6-03 toolbar/shortcuts | Each action on selection and on caret; field-scoped; other fields' text and selection unchanged. |
| U6-04 saving state machine | Debounce; Save Now; single flight with a queued edit; create vs update headers; `已保存在此设备` only after success; failure → retry; timeout → GET before PUT. |
| U6-05 412 path | No overwrite; banner; compare view; explicit keep-mine uses the new revision; use-theirs needs confirmation. |
| U6-06 export | Filename sanitisation and the `_SAVED.md` suffix; `NO_SAVED_NOTE` handled; unsaved-content notice. |
| U6-07 strings/nav | zh-CN/en parity, glossary; list title link → detail → back; leave-with-unsaved warning. |
| U6-08 regressions | All suites incl. UI-4/UI-5 tests. |

**Mutants (≥ 8, all killed):** HTML not escaped; `javascript:` link allowed; Saved shown before success; blind PUT after timeout; overwrite on 412; edit lost during an in-flight save; toolbar acting on the wrong field; `_SAVED` suffix missing.

## 4. UX-R6 (user, after G3)
Open a paper from the list and check:
- editing each field and using the toolbar and shortcuts;
- Preview of a heading, a list, a link and `$E=mc^2$`;
- autosave status and Save Now;
- the stale-revision path, using two tabs;
- export;
- the phone layout;
- the English switch.

## 5. Not in this slice (P3b and later)
Local drafts and the recovery dialog (UI-D005.1c/f/g/h/j), local-draft export, the adaptive phone More around the keyboard (1o/1p), sync-engine conflicts and the UI-1 dialog integration, Key Quotes (P5), Open in Zotero.

## 6. Delegated defaults (recommended choices taken without asking — for user review)
| # | Open point | Chosen default | Why |
|---|---|---|---|
| D1 | Size of P3 | Split: **P3a** (this spec) and **P3b** (local drafts, recovery, phone keyboard More) | P3 has 18 decisions; smaller slices are safer to test and review |
| D2 | Autosave pause | 2 s after the last input | Common practice; QA can tune it |
| D3 | Math in Preview | Show LaTeX source styled, delimiters kept; no renderer | Zero-dependency offline rule; a renderer needs a separate review |
| D4 | Key Quotes / Zotero on the detail page | Not shown until P5 | No dead placeholders (same rule as UI-5) |
| D5 | Entry point | The title in the literature list links to the detail page | Approved "clicking a paper opens Detail" (UI-D004) |
| D7 | Math rendering | Source only in this slice; a renderer such as KaTeX later after its own security/offline review | User choice 2026-12-07 |
| D6 | 412 handling before the sync engine | Keep the user's text, read-only compare, explicit keep-mine/use-theirs; no auto merge | Approved "never silently overwrite" with a visible path |

## Amendment 1 (2026-12-07, A190, DEC-119=A) — WP-04 synthetic overlay intake
**Defect in this spec:** §1 Part A required WP-04 to stay unchanged. WP-04 only accepts the frozen WP-02 catalog, so the five UI-5 overlay papers (`XLIST…`) get `403 NOT_AVAILABLE` on note routes. Execution87 reproduced this before writing any code.

**Correction (user choice):** an **additive** option in `packages/wp-04-research-notes-r1/`:
- `createResearchNoteModel` / `createResearchNoteServer` accept an optional `extraPapers` list, synthetic only.
- Each entry is validated with the existing tuple rules and must not collide with a frozen paper. Entries start with no note, `NO_NOTE`.
- The frozen-catalog counts and checks stay exactly as they are for the frozen part. Synthetic papers are counted separately.
- Default (option absent): behaviour, errors and counts are **identical** to today. All 91 WP-04 tests stay unchanged in meaning; WP-SYNC-3/7, UI-1 and UI-2 keep passing.
- The UI-4 app passes the UI-5 overlay papers, from `ui05.v1.json`, as `extraPapers`.

**Added checks:**
- U6-01 gains: an overlay paper GET returns `NO_NOTE`, then PUT create and GET work; a colliding or invalid extra paper is rejected; with no option, the behaviour is byte-identical (compare responses for the frozen set).
- A mutant: the option is ignored.
- The scope audit allows WP-04 `src/` additions plus new WP-04 tests only. A grep confirms that no package pins WP-04 blobs; Design checked at `3a8ac92` and found none. If a pin appears → STOP.

## Amendment 2 (2026-12-07, A193, DEC-123=A, DEC-124=A) — fix round before G4
Fix base: candidate `ad275a7`. One additional commit on `exec/UI-6-detail-notes`. Allowed paths: those of §1 plus Amendment 1.

1. **UI6-UX-001 — native undo after toolbar/shortcut edits (UX-R6 finding).**
   - Design's walkthrough in headless Chrome: after Ctrl+I turned `gamma` into `*gamma*`, Ctrl+Z left `*gamma*`. Chrome does not put `setRangeText` edits on the undo stack.
   - Fix: insert through an undoable path. Use `document.execCommand('insertText', …)` on the focused textarea, with the selection set first, and keep `setRangeText` only as a fallback when that returns `false`.
   - After any toolbar/shortcut action, one Ctrl+Z restores the exact previous value and selection. The `input` event still drives autosave.
   - Test: a DOM-free unit for the chosen path and fallback. A mutant: always use `setRangeText`.
2. **UI6-UX-002 — toolbar only on the field being edited (user choice).**
   - Desktop and phone show one toolbar, attached above the focused field's textarea. It moves when focus moves to another field and is hidden while no field has focus or the field is in Preview.
   - Buttons act on the field that had focus last. Pointer down on a toolbar button must not steal the selection (`mousedown` → `preventDefault`).
   - Keyboard: Tab order is field → toolbar → next field. The toolbar keeps `role="toolbar"` and an accessible name naming the field.
   - Phone keeps bold/italic/list/link visible and the rest under `更多`.
   - Test: the focus-target model. A mutant: actions go to the first field instead of the focused field.

All earlier tests stay green. Verification:
- Execution runs a targeted G2.
- QA runs a targeted G3 on the delta plus all suites.
- Design re-runs the UX-R6 items 1 (undo) and 6 in Chrome.
- No further user UX-R is needed (DEC-123=A: Design walkthrough accepted).
