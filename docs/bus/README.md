# File bus (D007-A52)

There are four one-writer files, each overwritten whole. Every window polls its inbox every 15 minutes. See [A52](../governance/D007_A52_FILE_BUS_POLLING.md).

| Window | Polls (inbox) | Writes (outbox) | Start prompt |
| --- | --- | --- | --- |
| Design (+ Management, A211) | `bus/EXECUTION_TO_QA.md`, `bus/QA_TO_DESIGN.md` | `bus/MANAGEMENT_TO_EXECUTION.md` (`from=DESIGN`) | [DESIGN](../windows/DESIGN_WINDOW_START.md) |
| ~~Management~~ | retired 2026-12-09 ([A211](../governance/D007_A211_DESIGN_ABSORBS_MANAGEMENT.md)) | — | — |
| Execution | `bus/MANAGEMENT_TO_EXECUTION.md` (`to=EXECUTION`) | `bus/EXECUTION_TO_QA.md` | [EXECUTION](../windows/EXECUTION_WINDOW_START.md) |
| QA | `bus/MANAGEMENT_TO_EXECUTION.md` (`to=QA`, A205 R6) | `bus/QA_TO_DESIGN.md` | [QA](../windows/QA_WINDOW_START.md) |


Worker windows follow the [A205 turn rules](../governance/D007_A205_WORKER_TURN_RULES.md): every turn ends `DONE`, `STOP` or `IDLE`, and there are no status-only turns.
