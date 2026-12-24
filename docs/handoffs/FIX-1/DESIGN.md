# FIX-1 — Deferred fix pack (P-IMP / UI-7 / UI-8 backlog)

**Status: APPROVED by the user 2026-12-24 (DEC-158=A, A235).** It collects the items deferred in A215, A223, A232 and A234. There are no new features.

**Base:** `cb392988d595d0ca0557c028acc56ad7775169ed`, which contains M26. The branch is `exec/FIX-1`.

## Items
1. **QA72 P2-D, read-only sections ignore spacing.** 引文 and 导入信息 apply **all** typography settings, exactly like the note blocks (UI-8 Amendment 2 T2): paragraph gap, heading gaps, list gap, table cell padding and display-math margin, in addition to font size, line height and width. The browser checks measure the computed styles in both sections after a preset change and after a slider change.
2. **QA71 P2-C, a typography write failure makes the whole store read-only.** A failure to write `settings/typography.json` affects **only that request**: the response is 500 `SETTINGS_WRITE_FAILED`, the store stays writable, and other entities are untouched. A failed write never leaves a partial file (atomic temp-and-rename). The UI shows `排版设置保存失败` / `Typography settings could not be saved`. Tested with an injected write failure.
3. **QA71 P2-B, `lms check` CLI.** `lms check` prints the soft notes, including the typography note, after the issues, one line each, and the exit code is unchanged by soft notes. `packages/r1-local-store/bin/lms.mjs` is allowed for this item only.
4. **QA71 P2-A, emphasis fidelity.** After the UI-8 Amendment 1 performance change, the renderer must give **the same output as the `96f2cea` renderer** for every input of a differential corpus: at least 5,000 generated strings that mix `*`, `_`, `~~`, backticks, backslash escapes and links, plus QA's repro `*c`*y*```. The ≤ 150 ms bound for the pathological 16 KiB block is kept. Keep the old renderer's emphasis logic as a test oracle under `test/` only.
5. **Server-side input clean-up.** The R1 paper create and edit API applies the UI-7 Amendment 1 item 2 rule (trim; strip one wrapping pair only when it encloses the whole value with no inner quote of the same kind) to title, DOI, publication, url and each author, so a non-UI caller gets the same result. The client clean-up stays. Tests cover the same cases as the client.
6. **A215 limitation, the YAML `''` escape.** The import parser supports the YAML single-quoted `''` escape inside **arrays and scalars**, including values containing `,` or `#`: `authors: ['O''Brien, P.', 'D''Souza']` gives two authors, and `title: 'it''s # x'` gives `it's # x`. Unbalanced quotes stay an error with the line number. Update the README limitation text.
7. **INFO clean-ups:**
   - (a) remove the blank line at EOF in `scripts/browser-smoke-ui8-typography.mjs`;
   - (b) make the Chrome-profile cleanup in the UI-8 mutation and smoke scripts robust: a unique profile directory per run, and `rm -rf` with retry, so no run fails on `ENOTEMPTY`;
   - (c) at 320 px width the typography drawer fits fully on screen.

**Not included:** the 16 KiB per-field limit stays (user decision, A223).

## Tests and gates
- One test per item, plus the QA repros.
- **Mutants (at least 7, one per item 1–7)**, each killed by its intended assertion.
- The full G2 inside `tools/offline/run-offline.sh`, with every existing browser end-to-end still passing.
- G2 → Design re-check → QA targeted G3 (items 1–7 plus a full regression) → merge DEC. No UX-R is needed unless the user asks.

## Scope
**Allowed paths:**
- `packages/r1-local-store/**`, including `bin/lms.mjs` for item 3 only;
- `packages/ui-04-projects-home/web/**`;
- `packages/ui-04-projects-home/src/note-preview.mjs` and `src/note-blocks.mjs`.

Vendor files, WP-*, SYNC-* and UI-01 stay untouched. Pins and the caller audit (A199/A203) come before the first commit. No real data.
