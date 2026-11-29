# D007-A125 — WP-SYNC-2 sync cycle dispatched (DEC-68)

**Design ruling — 2026-11-29 Europe/Berlin.** Parent `main@fe1a17a`. Decided by the user's clickable choice in the Design window.

## User decision
**DEC-68 = A:** after WP-SYNC-1 (A124, G5 VERIFIED), write and dispatch WP-SYNC-2 per [sync design §9](P0STORE2_SYNC_LAYER_DESIGN.md) item 2.

## WP-SYNC-2
Spec: [WP-SYNC-2/DESIGN](../handoffs/WP-SYNC-2/DESIGN.md).
- New package `packages/wp-sync-2-sync-cycle/`: transport interface without DELETE, a Nutstore-faithful in-memory mock (no PUT ETag, `If-None-Match` ignored, sequential `If-Match`, MKCOL parent rule, eventual visibility), a crash-surviving local store and the sync engine (bootstrap, push, pull, triggers on save / timer / manual, single-flight, 401 stop).
- Tests S2-01…S2-08 incl. crash recovery at every push/pull step and 3-device convergence over ≥ 200 seeds with fault injection; ≥ 12 mutants.
- Optional single additive method in WP-SYNC-1 `replica.mjs` for crash restore, existing lines unchanged.
- Lessons applied: upstream suites with `--test-concurrency=1` (A123 §2); audit on the named branch (A122 §2).
- Gates: G1 → G2 → G3 → G4 → G5 (merge with user approval).

Boundaries: no live request, no real data or credentials; G6/G7 NOT_AUTHORIZED; PR #9 stays open as a record; A70/A71 suspended; frozen UI and PR #2/#4 untouched.
