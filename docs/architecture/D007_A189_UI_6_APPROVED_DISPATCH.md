# D007-A189 — UI-6 (P3a) approved (DEC-118=A) and dispatched

**Design ruling — 2026-12-07 Europe/Berlin.** By clickable choice, the user confirmed all delegated defaults D1–D6 of [UI-6 DESIGN](../handoffs/UI-6/DESIGN.md) and chose D7: math is shown as source in this slice, and rendering comes later after its own review. The A183 `▶` marker removal is folded in.

This authorizes the **P3a slice only**: Literature Detail and the Research Note editor, composing WP-04 R1 unchanged. P3b, P4–P6, P-IMP and the real-data step stay NOT AUTHORIZED.

**Dispatch:**
- Base **`a9f74db5d5db6f4702053556e8219dd8474443e9`**; branch `exec/UI-6-detail-notes`; host DESKTOP-M70S9LP, `run-offline.sh`, serial.
- U6-01…U6-08 and ≥ 8 mutants; a scope audit (UI-1/UI-2/WP/WP-SYNC/`tools/` unchanged; WP-03/WP-04 byte-identical; no Q4-12 change expected — if one is needed → STOP).
- A DEC-27 G2 report, then STOP.

**Check before dispatch:** no package outside `ui-04-projects-home` pins `ui-04-projects-home` files (`git grep`: none).

Bounds: loopback only; no live request; no real data or auth; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
