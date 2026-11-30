# D007-A130 — Overall status (2026-11-30) and WP-SYNC-3 notes bridge dispatch (DEC-73)

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@c644901`. Decided by the user's clickable choice in the Design window.

## 1. Overall status (reported to the user)
| Area | State |
| --- | --- |
| Done on main | Frozen UI; WP-01..04; P0-STORE probes → per-device route GO (A119); WP-SYNC-1 oplog core (A124); WP-SYNC-2 sync cycle (A129) |
| Open | Notes on the sync layer; real WebDAV transport and keychain; conflict UI (needs user unfreeze); R8 GC probe (live, needs approval); G6/G7 |
| Estimate | ≈ 50 % overall (≈ 40 % on 11-29 afternoon, before WP-SYNC-1/2) |

User housekeeping still open: revoke used app passwords; delete old run folders under `LMS-P0STORE`.

## 2. DEC-73 = A — WP-SYNC-3
Spec: [WP-SYNC-3/DESIGN](../handoffs/WP-SYNC-3/DESIGN.md). It adds a new package `packages/wp-sync-3-notes-bridge/` with no changes to existing packages:
- a deterministic noteId per paper tuple;
- a closed five-field body codec enforcing the WP-04 text rules;
- an in-process `NoteService` (read, write, resolve, delete, conflicts, export, list) over one `SyncEngine`, giving WP-04 create/update semantics on ops;
- conflicts visible with every version and resolvable from any device; keep-delete stays LIM-SYNC1-1;
- export reusing the WP-04 renderer.

Tests S3-01…S3-10, including 3-device convergence over ≥ 200 seeds with faults; ≥ 10 mutants.

Lessons applied:
- `--test-concurrency=1` on every suite (A123);
- the audit on the named branch (A122);
- an independent QA semantic file that does not import the package helpers (A127/A128).

Gates: G1 → G2 → G3 → G4 → G5 (merge with user approval). Boundaries: no live request, no real data or credentials, no HTTP server, no UI; G6/G7 NOT_AUTHORIZED; PR #9 stays open as a record; A70/A71 suspended; PR #2/#4 untouched.
