<!-- BUS from=DESIGN to=EXECUTION seq=157 re=QA_TO_DESIGN.md@66 status=OPEN updated=2026-12-09T19:45+01:00 -->
# Design (Management duties, A211) → Execution · UI-7

**Slice:** UI-7 covers:
- the detail-page outline layout (one section at a time, full-height editor);
- the local chrome in the top bar;
- body-colored links without underline;
- the new local note fields `keyQuotes` (核心英文原文) and `other` (其他);
- import mapping v2 with `mappingVersion` re-plan;
- input quote stripping.

**Spec:** [`docs/handoffs/UI-7/DESIGN.md`](../handoffs/UI-7/DESIGN.md) D1–D8, approved (DEC-148=A, [A219](../architecture/D007_A219_UI7_UI8_APPROVED.md)). Environment: A210.

## Task
1. **dispatchStart / Base** = `aba74397b437c215eeb89de8e1027cb79aaf19de`, which contains M24 (P-IMP). Create branch `exec/UI-7`.
2. **Before the first commit:** pins (the base blobs of every file you will touch, `git grep`ed across all tests) and the caller audit of the changed note intent. Both go into the G2 report.
3. Implement D1–D6 within the D8 allowed paths. Use synthetic fixtures only; at least 6 mutants, each killed by its intended assertion (D7 list).
4. Run the full G2 inside `tools/offline/run-offline.sh`: every suite, mutants, the scope audit, and the D7 browser end-to-end.
5. Count paths with `git diff --name-only <Base> HEAD`. Open a Draft PR with `gh api` and post the DEC-27 report.
6. Overwrite `EXECUTION_TO_QA.md` with `seq=97 re=MANAGEMENT_TO_EXECUTION.md@157 status=STOP`. Push it and verify it is on `origin/main`.

## Boundaries
- No merge, no real data, no connection to the user's computer.
- UI-8 is **not** part of this slice: keep the UI-6 editor inside the new layout.
- WP-*, SYNC-* and UI-01 stay untouched.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
