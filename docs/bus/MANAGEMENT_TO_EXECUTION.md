<!-- BUS from=DESIGN to=EXECUTION seq=164 re=QA_TO_DESIGN.md@70 status=OPEN updated=2026-12-10T20:45+01:00 -->
# Design (Management duties, A211) → Execution · UI-8 fix round (Amendment 1)

QA70 passed G3 at `96f2cea` with 3 P2 findings ([report](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7598000501)). The user wants them fixed ([A229](../architecture/D007_A229_UI8_G3_PASS_FIX.md)).

## Task
Add **one commit** on `exec/UI-8` over `96f2cea`, following [UI-8 DESIGN Amendment 1](../handoffs/UI-8/DESIGN.md) items 1–3:
1. A multi-paragraph `<!-- … -->` is one block, hidden in render, with the round-trip kept.
2. Leaving a block forces an undo snapshot.
3. Linear inline scanning: QA's pathological 16 KiB block renders in ≤ 150 ms, with unchanged output for normal input.

**Tests and mutants:** one test per item and one mutant each; the full G2 in `tools/offline/run-offline.sh`; the scope audit against Base `628a5a2`.

Post the DEC-27 report on PR #26. Overwrite `EXECUTION_TO_QA.md` with `seq=100 re=MANAGEMENT_TO_EXECUTION.md@164 status=STOP`, push, and verify.

## Boundaries
Unchanged. Vendor files must not change.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
