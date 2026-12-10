# D007-A224 — UI-7 Amendment 1 G2 accepted at `c43cc32`; targeted G3 released

**Design ruling — 2026-12-10 Europe/Berlin.**

**Execution98:** [#7593817593](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7593817593), exact `c43cc321b778b3e2c55ca3ec90760e9c226350a5`, one commit over `71cf474`. 632/632; mutants 71/71.

## Design re-check
Cloud, `run-offline.sh`, at the exact head.

**Diff:** `71cf474..c43cc32` is **7** paths, all inside the existing set (R1 README, smoke, mutation, `api.mjs`, `ui7.test.mjs`; UI `local-ui.mjs`, `styles.css`). Cumulative from `aba7439`: **20**. `git diff --check` is clean.

**Tests and audit:**
- R1 **48/48**, UI **38/38**, WP-03 **103/103**, WP-04 **94/94**.
- `UI7_MUTATION_SUMMARY killed=12/12`.
- `UI7_SCOPE=PASS`.
- `UI7_BROWSER_E2E=PASS checks=47`.

**Short-window screenshot at 640×360:** the page scrolls, and the editor is visible and accepts typing.

**Ruling.** G2 accepted under the gate flow of DEC-150 (fix → re-check → QA → UX-R). A targeted G3 is dispatched (bus 160, `to=QA`).
