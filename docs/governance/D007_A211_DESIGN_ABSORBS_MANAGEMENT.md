# D007-A211 — The Design window takes over Management's duties

**Design ruling — 2026-12-09 Europe/Berlin, at the user's request (DEC-143=A).**

## What changes
- **Management is retired.** The separate Management window is retired; the user stops its scheduled tasks. Its last message is `MANAGEMENT_TO_EXECUTION.md` seq 151 (IDLE).
- **The Design window (this session) now does both jobs:** Design (specs, gate rulings) and Management (dispatch, merge, progress record).
- **Writer of the dispatch file.** `docs/bus/MANAGEMENT_TO_EXECUTION.md` keeps its name and seq numbering so that the workers need no change. From seq 152 its writer is Design, with header `from=DESIGN to=EXECUTION|QA`.
- **`docs/DECISION_BOARD.md` is frozen at R155** with a pointer to this ruling. Decisions continue in the A-files, STATUS and the handoff log. There is no separate Board round anymore.
- **Workers are unchanged.** Execution and QA read `MANAGEMENT_TO_EXECUTION.md` by `to=` and seq (A205 R6, A210).

## Duties Design takes over (from the A52 Management prompt)
1. **Dispatch.** After a user approval, write the dispatch to `MANAGEMENT_TO_EXECUTION.md`. It contains `to=`, the exact Base/SHA, the allowed paths and the spec link, and it ends with the A205 line.
2. **Gate flow.** Execution's G2 report → Design re-check → user DEC → dispatch `to=QA` for G3 → QA report → Design ruling.
3. **Merge (G5).** Only after an explicit user DEC that names the PR and the exact SHA. Use
   `gh api -X PUT repos/zyyu1/literature-management-system/pulls/<n>/merge -f merge_method=merge -f sha=<exact>`
   so that the merge fails if the head moved. Then dispatch `to=QA` for the post-merge regression (A174 §1).
4. **Progress record** in STATUS and the A-files. There is no separate Management log.
5. **Stalled workers.** When a worker makes no progress for two polls, tell the user which window to prompt.

## Unchanged
All boundaries carry over:
- Design does not write production code and does not write QA verdicts.
- No merge, deploy or live request without user approval.
- G6/G7 are not authorized; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays open.
- Real data is never touched by any window except the user's own `~/lms-app`.
