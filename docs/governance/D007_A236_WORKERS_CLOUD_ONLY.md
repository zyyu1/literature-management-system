# D007-A236 — Execution and QA must run in the cloud environment, not on a local computer (DEC-159=A)

> **2027-01-01 修订：** QA 不再开可见云窗，改由每次全新的 Dot Sol Extra High 承接。入场证据见 [A241](D007_A241_CLAUDE_CLOUD_RESUME_AND_ROLES.md)。Execution 的纯云要求不变。

**Design ruling — 2026-12-24 Europe/Berlin, at the user's request.**

**Problem.** The local Linux on the user's machines ran out of memory. The earlier worker sessions were bound to local computers (DESKTOP-M70S9LP and LAPTOP-0V5D036N), even though A210 assumed the cloud.

**Rule.**
- From FIX-1 (bus 168) on, the **Execution** and **QA** windows are new sessions in the claude.ai Project `文献管理系统`, started in the **cloud environment**: no linked computer and no device bridge.
- Each has the repo attached, and uses the A210 environment: Node v22.23.5, `tools/offline/run-offline.sh`, and Chrome in the same namespace.
- The old device-bound worker sessions are retired. They have no active scheduled tasks; Design checked on 2026-12-24.
- The dispatch file, the seq numbering, A205 and A211 are all unchanged.

The open dispatch is bus 168 (FIX-1, `to=EXECUTION`).
