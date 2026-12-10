# UI-8 — Typora-style block live editing, full Markdown rendering, KaTeX math

**Status: APPROVED by the user 2026-12-09 (DEC-148=A, A219). Dispatched automatically after UI-7 G5 (the merge itself still needs the user).**

**Order:** after UI-7 is merged. UI-8 builds on the UI-7 outline layout and its seven local note fields.

**User choices (2026-12-09):**
- **Typora-style block-by-block live rendering**: only the block being edited shows its source; every other block stays rendered;
- **KaTeX vendored locally** (MIT, offline). This supersedes UI-6 D3/D7, "math shown as source".

## D1 — Renderer (no raw HTML, deterministic)
This extends `packages/ui-04-projects-home/src/note-preview.mjs`, or adds a new module next to it. There is no third-party Markdown library.

**Supported syntax:**
- headings `###`–`######` (`#` and `##` are reserved by the templates and render as `###`);
- paragraphs and line breaks;
- `**bold**`, `*italic*`, `` `code` ``;
- links (`http`/`https`/`mailto` only; other schemes are shown as text);
- bulleted and numbered lists, nested by indentation (2 or 4 spaces) up to 4 levels, and task lists `- [ ]`/`- [x]` (read-only checkboxes);
- blockquotes, nested;
- fenced code blocks;
- horizontal rules;
- **GFM tables**, with alignment and inline formatting inside cells;
- **inline math** `$…$` and **display math** `$$…$$`, including multi-line.

**Safety:**
- All text is escaped. Raw HTML is shown as text. `<!-- -->` comments are hidden in render but kept in the source.
- The U6-02 safety cases carry over, plus new ones: a table cell holding `<script>`; a link with `javascript:`; KaTeX `\href`, `\url` and `\htmlClass` must be inert (`trust:false`).
- Output is deterministic.

## D2 — KaTeX (vendored)
**Files.** From `katex@0.16.47`, the copy present in the cloud container at `/opt/npm-tools/node_modules/katex`. Nothing is installed.
- `dist/katex.min.js`, `dist/katex.min.css`, and `dist/fonts/*.woff2` only;
- `LICENSE`.

They go to `packages/ui-04-projects-home/web/vendor/katex-0.16.47/`.

**Integrity.** `VENDOR.md` records the source, version, license and a **SHA-256 for every file**. A test recomputes the hashes.

**Serving.**
- The gateway serves the folder read-only, in local and demo mode, with a long cache.
- Nothing is loaded from the network.
- The CSS font URLs resolve to the vendored files.

**Rendering options:** `throwOnError:false`, `trust:false`, `strict:'ignore'`, `output:'htmlAndMathml'`, `maxSize:50` and `maxExpand:1000`. A parse error shows the source in red, with a tooltip `公式有误`.

## D3 — Block model
A field's Markdown string stays the **single source of truth**. Storage, autosave, CAS/conflicts, export and import are unchanged.

**Splitting into blocks** (pure and tested; round-trip `join(split(s)) === s` byte-for-byte):
- A block is a run of lines separated by blank lines.
- These are always one block each: a fenced code block, a `$$…$$` display-math block, a table (header, delimiter and rows), a contiguous list including its nested items, and a contiguous blockquote.

## D4 — Editing (Typora-style)
**Entering and leaving a block:**
- **Click** a rendered block, or press **Enter** while it has focus: that block turns into an auto-height source textarea with the caret at the clicked position (best effort) or at the end. All other blocks stay rendered.
- **Esc**, or a click outside: the block renders again.

**Moving and splitting:**
- **↑ at the first line / ↓ at the last line** moves to the previous or next block, opening it in source.
- **Enter twice at the end** of a block, which leaves a blank line, starts a new empty block below.
- **Backspace at the very start** of a block merges it into the previous one.

**Empty field.** An empty field shows one empty source block with a placeholder.

**Toolbar and shortcuts.** The UI-6 toolbar and its shortcuts act on the **active block's textarea**. The UI-6 rule of showing it only for the focused field still holds.

**Undo / redo:**
- **Ctrl+Z / Ctrl+Y** work at **field level**, across blocks.
- Snapshots are taken at most every 500 ms of typing, and on every structural change (split, merge, toolbar action, leaving a block).
- Undo restores the text and reopens the affected block.

**Source mode.** A `源码模式` toggle per field switches to the whole-field textarea (the UI-6 editor) as a fallback. Switching back re-splits the text.

**Rendering cadence.** Only the edited block re-renders, debounced at 150 ms. A field near the size limit must stay responsive.

## D5 — Where it applies
- the seven local note fields in UI-7's main area;
- the read-only 引文 and 导入信息 text (rendered, not editable);
- demo mode's five fields, with the same editor.

The old per-field `预览` toggle is removed; it is superseded.

## D6 — Tests and gates
**Unit tests:**
- renderer: every syntax construct, nesting, tables with inline math, all safety cases, determinism;
- block split/join round-trip, run as a property test over at least 2000 generated strings plus real-template fixtures;
- KaTeX: errors stay non-fatal; vendor hashes verified.

**Browser end-to-end** (inside `run-offline.sh`):
- render P09-like content, with tables, `$$` blocks and inline math showing as KaTeX;
- click to edit one block while the others stay rendered;
- arrow navigation, split and merge;
- the toolbar on the active block;
- undo and redo across blocks;
- autosave, then reload to check persistence;
- the source-mode fallback;
- the conflict flow still works;
- XSS probes;
- no network requests (all assets from loopback);
- zh⇄en.

