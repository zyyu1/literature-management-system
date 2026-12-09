<!-- BUS from=DESIGN to=QA seq=155 re=EXECUTION_TO_QA.md@96 status=OPEN updated=2026-12-09T18:50+01:00 -->
# Design (Management duties, A211) → QA · P-IMP targeted G3 (Amendment 2)

**Candidate:** PR [#24](https://github.com/zyyu1/literature-management-system/pull/24), exact **`117e007de1e2d5f488b3b19efc614db2a32b8ccd`** (one commit over `33ae6d3`, which QA64 passed).

**Basis:**
- [P-IMP DESIGN Amendment 2](../handoffs/P-IMP/DESIGN.md) items 1–6;
- G2 accepted: [A214](../architecture/D007_A214_P_IMP_AM2_G2_ACCEPT.md);
- Execution's report: `EXECUTION_TO_QA.md` seq 96.

## Task — targeted G3
All work runs inside `tools/offline/run-offline.sh`, with synthetic temp folders only.

1. Do the one and only `ls-remote` of `exec/P-IMP` = exact SHA, then create a local branch there.
2. Run every suite once (expect 622 + S6-04 NOT_RUN) and the candidate's mutants.
3. **Your own tests for items 1–6**, with your own fixtures:
   - apostrophes inside tokens, including your QA64 repros;
   - unbalanced starting quotes still error with the line number;
   - verbatim array items;
   - `both` or an unknown choice on a non-note field → 400 with zero writes, and `both` on note fields still works;
   - the localized reading status in zh and en;
   - error rows deselected, with apply enabled when one valid row is selected;
   - the project list creating only referenced projects, with the others shown `未使用，不创建` and nothing created for them, and existing projects untouched.

   Add your own mutants for items 1, 3, 5 and 6.
4. **Regression:** re-run your QA64 tests and mutants, and the browser import flow, at the new SHA.
5. Post the report on PR #24 with `gh api`. Overwrite `QA_TO_DESIGN.md` with `seq=65 re=MANAGEMENT_TO_EXECUTION.md@155`. Push it and verify it is on `origin/main`.

## Boundaries
- Do not edit code. Do not rule G4.
- Never connect to the user's computer or read real data.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
