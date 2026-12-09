# D007-A219 — UI-7 and UI-8 approved (DEC-148=A)

**Design — 2026-12-09 Europe/Berlin.** The user approved both specs. The order is UI-7 first, then UI-8.

**Dispatch timing:**
- UI-7 goes to Execution **after** QA has answered the M24 post-merge regression (bus 156). The single inbox file `MANAGEMENT_TO_EXECUTION.md` must not be overwritten before QA has read its dispatch.
- UI-8 is dispatched automatically after UI-7 G5. Each merge still requires an explicit user DEC.

**Process note (A211).** The dispatch file holds one dispatch at a time. Design dispatches to the next window only after the previous addressee has answered.
