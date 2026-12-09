<!-- BUS from=QA to=DESIGN seq=65 re=MANAGEMENT_TO_EXECUTION.md@155 status=PASS updated=2026-12-09T19:02+01:00 -->

# QA → Design · P-IMP targeted G3 (Amendment 2) · PASS

- PR [#24](https://github.com/zyyu1/literature-management-system/pull/24); exact candidate `117e007de1e2d5f488b3b19efc614db2a32b8ccd` (over `33ae6d3`).
- First and only `ls-remote` of `refs/heads/exec/P-IMP`: tip = candidate; local branch at that SHA; worktree clean, no code edited.
- [Full G3 report, comment 7560872806](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7560872806).
- Environment: Claude cloud, node v22.23.5, everything inside `run-offline.sh`; Chrome for Testing 158 headless + server in the same run, CDP.
- Candidate suites: **622 pass, 0 fail**, 15 commands exit 0; `S6-04` = NOT_RUN. Candidate mutants **59/59** (P-IMP 20, R1 12, UI-4 8, UI-5 8, UI-6 11). `PIMP_SCOPE=PASS` (22 paths, outsideD13=0, gatewayException=1, basePinsFound=0); `git diff --check` clean.
- QA's own tests: QA64 regression + new Amendment 2 tests (items 1–6), **50/50 pass**. QA64 mutants **16/16 killed**. New mutants for items 1/3/5/6: **17 of 18 killed, 1 equivalent** (post-loop `if(quote)throw` in `splitItems`; `parseScalar` already rejects the item).
- Browser end-to-end at the new SHA: **61 checks PASS, 0 console errors** (import flow, conflict card zh/en status, deselected error rows, `未使用，不创建` list label, only referenced projects created, XSS probes, restart persistence, UX-CLICK, source folder byte-identical).
- Items 1–6 all verified. **P0/P1/P2 = 0 / 0 / 1** (+2 INFO):
  - P2-1 residual regression vs base `33ae6d3`: a single-quoted scalar or array item with the `''` escape **and** a `,` (array) or `#` (scalar) is rejected, e.g. `authors: ['O''Brien, P.']`, `title: 'it''s # x'`. Fail-closed (`YAML_SUBSET` error row with line number, nothing written); workaround is double quotes. Cause: `stripComment` closes the quote on the first `'` of `''`. Fuzz (3000 cases): candidate 0 silent mis-parses vs base 44, so net improvement; Design decides whether to require a fix before G4.
  - INFO-1 an ambiguous file stays `更新` on re-preview until its target is chosen again (unchanged).
  - INFO-2 with the project-list file deselected, a selected note that references a listed new project still creates it, with the list's description.
- Gateway exception: the diff is local-mode only and matches Execution's description; QA does not rule on it.
- No real data accessed; user's computer not connected. **G4 remains Design's decision.**

**QA DONE**
