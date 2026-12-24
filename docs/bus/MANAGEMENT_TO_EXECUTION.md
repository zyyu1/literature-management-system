<!-- BUS from=DESIGN to=EXECUTION seq=168 re=QA_TO_DESIGN.md@72 status=OPEN updated=2026-12-24T15:00+01:00 -->
# Design (Management duties, A211) → Execution · FIX-1 deferred fix pack

**Spec:** [`docs/handoffs/FIX-1/DESIGN.md`](../handoffs/FIX-1/DESIGN.md), items 1–7, approved (DEC-158=A, [A235](../architecture/D007_A235_FIX1_APPROVED.md)). Environment: A210.

## Task
1. **dispatchStart / Base** = `cb392988d595d0ca0557c028acc56ad7775169ed`. Create branch `exec/FIX-1`.
2. Before the first commit: pins and the caller audit, both in the report.
3. Implement items 1–7 within the allowed paths. Use synthetic data only; at least 7 mutants, one per item.
4. Run the full G2 inside `tools/offline/run-offline.sh`: every suite, all mutants, the scope audit, and every browser end-to-end. Item 4 includes the ≥ 5,000-string differential against the `96f2cea` renderer, plus the ≤ 150 ms bound.
5. Count paths against Base. Open a Draft PR with `gh api` and post the DEC-27 report.
6. Overwrite `EXECUTION_TO_QA.md` with `seq=101 re=MANAGEMENT_TO_EXECUTION.md@168 status=STOP`. Push it and verify.

## Boundaries
- No merge, no real data, no connection to the user's computer.
- Vendor files, WP-*, SYNC-* and UI-01 stay untouched.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
