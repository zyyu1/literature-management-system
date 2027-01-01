# File bus (D007-A52)

There are six one-writer files (A237 adds PM), each overwritten whole. Every window polls its inbox every 15 minutes. See [A52](../governance/D007_A52_FILE_BUS_POLLING.md).

| Window | Polls (inbox) | Writes (outbox) | Start prompt |
| --- | --- | --- | --- |
| PM (A237) | `bus/DESIGN_TO_PM.md` | `bus/PM_TO_DESIGN.md`, `pm/BACKLOG.md` | [PM](../windows/PM_WINDOW_START.md) |
| Design (+ Management, A211) | `bus/PM_TO_DESIGN.md`, `bus/EXECUTION_TO_QA.md`, `bus/QA_TO_DESIGN.md` | `bus/MANAGEMENT_TO_EXECUTION.md` (`from=DESIGN`), `bus/DESIGN_TO_PM.md` | [DESIGN](../windows/DESIGN_WINDOW_START.md) |
| ~~Management~~ | retired 2026-12-09 ([A211](../governance/D007_A211_DESIGN_ABSORBS_MANAGEMENT.md)) | — | — |
| Execution | `bus/MANAGEMENT_TO_EXECUTION.md` (`to=EXECUTION`) | `bus/EXECUTION_TO_QA.md` | [EXECUTION](../windows/EXECUTION_WINDOW_START.md) |
| QA | `bus/MANAGEMENT_TO_EXECUTION.md` (`to=QA`, A205 R6) | `bus/QA_TO_DESIGN.md` | [QA](../windows/QA_WINDOW_START.md)（2027-01-01 起由每次全新的 Dot Sol Extra High 承接，不轮询，[A241 §4](../governance/D007_A241_CLAUDE_CLOUD_RESUME_AND_ROLES.md)） |


Worker windows follow the [A205 turn rules](../governance/D007_A205_WORKER_TURN_RULES.md): every turn ends `DONE`, `STOP` or `IDLE`, and there are no status-only turns.
