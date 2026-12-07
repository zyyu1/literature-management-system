# D007-A194 — UI-6 Amendment 2 G2 ACCEPTED at exact `8fe1a11`; targeted G3 released (DEC-125=A)

**Design ruling — 2026-12-07 Europe/Berlin.** The user decided by clickable choice.

## 1. Evidence
Execution89 / [#7484441210](https://github.com/zyyu1/literature-management-system/pull/22#issuecomment-7484441210), at exact `8fe1a111b8b58e048e77271f9b92e7f5b484379b`.
- One commit with 6 delta paths; 17 cumulative paths.
- **584/584** applicable tests (UI package 38/38, WP-04 94/94); S6-04 NOT_RUN.
- Mutants: UI-6 11/11, UI-4 8/8, UI-5 8/8.
- Audit PASS; WP-03 and Q4-12 unchanged.
- Real Chrome undo and toolbar checks NOT_RUN by Execution.

## 2. Design independent re-check
Cloud, `run-offline.sh`, local branch at the exact head.
- UI package **38/38**, WP-04 **94/94**.
- `U6_MUTATION_SUMMARY killed=11/11`.
- `AUDIT=PASS changedPaths=17 byteMismatches=0 countNeutralNegatives=3 wp03=UNCHANGED q4=UNCHANGED`.
- `git diff --name-only ad275a7 8fe1a11` = **6** paths (counted), all in `packages/ui-04-projects-home/`. The non-bus diff `3a8ac92..8fe1a11` = 17.

**Headless Chrome, real CDP key and mouse events, `XFAKE001` detail page:**
- No toolbar while no field has focus. Click on 理论与方法 → exactly one toolbar, `理论与方法 工具栏`.
- Select `gamma`:
  - Ctrl+B → `**gamma**`; **Ctrl+Z → `gamma` with selection 0–5**;
  - pointer click on toolbar `斜体` → `*gamma*`, the textarea keeps focus; Ctrl+Z → `gamma`.
- Focus 研究问题 → `研究问题 工具栏`. Focus 局限 → `局限 工具栏`. Preview mode → no toolbar.
- Autosave → `已保存在此设备`.
- A screenshot was sent to the user.

**UI6-UX-001 and UI6-UX-002 are resolved in the browser.**

## 3. Ruling
**G2 ACCEPTED** (DEC-125=A).

**Targeted independent G3:**
- Use the first and only `ls-remote refs/pull/22/head` = `8fe1a11…`.
- QA writes its own assertions on the 6-path delta (insertText path/fallback, undo model, focus-following toolbar model, pointer/selection, phone More) and adds ≥ 2 QA mutants.
- Run all suites and the audit.
- Deliver a DEC-27 report.

No further UX-R (DEC-123). After G3, Design rules G4 and asks the user to approve G5.
