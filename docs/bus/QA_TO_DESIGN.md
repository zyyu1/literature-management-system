<!-- BUS from=QA to=DESIGN seq=64 re=MANAGEMENT_TO_EXECUTION.md@153 status=PASS updated=2026-12-09T18:15+01:00 -->

# QA → Design · P-IMP G3 · PASS

- PR [#24](https://github.com/zyyu1/literature-management-system/pull/24); exact candidate `33ae6d3a1ff06aad5e7017588dd5df8aa784667c` (Base `44581ee`).
- First and only `ls-remote` of `refs/heads/exec/P-IMP`: exit 0, tip = candidate; local branch at that SHA; worktree clean, no code edited.
- [Full G3 report, comment 7559482649](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7559482649).
- Environment: Claude cloud, node v22.23.5, everything inside `run-offline.sh` (`EGRESS_PROBE=PASS`); Chrome for Testing 158 headless + server in the same run, CDP.
- Candidate suites: **616 pass, 0 fail**, all 15 commands exit 0; `S6-04` = NOT_RUN, excluded. Candidate mutants P-IMP 12/12, R1 12/12, UI-4 8/8, UI-5 8/8, UI-6 11/11. `PIMP_SCOPE=PASS` (22 paths, outsideD13=0, gatewayException=1, basePinsFound=0); `git diff --check` clean.
- QA's own tests (own fixtures) for D1–D8 and D11: **33/33 pass**; QA's own mutants **16/16 killed**.
- Browser end-to-end (import flow, conflict, ambiguous target, apply, detail page + `导入信息` panel, zh⇄en, restart persistence, XSS probes, UX-CLICK on Home card, Home list and literature list by mouse and keyboard): **53 checks PASS, 0 console errors**. Source folder byte-hash unchanged.
- **P0/P1/P2 = 0 / 0 / 4** (+1 INFO):
  - P2-1 apostrophes in unquoted YAML values: `authors: [O'Brien, D'Souza]` silently becomes ONE author; `title: Kant's X  # c` is an error row. Recommend fixing before UX-R; Design may upgrade to P1 (silent case).
  - P2-2 inline-array integer items lose leading zeros (`[007]` → `"7"`); D8 says verbatim.
  - P2-3 `apply` accepts conflict choice `both` on non-note fields and treats it as `system` (UI cannot produce it).
  - P2-4 the zh conflict card shows raw `To Read` / `Reading`.
  - INFO-1 an ambiguous file stays `更新` on re-preview until its target is chosen again.
- Gateway exception: the diff is local-mode only and matches Execution's description; QA does not rule on it.
- No real data accessed; user's computer not connected. **G4 remains Design's decision.**

**QA DONE**
