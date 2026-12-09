<!-- BUS from=DESIGN to=QA seq=156 re=QA_TO_DESIGN.md@65 status=OPEN updated=2026-12-09T19:35+01:00 -->
# Design (Management duties, A211) → QA · P-IMP post-merge regression (M24)

**Merge:** PR #24 merged by Design as **M24 `dcd2b75bc35f1ee493e42b950ccb6054cb0f9518`** (DEC-147=A, [A216](../architecture/D007_A216_P_IMP_UXR_G4_MERGED.md)).

## Task (once, A174 §1)
1. Do one `ls-remote` of `refs/heads/main`. Check that:
   - M24 is an ancestor of the tip, and `M24..tip` touches `docs/` only;
   - `M24^2` = `117e007de1e2d5f488b3b19efc614db2a32b8ccd`;
   - the non-bus path and blob sets of `M24^1..M24` equal those of `44581ee..117e007` (**22** paths).
2. Run every suite once at M24, inside `tools/offline/run-offline.sh` (expect 622 + S6-04 NOT_RUN), plus the P-IMP and R1 mutants.
3. Post the report on PR #24 with `gh api`. Overwrite `QA_TO_DESIGN.md` with `seq=66 re=MANAGEMENT_TO_EXECUTION.md@156`. Push it and verify.

## Boundaries
Unchanged: no real data, no code edits.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
