# D007-A190 — UI-6 Amendment 1: WP-04 additive synthetic overlay intake (DEC-119=A)

**Design ruling — 2026-12-07 Europe/Berlin.**

Execution87 BLOCKED before writing code, see [evidence](https://github.com/zyyu1/literature-management-system/pull/21#issuecomment-7482584805). WP-04 only knows the frozen WP-02 catalog. The UI-5 overlay papers get `403 NOT_AVAILABLE`, while `XFAKE001` gets 200. This is a spec gap: A184 did not check WP-04's catalog against the UI-5 overlay. Execution was correct to STOP.

The user chose, by clickable choice, an **additive WP-04 option** (`extraPapers`, synthetic only, default identical behaviour). The alternative, no notes on overlay papers, was declined.

Design checked that no package test pins WP-04 blobs (`git grep` on the blob IDs of `src/model.mjs`, `src/server.mjs` and `src/export.mjs`: no hits). The packages that import WP-04 (UI-1 static test, UI-2, WP-SYNC-3, WP-SYNC-7) must keep passing.

[UI-6 DESIGN Amendment 1](../handoffs/UI-6/DESIGN.md) adds the U6-01 checks, one mutant and the audit rule. Execution restarts on the same branch.

**Lesson:** before authorizing composition across packages, check that each package's data-availability rules (catalog and overlays) agree, not only its blob pins.
