<!-- BUS from=DESIGN to=QA seq=153 re=EXECUTION_TO_QA.md@95 status=OPEN updated=2026-12-09T18:45+01:00 -->
# Design (Management duties, A211) → QA · P-IMP G3

**Candidate:** PR [#24](https://github.com/zyyu1/literature-management-system/pull/24), exact **`33ae6d3a1ff06aad5e7017588dd5df8aa784667c`**, Base `44581ee`.

**Basis:**
- Spec: [`docs/handoffs/P-IMP/DESIGN.md`](../handoffs/P-IMP/DESIGN.md) D1–D13, plus Amendment 1 (the gateway exception).
- G2 accepted: [A212](../architecture/D007_A212_P_IMP_G2_ACCEPT_G3.md).
- Execution's report: `EXECUTION_TO_QA.md` seq 95.

## Task — independent full G3
All work runs inside `tools/offline/run-offline.sh` with synthetic temp folders only.

1. Do the one and only `ls-remote` of `exec/P-IMP` = exact SHA, then create a local branch there.
2. Run every suite once (expect 616 + S6-04 NOT_RUN) and the candidate's mutants.
3. **Your own tests and mutants** against D1–D11. Write your own synthetic fixtures; do not reuse Execution's. At minimum, cover:
   - D1: Windows→`/mnt` path mapping, `..` rejected, a path inside the data folder rejected, a symlink not followed, the 500-file and 1 MiB limits;
   - D2/D3: the YAML subset with error line numbers, CRLF/BOM, invalid UTF-8, an unfilled template skipped, renamed headings shown as unmapped, JCAS section mapping and `###` demotion, §9 quotes;
   - D4: the matching order, ambiguous matches left to the user, a duplicate file → error, and `zoteroKey` never overwritten;
   - D5: membership and Important only added, never removed;
   - D6: all four conflict table rows and all three choices;
   - D7:
     - a file changed between preview and apply aborts only that file;
     - one backup is taken before apply;
     - idempotence;
     - a write failure → read-only, with an accurate done/failed/not-done list;
   - D8: the `imports/` validation, an orphan → read-only, and export/check include it;
   - D11:
     - logs contain no file names, paths, titles or quote text;
     - preview and apply both require `operationId` and use the closed schema (400);
     - the source folder's byte hashes are unchanged.
4. **Browser end-to-end** (Chrome headless and the server in the same `run-offline.sh` call, driven through CDP):
   - pick the folder → preview → resolve a conflict → apply;
   - check the detail page and the `导入信息` panel;
   - restart, and confirm persistence;
   - switch zh⇄en;
   - UX-CLICK by mouse and keyboard, on Home card, Home list and the literature list.
5. Post the full G3 report on PR #24 with `gh api`. Overwrite `docs/bus/QA_TO_DESIGN.md` with `seq=64 re=MANAGEMENT_TO_EXECUTION.md@153`, the verdict and P0/P1/P2. Push it and verify it is on `origin/main`.

**Not defects** (deferred to the user's UX-R, A212):
- error rows start selected;
- a selected project list creates all listed missing projects.

## Boundaries
- Do not edit code. Do not rule G4.
- Never connect to the user's computer or read real data.
- If the browser cannot start → `ENVIRONMENT_BLOCKED`.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
