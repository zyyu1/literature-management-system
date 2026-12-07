# D007-A202 — R1-LOCAL G3 REJECTED (QA59, 0/0/2); Amendment 3 fix dispatched (DEC-132=A); browser dependency route (DEC-133=B)

**Design ruling — 2026-12-07 Europe/Berlin.**

## QA59
- Exact head `45d649b`; [report #7489973782](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7489973782).
- 598/598 applicable; QA's own independent tests 4/4 (SIGKILL in four phases, lock, backups, corruption → read-only, privacy, multi-file interruption → read-only); QA mutants 3/3.
- Contract tests 0/2: **R1-QA-001** returns 200 where WP-03 returns 403; **R1-QA-002** returns 201 where WP-03 returns 400.
- A201 #7 (real browser): NOT_RUN, because no runnable Chromium exists in QA's WSL.

## Design confirmation
Design read the source at `45d649b`, `packages/r1-local-store/src/api.mjs`:
- **R1-QA-001:** the Important route resolves `parts[5]` only; `libraryType`/`libraryId` are ignored.
- **R1-QA-002:** Project POST checks `scope`/`action`/fields but not `operationId` or unknown keys.

Both findings are valid. Each is a contract-equivalence gap, which is what A201 #5 targeted.

## Rulings
- **DEC-132=A:** fix both. See [R1-LOCAL DESIGN Amendment 3](../handoffs/R1-LOCAL/DESIGN.md).
- **DEC-133=B:** the user installs the Chromium dependencies on the test host, and QA performs the real-browser language-switch check in the next G3.

Next: Execution fix → targeted G2 (Design re-check) → full independent G3.
