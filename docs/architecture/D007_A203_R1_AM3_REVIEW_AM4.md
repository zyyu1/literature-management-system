# D007-A203 — R1 Amendment 3 (`555af22`) reviewed: contract fixes OK, UI caller break confirmed; Amendment 4 (DEC-134=A)

**Design ruling — 2026-12-07 Europe/Berlin.**

## Execution93
- [#7491224768](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7491224768), exact `555af22508a0c55392ba2153f58f44c684fb6289` on `45d649b`.
- 600/600; R1 16/16; mutants 11/11 plus 8/8/11.
- Execution itself flagged that `local-ui.mjs` sends no `operationId`, and that changing it was outside the authorized scope. This was correct STOP behaviour.

## Design check
- `git diff --name-status 45d649b 555af22`: **4** paths, all in `packages/r1-local-store/`. Cumulative from `2007dfa`: **22**. `git diff --check` is clean.
- `operationId` presence in the UI-4 web callers: `app.mjs` 3, `literature.mjs` 1, `note-editor.mjs` 1, **`local-ui.mjs` 0**.
- Real run at `555af22` (temporary folder, headless Chrome):
  - project creation through the UI works;
  - **adding a paper through the dialog fails** with `保存失败，请检查输入或只读状态`, and 0 papers are on disk.

  The user-visible R1 flow is broken, so G3 is not released at `555af22`. The user's advance confirmation applied only to a clean re-check.

## Ruling (DEC-134=A)
Authorize exactly one additional path, `packages/ui-04-projects-home/web/local-ui.mjs`, to add `operationId`. See [R1-LOCAL DESIGN Amendment 4](../handoffs/R1-LOCAL/DESIGN.md).

The next G3 must include a real-browser end-to-end flow, now possible on the test host.

**Lesson:** a schema tightening requires an audit of every caller of the tightened endpoints. Add this to the "Pins & catalogs" checklist.
