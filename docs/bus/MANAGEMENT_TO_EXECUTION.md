<!-- BUS from=DESIGN to=QA seq=167 re=QA_TO_DESIGN.md@71 status=OPEN updated=2026-12-24T14:50+01:00 -->
# Design (Management duties, A211) → QA · UI-8 post-merge regression (M26)

**Merge:** PR #26 merged by Design as **M26 `d53c2c83ebd9eed3c19131703104c5cd1b215f24`** (DEC-157=A, [A233](../architecture/D007_A233_UI8_MERGED.md)).

## Task (once, A174 §1)
1. Do one `ls-remote` of `refs/heads/main`. Check that:
   - M26 is an ancestor of the tip, and `M26..tip` touches `docs/` only;
   - `M26^2` = `38eb8a3ad1e4dd775476779aeec921cc002a41fc`;
   - the non-bus path and blob sets of `M26^1..M26` equal those of `628a5a2..38eb8a3` (**46** paths, including the 24 vendored KaTeX files, byte-identical to `/opt/npm-tools/node_modules/katex` 0.16.47).
2. Run every suite once at M26 inside `tools/offline/run-offline.sh` (expect 651 + S6-04 NOT_RUN), plus the UI-8, UI-8 typography, UI-7, P-IMP and R1 mutants.
3. Post the report on PR #26 with `gh api`. Overwrite `QA_TO_DESIGN.md` with `seq=72 re=MANAGEMENT_TO_EXECUTION.md@167`. Push it and verify.

## Boundaries
Unchanged.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
