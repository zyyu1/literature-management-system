# D007-A237 — Four-window setup: a PM (product manager) window is added

> **2027-01-01 修订：** QA 的承接方式和 Dot Astra High 的范围见 [A241 §4](D007_A241_CLAUDE_CLOUD_RESUME_AND_ROLES.md)。总线文件、写权限和流程不变。

**Design ruling — 2026-12-29 Europe/Berlin, at the user's request (DEC-160=A).**

## Windows and roles
| Window | Role | Writes (outbox) | Reads (inbox) |
|---|---|---|---|
| **PM** (new) | The user's main interface. Clarifies needs with the user, turns them into requirement briefs, relays decision requests to the user and records the user's answers, and writes ready-to-paste messages for the other windows. Reports progress in plain Chinese. | `docs/bus/PM_TO_DESIGN.md`, `docs/pm/BACKLOG.md` | `docs/bus/DESIGN_TO_PM.md`, plus STATUS, QA and Execution outboxes (read-only) |
| **Design** | Overall product design and architecture: specs (G1), gate rulings (G2/G3/G4), dispatch to Execution/QA (A211), merges after a user decision. | `docs/bus/MANAGEMENT_TO_EXECUTION.md`, `docs/bus/DESIGN_TO_PM.md`, A-files, STATUS | `docs/bus/PM_TO_DESIGN.md`, `EXECUTION_TO_QA.md`, `QA_TO_DESIGN.md` |
| **Execution** | Unchanged (A205/A210/A236). | `EXECUTION_TO_QA.md` | `MANAGEMENT_TO_EXECUTION.md` (`to=EXECUTION`) |
| **QA** | Unchanged (A205/A210/A236). | `QA_TO_DESIGN.md` | `MANAGEMENT_TO_EXECUTION.md` (`to=QA`) |

## Flow
1. **Requirements.** The user tells PM what they want. PM asks clarifying questions as clickable options, then writes a **requirement brief** in `PM_TO_DESIGN.md`: goal, user story, acceptance criteria, priority, constraints, and the user's own words quoted.
2. **Spec.** Design writes the spec. Where a choice belongs to the user, Design puts a **decision request** (DEC-id, question, options with a recommendation, consequences) in `DESIGN_TO_PM.md`.
3. **Decisions.** PM asks the user through clickable options and records the answer in `PM_TO_DESIGN.md`: the DEC-id, the chosen option, **the user's exact words**, and the time. Design treats a PM-recorded DEC as the user's decision.
4. **Build and test.** Design dispatches to Execution/QA as before. Only Design writes `MANAGEMENT_TO_EXECUTION.md`.
5. **Nudges.** When a worker window must be woken ("继续") or its effort changed (档位), Design notes it in `DESIGN_TO_PM.md`. PM gives the user a ready-to-paste message for that window.
6. **Merges and irreversible steps** need a PM-recorded DEC that names the PR and the exact SHA, or the user's direct word in the Design window.

## Rules for PM
- PM writes no code, specs or architecture decisions; makes no gate rulings, merges or dispatches; touches no real data or credentials.
- PM **never decides for the user** and never records a decision the user did not give.
- PM may write only its outbox, `docs/pm/BACKLOG.md` (the requirement list and priorities, in the user's words), and nothing else.
- The user may still talk to Design directly. Whichever window hears a decision records it.
- The A205 turn rules apply to PM: every turn ends `DONE`, `STOP` or `IDLE`. PM polls only when the user asks.
- PM runs as a cloud-environment session in the claude.ai Project `文献管理系统`, with no linked computer (A236).