**Mutants** (at least 8, each killed by its intended assertion):
- raw HTML passes through;
- `trust:true`;
- split/join is lossy;
- a table splits across blocks;
- undo is per block only;
- Esc does not re-render;
- a vendor hash is not checked;
- math in table cells is not rendered.

**Gates:** G2 → Design re-check → G3 → **UX-R by the user on P09** → G4 → G5.

## D7 — Scope
**Allowed paths:**
- `packages/ui-04-projects-home/web/**`, including `vendor/`;
- `packages/ui-04-projects-home/src/note-preview.mjs`, plus a new `src/note-blocks.mjs`;
- `packages/ui-04-projects-home/src/gateway.mjs` (serving the vendor folder);
- `packages/r1-local-store/**`, only if a test or smoke script needs it.

WP-*, SYNC-* and UI-01 stay untouched. **Pins & caller audit** before the first commit (A199/A203).

## Addendum (2026-12-10, A226) — carried-over item
- **UI7-INFO-1 (QA68):** below about 731 px width the page scrolls sideways (41–400 px), because the absolutely positioned `.sr-only` span in each outline tab escapes the strip's clip. Fix it in UI-8: give the strip `position:relative` and `overflow-x:auto` containment, or clip `.sr-only` correctly. Test at 400, 480, 640 and 730 px widths: `document.documentElement.scrollWidth <= innerWidth`.
- The user confirmed again (2026-12-10) that UI-8 is **Typora-style only**: no split source/preview view.

## Amendment 1 (2026-12-10, A229, DEC-153=A) — fixes for QA70 P2-1..3
Fix base: candidate `96f2cea`. One additional commit on `exec/UI-8`. Allowed paths are D7.

1. **QA70 P2-1, multi-paragraph comments.** An HTML comment `<!-- … -->` that spans blank lines is **one block** for split/join purposes, and it is hidden in render (the source is kept). The round-trip property still holds. Add the case to the property generator.
2. **QA70 P2-2, undo snapshots.** **Leaving a block** (blur, Esc, ↑/↓ to another block, or a click elsewhere) forces an undo snapshot before the next edit, as D4 specifies. Then edits in two blocks within 500 ms are undone separately. The QA repro becomes a test.
3. **QA70 P2-3, render performance.** Make the inline emphasis and link scanning linear or near-linear (single-pass delimiter stack, or bounded lookahead). Target: QA's pathological 16 KiB block renders in **≤ 150 ms** in the cloud runner. Normal output is unchanged; the renderer corpus and XSS tests stay green.

**Tests:** one test per item and one mutant each. Run the full G2.

Then: Design re-check → QA targeted G3 → merge DEC. The user's UX-R runs **in parallel** on `96f2cea`; these fixes do not change the user-facing behaviour except the three repaired cases.

## Amendment 2 (2026-12-10, A230, DEC-154) — typography settings (排版)
The user's request after a real-data trial: the spacing is too tight, and they want adjustable typesetting. It is bundled into the UI-8 fix round.

**T1 — Panel.**
- An `排版` / `Typography` button in the detail page's top bar opens a side panel (a non-modal drawer, closed with Esc).
- **Presets:** `紧凑` / `标准` / `宽松`. The new default is `标准`, which is **more spacious than today**:
  - body text 16 px;
  - line height 1.75;
  - paragraph gap 0.9 em;
  - heading gap 1.4 em above and 0.6 em below;
  - list item gap 0.35 em;
  - table cell padding 8×12 px;
  - display-math margin 1 em;
  - content max width 960 px.
- `紧凑` is roughly today's look; `宽松` is about +20 %.
- **Fine-tuning** (each with a label and the current value, applied live):

  | Setting | Range |
  |---|---|
  | body font size | 14–20 px |
  | line height | 1.4–2.0 |
  | paragraph gap | 0.4–1.6 em |
  | heading gap above | 0.6–2.4 em |
  | heading gap below | 0.2–1.2 em |
  | list item gap | 0–0.8 em |
  | table cell padding, vertical | 4–14 px |
  | table cell padding, horizontal | 6–20 px |
  | display-math margin | 0.4–2 em |
  | content max width | 640–1400 px, or `全宽` |
  | Chinese font | `系统默认` / `宋体（衬线）` / `黑体（无衬线）`, system font stacks only |
  | Latin font | `无衬线` / `衬线` |

- Moving a slider switches the preset label to `自定义`. A `恢复默认` button resets to `标准`.

**T2 — Where it applies.** The rendered note blocks and their source textareas, the read-only 引文 and 导入信息 sections, and the KaTeX display spacing. It uses CSS custom properties on the note container. Other pages are unchanged.

**T3 — Persistence (local mode).**
- A single store file `settings/typography.json` in the data folder, written atomically, validated strictly (closed schema; every value in range), and included in `check`, backup and export.
- An invalid or missing file → defaults (`标准`), with a non-fatal note in `check`.
- **API:**
  - `GET /api/v1/local-settings/typography`;
  - `PUT` with `operationId` and the closed schema. An out-of-range value or unknown key returns 400 with zero writes.
- **Demo mode:** the settings are kept for the page session only, not persisted.

**T4 — Strings and accessibility.** zh/en string parity. Every control is labelled and keyboard operable, and the drawer has focus management.

**T5 — Tests.**
- schema and range validation;
- persistence across restart;
- computed styles in the browser after a preset change and after a slider change (e.g. paragraph margin, cell padding, line height);
- `恢复默认`;
- demo mode not persisted;
- check, backup and export include the file.

**Mutants (at least 4):** a range is not enforced; the preset is not applied; the setting is not persisted; an unknown key is accepted.

**Allowed paths (added to D7):** `packages/r1-local-store/src/{store,api}.mjs` and its tests/scripts, for the settings file and API only.
