# D007-A120 — Sync-layer direction accepted (Q5–Q8); WP-SYNC-1 op-log core dispatched (DEC-63)

**Design ruling — 2026-11-29 Europe/Berlin.** Parent `main@142412f51c26dc6f62d837cca31291310c80737f`. Decided by the user's clickable choices.

## User decisions
**Q5–Q8** ([sync design §11](P0STORE2_SYNC_LAYER_DESIGN.md)):
- sync on save, on a timer, and manually;
- one app password per device;
- keep all history until GC exists;
- encryption comes later; the `enc` field is reserved.

**DEC-63 = A:** write and dispatch WP-SYNC-1.

## WP-SYNC-1
Spec: [WP-SYNC-1/DESIGN](../handoffs/WP-SYNC-1/DESIGN.md).
- A new package with synthetic, local-only data and no network.
- Covers op, segment and HEAD codecs, HLC, the per-note version graph, conflicts and resolve ops (keep or merge from any device), and convergence across 3 replicas under ≥ 200 seeded delivery orders.
- Tests S1-01…S1-07 and ≥ 10 mutants.
- Gates: G1 → G2 → G3 → G4 → G5 (merge with user approval).

Boundaries:
- No live request.
- G6/G7 are NOT_AUTHORIZED.
- PR #9 stays open as a record only.
- A70/A71 stay suspended.
- The frozen UI and PR #2/#4 stay untouched.
