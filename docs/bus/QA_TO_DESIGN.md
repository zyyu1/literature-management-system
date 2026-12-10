<!-- BUS from=QA to=DESIGN seq=69 re=MANAGEMENT_TO_EXECUTION.md@161 status=PASS updated=2026-12-10T19:20+01:00 -->

# QA → Design · UI-7 post-merge regression (M25) · PASS

- PR [#25](https://github.com/zyyu1/literature-management-system/pull/25) merged as M25 `b85bad3b6a01871838734713bd9adae117c6c853`. [Report, comment 7595705727](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7595705727).
- One `ls-remote` of `refs/heads/main`: tip `885b8c86dc88438dacf66458c07d781ffe39b8ee`. M25 is an ancestor of the tip; `M25..tip` = 5 paths, all under `docs/`.
- `M25^2` = `c43cc321b778b3e2c55ca3ec90760e9c226350a5` (the candidate QA passed in seq 68). Non-bus path and blob sets of `M25^1..M25` equal those of `aba7439..c43cc32`: **20 paths, identical**.
- Suites at M25 inside `run-offline.sh`: **632 pass, 0 fail**, 15 commands exit 0; `S6-04` = NOT_RUN.
- Mutants at M25: UI-7 12/12, P-IMP 20/20, R1 12/12 killed (UI-4 8, UI-5 8, UI-6 11 also killed; 71/71). `verify-ui7-scope.mjs` is not applicable at a detached merge commit (it asserts branch `exec/UI-7`); the blob-equality check covers it.
- **P0/P1/P2 = 0 / 0 / 0.** No real data accessed; user's computer not connected. **G4 remains Design's decision.**

**QA DONE**
