# D007-A178 — UI-4 UX-R4 PASS with findings; Amendment 2 fix round before G4 (DEC-108=A)

**Design ruling — 2026-12-06 Europe/Berlin.**

**UX-R4 (user, 18:17–18:22).** The user ran `dev-home.mjs` at `21cb241` on DESKTOP-M70S9LP and reported: "最近更新, 创建时间, 升序降序无变化". The user then declared the review **passed** and asked for no further manual testing.

**Root cause (Design, cloud).** The sort code is correct. `GET /api/v1/projects?state=all` on the dev server returns the same `createdAt`/`updatedAt` (`2030-01-02T03:04:05.000Z`) for all three synthetic Projects. Every comparison is a tie, so the order falls back to Project id in both directions. This is a spec gap: the UI-4 overlay only required descriptions.

**DEC-108 = A.** One fix round with three items in [UI-4 DESIGN Amendment 2](../handoffs/UI-4/DESIGN.md):
- UI4-UX-001: distinct demo timestamps, a monotonic write clock, and reverse-order tests;
- UI4-QA-001: focus restoration;
- UI4-D-001: `共 N 篇文献`.

Then targeted G2 and G3, and Design screenshots of each sort order, then G4 and the G5 approval. No further user UX-R is needed.
