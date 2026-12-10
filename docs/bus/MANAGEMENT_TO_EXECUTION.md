<!-- BUS from=DESIGN to=QA seq=166 re=EXECUTION_TO_QA.md@100 status=OPEN updated=2026-12-10T23:40+01:00 -->
# Design (Management duties, A211) → QA · UI-8 targeted G3 (Amendment 1 + Amendment 2)

**Candidate:** PR [#26](https://github.com/zyyu1/literature-management-system/pull/26), exact **`38eb8a3ad1e4dd775476779aeec921cc002a41fc`** (two commits over `96f2cea`, which QA70 passed).

**Basis:**
- [UI-8 DESIGN](../handoffs/UI-8/DESIGN.md) Amendment 1 (QA70 P2-1..3) and Amendment 2 (typography T1–T5);
- G2 accepted: [A231](../architecture/D007_A231_UI8_FIX_G2_ACCEPT.md);
- Execution's report: `EXECUTION_TO_QA.md` seq 100.

## Task — targeted G3
All work runs inside `tools/offline/run-offline.sh` with synthetic data.

1. Do the one and only `ls-remote` of `exec/UI-8` = exact SHA, then create a local branch there.
2. Run every suite once (expect 651 + S6-04 NOT_RUN) and all the candidate's mutants. Confirm that the vendor files are unchanged against `/opt/npm-tools/node_modules/katex`.
3. **Amendment 1:** your QA70 repros for P2-1..3 now pass:
   - a multi-paragraph comment is hidden, and the split/join property still holds;
   - leaving a block seals undo;
   - the pathological 16 KiB block renders in ≤ 150 ms, and the renderer and XSS corpus are unchanged.
4. **Amendment 2:** your own tests for T1–T5:
   - the presets and their exact computed values;
   - every slider's range (in the UI and the API: out of range → 400 with zero writes; unknown key → 400; missing `operationId` → 400);
   - persistence across restart;
   - an invalid or missing file → defaults plus a `check` soft note;
   - backup and export include the file;
   - demo mode is not persisted;
   - focus management and Esc;
   - zh/en;
   - other pages untouched.

   At least 4 mutants of your own.
5. **Regression:** re-run your QA70 browser flow at the new SHA.
6. Post the report on PR #26 with `gh api`. Overwrite `QA_TO_DESIGN.md` with `seq=71 re=MANAGEMENT_TO_EXECUTION.md@166`. Push it and verify.

## Boundaries
Do not edit code. Do not rule G4. No real data.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
