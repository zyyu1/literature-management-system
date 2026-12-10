# UI-7 — Detail page outline layout, two new note fields, link style, input clean-up

**Status: APPROVED by the user 2026-12-09 (DEC-148=A, A219). Dispatch after the M24 regression (single bus inbox).**

**Source:** the user's first real use of R1/P-IMP on 2026-12-09 ([A216](../../architecture/D007_A216_P_IMP_UXR_G4_MERGED.md) backlog items 1–6).

**User choices:**
- the outline shows **only the selected section**, with a full-height editor;
- links have the **same color as the body text, with no underline**;
- new note fields: **核心英文原文** and **其他** (unmapped imported content goes to 其他).

**Base:** `main` at dispatch, which contains M24. The work branch is `exec/UI-7`.

## D1 — Detail page: left outline, one section at a time
**Layout** (desktop width ≥ 1000 px):
- a **top bar** with `返回项目文献`, the paper title (one line, ellipsis), the save status, `立即保存`, `导出已保存版本` and the language switch;
- a **left outline** (sticky, about 220 px);
- a **main area**.

Below 1000 px the outline becomes a horizontal scrollable strip under the top bar.

**Outline items, in order:**
1. 研究问题, 论点与内容, 理论与方法, 贡献与创新, 局限 (the five existing fields);
2. **核心英文原文** and **其他** (new, local mode only, D4);
3. **引文** (the imported quotes, read-only; shown only when an imports entity exists);
4. **导入信息** (the import record and sources, read-only; only when one exists);
5. **文献信息** (metadata, `编辑文献信息`, the reading status and the source label `手动录入` / `来自 Zotero`).

Each note item shows a small filled dot when its field is non-empty.

**Main area:**
- It shows **only the selected item**.
- For a note field: the field label, the existing focused-field toolbar, an editor filling the viewport height below the top bar (no inner scrollbar while the page has room), and the existing per-field `预览` toggle.
- UI-6 behaviour is unchanged: undo, toolbar on the focused field only, autosave, conflict handling.

**Selection:**
- It is kept in the URL hash (`#field=researchQuestion`, `#field=keyQuotes`, `#section=import`, …), so reload or Back returns to the same item.
- The default is the first note field.
- Switching items never discards unsaved text; it uses the existing autosave and pending-save logic.

**Keyboard:**
- The outline is a `tablist`: ↑/↓ move, Enter or Space selects.
- The main area is a `tabpanel` labelled by its item.
- After selection, focus moves to the editor.

**Demo / sandbox mode** uses the same layout with the five fields only. Items 2–4 are hidden.

## D2 — Local-mode chrome placement
`本机数据：<path>` and `导出全部数据` move into the **top bar area** on every local page (Home, Literature, Detail, Import): compact, right-aligned, before the language switch.

They never appear below the content.

## D3 — Links
- **All link states** (link, visited, hover, active) use the **body text color with no underline**, on every page. This covers titles, `返回…`, result links and file links.
- Clickable rows and cards (UX-CLICK) are unchanged.
- `:focus-visible` keeps a clearly visible outline (WCAG 2.4.7). Contrast must stay ≥ 4.5:1.

## D4 — Two new note fields (local mode)
- **`keyQuotes`** — label `核心英文原文` / `Key original quotations`.
- **`other`** — label `其他` / `Other`.

**Behaviour.** Both are editable Markdown with the same limits, preview and toolbar as the existing five fields.

**Store (R1):**
- The note schema gains these two **optional** string keys. An absent key means empty. The manifest stays at schemaVersion 1, because the change is additive.
- Validation is otherwise unchanged and strict.
- `check`, backup and export include them.

**API (R1):**
- The note save intent accepts the two keys in its closed schema. Unknown keys still return 400.
- **Caller audit required:** `note-editor.mjs`, `import.mjs`, the export and the import panel.

**Out of scope here:**
- The WP-04 contract and the demo mode stay at five fields.
- Sync (R2) is not built. Its spec must carry the seven fields; this is recorded as an R2 dependency.

## D5 — Import mapping update
**v1:** the `## 关键引文` body → `keyQuotes`, verbatim, comments stripped. It is still also parsed into quotes, as today.

**v1-jcas:**
- §9 (the whole section, including the table, minus template comments) → `keyQuotes`, verbatim, with the heading demoted to `###`. It is still also parsed into quotes.
- All **unmapped content** → `other`, each part under its original heading demoted to `###`, in file order.
- Content that is unmapped after this change is only text outside any heading. It also goes to `other` under `### 未归类`.
- The other mappings are unchanged; §10 stays in 贡献与创新.
- The preview's `未映射内容` line becomes `其他：…` (it is now stored). A file with no leftover text shows no `其他` line.

