<!-- BUS from=DESIGN to=EXECUTION seq=165 re=QA_TO_DESIGN.md@70 status=OPEN updated=2026-12-10T20:50+01:00 -->
# Design (Management duties, A211) → Execution · UI-8 fix round: Amendment 1 + Amendment 2 (supersedes bus 164)

**Basis:**
- [UI-8 DESIGN](../handoffs/UI-8/DESIGN.md) **Amendment 1** (QA70 P2-1..3: multi-paragraph comments, undo snapshot on block leave, linear inline scanning ≤ 150 ms);
- **Amendment 2** (typography settings T1–T5: presets 紧凑/标准/宽松 plus fine-tuning, persisted in `settings/typography.json`, with an API and a closed schema);
- [A229](../architecture/D007_A229_UI8_G3_PASS_FIX.md) and [A230](../architecture/D007_A230_UI8_TYPOGRAPHY.md).

## Task
- **If you already delivered Amendment 1** (`EXECUTION_TO_QA.md` seq 100): add **one more commit** for Amendment 2 on `exec/UI-8`, and report as seq 101 (`re=MANAGEMENT_TO_EXECUTION.md@165`).
- **Otherwise:** implement Amendments 1 and 2 over `96f2cea` (one or two commits), and report as seq 100 (`re=@165`).

**Tests and mutants:**
- per Amendment 1: one test and one mutant per item;
- per Amendment 2 T5: at least 4 mutants;
- the full G2 in `tools/offline/run-offline.sh`, including the browser computed-style checks;
- the scope audit against Base `628a5a2`; vendor files unchanged.

Post the DEC-27 report on PR #26, overwrite the outbox, push, and verify.

## Boundaries
- No merge, no real data, no connection to the user's computer.
- Allowed paths: D7 plus `r1-local-store/src/{store,api}.mjs` for the settings file and API only.

按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完写 PARTIAL 并推送。
