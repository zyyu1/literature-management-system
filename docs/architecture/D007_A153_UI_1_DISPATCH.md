# D007-A153 — UI-1 first UI implementation slice (note conflict UI) authorized and dispatched (DEC-91)

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@20ed4ad`. The user asked in the Design window to "开始做这个冲突界面的实现切片" and answered three clickable questions:
- plain HTML and native JS modules, with zero dependencies;
- the logic layer tested offline, and the UI reviewed by hand by the user;
- work starts now, in parallel with WP-SYNC-7, against a fake API.

## DEC-91 — implementation authorization (narrow)
This is the **first authorized UI code** of Module 002. It covers **only** the UI-AMEND-01 conflict pieces:
- the sync status label;
- the conflict banner;
- the conflict badge on the paper row or card;
- the per-field conflict dialog with resolve;
- a demo host page with a fake API;
- a loopback-only demo server.

**Everything else in Module 002 stays NOT AUTHORIZED.**

Spec: [UI-1/DESIGN](../handoffs/UI-1/DESIGN.md). Tests U1-01…U1-09 and ≥ 12 mutants; WSL namespace. A new **UX-R gate**: the user reviews the demo by hand, before G4. Wiring to the real WP-SYNC-7 server is a later slice (UI-2).

**Boundaries:**
- zero changes to existing packages;
- no external URLs or dependencies;
- no live request and no real data;
- G6/G7 NOT_AUTHORIZED;
- A70/A71 suspended;
- PR #2/#4 untouched;
- PR #9 stays OPEN.
