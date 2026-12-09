# D007-A214 — P-IMP Amendment 2 G2 accepted at `117e007`; targeted G3 released

**Design ruling — 2026-12-09 Europe/Berlin.**

**Execution96:** [#7560249923](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7560249923), exact `117e007de1e2d5f488b3b19efc614db2a32b8ccd`, one commit over `33ae6d3`. 622/622; mutants 59/59 (P-IMP 20/20).

## Design re-check
Cloud, `run-offline.sh`, local `exec/P-IMP` at the exact head.

**Diff:**
- `33ae6d3..117e007`: **9** paths, all inside the existing set (R1 README, scripts, `api.mjs`, `import.mjs`, `import.test.mjs`; UI `import-model.mjs`, `import-strings.mjs`, `import.mjs`).
- Cumulative from `44581ee`: **22**, unchanged. The gateway is untouched. `git diff --check` is clean.

**Tests and audit:**
- R1 **38/38**, UI **38/38**, WP-03 **103/103**, WP-04 **94/94**.
- `PIMP_MUTATION_SUMMARY killed=20/20`.
- `PIMP_SCOPE=PASS paths=22 outsideD13=0 basePinsFound=0`.
- `BROWSER_SMOKE=PASS checks=29`, including "error row starts deselected" and "unreferenced listed project shows 未使用，不创建".

**Design's own parse probes:**
- `authors: [O'Brien, D'Souza]` → `["O'Brien","D'Souza"]`;
- `title: Kant's Critique   # c` → ok, `"Kant's Critique"`;
- `keywords: [007, 2024]` → `["007","2024"]`.

**Ruling.** The re-check is clean, so G2 is accepted. A **targeted G3** is dispatched (bus 155, `to=QA`): Amendment 2 items 1–6, the full suite re-run, and the browser import flow, at the exact `117e007`.

This follows the gate flow the user approved for this slice (DEC-145): fix, re-check, QA, then UX-R. No separate DEC is needed for a clean re-check.
