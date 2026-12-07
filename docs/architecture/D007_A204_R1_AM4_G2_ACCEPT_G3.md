# D007-A204 — R1-LOCAL Amendment 4 G2 accepted at `18ac91d`; full independent G3 released (DEC-134 advance confirmation)

**Design ruling — 2026-12-07 Europe/Berlin.**

## Execution94
- [#7492070397](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7492070397), exact `18ac91db31408f849e042f5927a38aa0968c76dc` on `555af22`.
- 601/601; R1 17/17; mutants 39/39 (R1 12/12).

## Design independent re-check
Cloud, `run-offline.sh`, local `exec/R1-local` at the exact head.

**Diff and pins:**
- `git diff --name-status 555af22 18ac91d`: **4** paths. Three are in `packages/r1-local-store/` (`mutation-check`, `verify-candidate-scope`, `test/store.test.mjs`); the fourth is the one authorized file, `packages/ui-04-projects-home/web/local-ui.mjs`.
- Cumulative from `2007dfa`: **22**. `git diff --check` is clean.
- Pins: `git grep 7829795` (the old `local-ui.mjs` blob) has no hits in any test.

**Code read:** `local-ui.mjs` adds an `op_ui4_<uuid>` `operationId`.
- The same intent fingerprint reuses its id on retry.
- A successful save clears it.
- The module body is wrapped in `if (typeof document !== 'undefined')` so it can be tested.
- No string, layout or other field changes.

**Tests and audit:**
- R1 **17/17**, UI **38/38**, WP-03 **103/103**, WP-04 **94/94**.
- `R1_MUTATION_SUMMARY killed=12/12`.
- `R1_SCOPE=PASS …`.

**Real-browser end-to-end run** (temporary folder, headless Chrome via CDP):
- create a project → add a paper through the dialog (1 paper on disk) → mark it Important (`重要文献 1`) → write a note (`已保存在此设备`) → edit the year to 2023 through the dialog (detail shows `手动录入 … 2023`);
- stop and restart: `全部文献 1 重要文献 1`, and the note, year and `手动录入` label persist;
- logs contain no titles or note text;
- the folder was deleted afterwards.

The re-check is **clean**. Under the user's advance confirmation (2026-12-07: release directly when the re-check is fully clean), G2 is accepted and G3 is released.

**UX note for UX-R7 (not a defect):** the duplicate warning uses a native `alert()` (pre-existing since `e54985e`).

## G3 scope at exact `18ac91d`
QA runs all of A201 #1–8, both A202 defect reproductions (expect 403/400, zero writes, WP-03 parity), and the A203 real-browser end-to-end flow:
- create a project → add a paper → edit → Important → note → restart persistence → detail-page zh⇄en;
- in Chromium `~/.cache/ms-playwright/chromium_headless_shell-1255` (159.0.8154.6), inside `run-offline.sh`, with synthetic data only.

Execution's paper-dialog `operationId` and retry behaviour must be checked independently. No merge, no real data.
