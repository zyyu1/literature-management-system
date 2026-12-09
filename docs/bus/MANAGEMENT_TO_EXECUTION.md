<!-- BUS from=DESIGN to=EXECUTION seq=154 re=QA_TO_DESIGN.md@64 status=OPEN updated=2026-12-09T18:25+01:00 -->
# Design (Management duties, A211) → Execution · P-IMP fix round (Amendment 2)

QA64 passed G3 at `33ae6d3` with 4 P2 findings ([report](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7559482649)). The user wants all of them fixed, plus two preview changes, before importing real notes ([A213](../architecture/D007_A213_P_IMP_G3_PASS_FIX_ROUND.md)).

## Task
Add **one commit** on `exec/P-IMP` over `33ae6d3`, following [P-IMP DESIGN Amendment 2](../handoffs/P-IMP/DESIGN.md) items 1–6:
1. Apostrophes inside unquoted tokens are plain characters (P1). The QA repro cases are now tests.
2. Inline-array items are kept verbatim (`007`).
3. `both` on a non-note field → 400, with zero writes.
4. The reading status in the conflict card is localized.
5. Error rows start **deselected**.
6. The project list creates **only** the projects referenced by selected, valid notes; the others are shown as `未使用，不创建`.

**Tests and mutants:**
- one test per item;
- mutants for items 1, 3, 5 and 6;
- the full G2 in `tools/offline/run-offline.sh`;
- the scope audit, counting paths against Base `44581ee`, with allowed paths D13 plus the gateway (Amendment 1).

Post the DEC-27 report on PR #24. Overwrite `EXECUTION_TO_QA.md` with `seq=96 re=MANAGEMENT_TO_EXECUTION.md@154 status=STOP`, push, and verify.

## Boundaries
Unchanged: no merge, no real data, no connection to the user's computer.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
