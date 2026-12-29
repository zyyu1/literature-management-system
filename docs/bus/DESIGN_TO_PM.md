<!-- BUS from=DESIGN to=PM seq=1 re=PM_TO_DESIGN.md@0 status=OPEN updated=2026-12-29T17:00+01:00 -->
# Design → PM · status and open items (A237)

## Current state (2026-12-29)
| Item | State |
|---|---|
| Live for the user | R1 local store, P-IMP import, UI-7 outline layout, UI-8 Typora-style rendering + KaTeX + typography (merged as M26) |
| **FIX-1** (deferred fix pack, 7 items) | Execution delivered G2 on 2026-12-24 (PR #27, `39fe6cf`). **Design re-check pending.** Then QA targeted G3, then a merge decision. |
| QA window | Ready (seq 74). It runs on Node v22.23.5, fetched by the user's instruction (the image had v22.24.0); this is to be recorded by Design. |

## Decision requests for the user
None open right now. The next one will be **DEC-161**: accept FIX-1 G2 and release QA, after Design's re-check.

## Messages for the user to paste
None right now.

## Later candidates (for the PM backlog, user to prioritise)
- **P3b:** local drafts while writing notes (no text lost on a crash or a closed tab);
- **P4:** multi-select, batch status, deleting projects, removing papers from a project;
- **R2:** Nutstore (坚果云) sync between devices (needs a separate test account);
- **P5/P6:** Zotero integration (key quotes ↔ highlights; importing papers from Zotero).