**Re-import:**
- `sources[]` entries gain `mappingVersion`: `1` today, `2` after UI-7.
- An unchanged file whose recorded `mappingVersion` is older is **not** `无变化`. It is re-planned under the normal D6 conflict rules, so the new empty fields fill without questions.
- This lets the user re-import P09 to fill 核心英文原文 and 其他.

## D6 — Input clean-up on save (local papers)
For title, DOI, publication, url and each author, on add and on edit:
- trim whitespace;
- strip **one pair** of wrapping quotes `"…"`, `'…'` or `“…”`.

Inner quotes are kept. Nothing else is altered. The dialog shows the cleaned value after save.

## D7 — Tests and gates
**Tests:**
- unit tests for D4 (store and API schema), D5 (both profiles, mappingVersion re-plan) and D6;
- layout and navigation tests where possible;
- a browser end-to-end inside `run-offline.sh`:
  - outline selection and hash persistence;
  - only one section visible;
  - full-height editor;
  - keyboard tablist;
  - switching items with unsaved text (no loss);
  - the new fields saved and persisted across restart;
  - P09-like re-import filling the new fields;
  - link styles computed (color equals the body color, no text-decoration) in all states;
  - focus outline visible;
  - local chrome in the top bar on all four pages;
  - zh⇄en;
  - demo mode still at five fields;
  - narrow width shows the outline as a strip.

**Mutants** (at least 6, each killed by its intended assertion):
- the outline shows all sections at once;
- the hash is not restored;
- an unknown note key is accepted;
- `other` is dropped on import;
- mappingVersion is ignored, so the file stays `无变化`;
- quotes are not stripped;
- the link is underlined.

**Gates:** G2 (Execution) → Design re-check → G3 (QA) → UX-R by the user on real data (backup first) → G4 → G5.

## D8 — Scope and pins
**Allowed paths:**
- `packages/r1-local-store/**`;
- `packages/ui-04-projects-home/web/**`;
- `packages/ui-04-projects-home/src/note-model.mjs`, for a mode-dependent field list only;
- `packages/ui-04-projects-home/src/gateway.mjs`, only if a new asset needs serving.

WP-01…04, SYNC-* and UI-01 stay untouched. A pin there means STOP.

**Before the first commit:**
- `git grep` the base blob IDs of every touched file across all tests (A199);
- audit the callers of the changed note intent (A203).

**Out of scope:** sync, Zotero, P3b drafts, P4 batch/delete, and any change to WP-04 or demo-mode note fields.

**Real data:** Execution and QA never read the user's folders.

## Note (2026-12-09, A218)
The user also asked for Typora-style rendering with math. That is split into **UI-8** ([spec](../UI-8/DESIGN.md)), which follows UI-7. UI-7 keeps the UI-6 editor inside the new outline layout.

The field interpretation is confirmed: the existing five fields, plus 核心英文原文 and 其他.

## Amendment 1 (2026-12-10, A223, DEC-150=A) — fix round before UX-R
Fix base: candidate `71cf474`. One additional commit on `exec/UI-7`. Allowed paths are D8.

1. **QA67 P2-1, short windows.** The editor area must never collapse to 0. It keeps a **minimum height of 240 px**, and the page scrolls vertically when the viewport is shorter than the top bar plus the minimum. There is no `overflow:hidden` trap. Verify at 640×360, 640×450, 683×768, 960×540, 480×800 and 400×700: the editor is visible or reachable by scrolling, and typing works.
2. **QA67 P2-3, quote stripping.** Strip one wrapping pair **only if that pair encloses the whole value and there is no other quote of the same kind inside**. So `"A" and "B"` is kept unchanged, `"Title"` → `Title`, and `“Kant's”` → `Kant's`. Trim whitespace as before.
3. **INFO, clearing guard.** In the R1 note API, a save that omits `keyQuotes` and/or `other` **keeps their stored values**; omitted means unchanged. Only an explicit `""` clears a field. This applies to every caller; the five-key PUT is covered by a test.
4. **QA67 P2-2 is unchanged** (user decision): the 16 KiB per-field limit stays, fail-closed.

**Tests:** one test per item (including the QA repros), plus one mutant each for items 1–3. Run the full G2; count paths against Base `aba7439`.

Then: a Design re-check, then a QA **targeted** G3 (items 1–3, the full suite and the browser outline flow), then UX-R on real data.
