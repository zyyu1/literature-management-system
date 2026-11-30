# D007-A152 — WP-SYNC-7 Research Note HTTP routes on the sync layer dispatched (DEC-90)

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@eac83c2`. The user chose "把同步接到笔记的 HTTP 接口上（仍然离线）" (DEC-90).

Spec: [WP-SYNC-7/DESIGN](../handoffs/WP-SYNC-7/DESIGN.md). It adds a new package, `packages/wp-sync-7-notes-http/`.

**What the package provides**
- **WP-04 contract and safety envelope, now backed by `NoteService`.** One server is one device. The envelope covers:
  - loopback only;
  - sessions, CSRF and origin checks;
  - strict JSON;
  - limits;
  - neutral 403;
  - Workspace read-only.
- **Conflict-aware GET/PUT for UI-AMEND-01.** In a conflict, GET returns N versions with no ETag, and PUT returns 409. A write response says `syncState:"saved-local"` only.
- **New routes:**
  - `POST …/resolve`, with a `basedOn` head-set check that returns 412 if the heads have changed;
  - `GET /sync/status`, which uses the A1 states;
  - `POST /sync/now`, the manual trigger.
- **Operation ledger** for idempotent replay. WP-04's UNKNOWN and quarantine handling is dropped, because local writes are definite.

**Tests and evidence**
- Tests S7-01…S7-07, including two-device and three-device HTTP-over-sync runs with ≥ 100 fault seeds.
- At least 12 mutants.
- A README parity table that compares the package with WP-04.

**Environment:** WSL with `run-offline.sh` (A135).
**Gates:** G1 → G2 → G3 → G4 → G5.

**Boundaries**
- zero changes to existing packages;
- no live request, no real data;
- no UI code;
- G6/G7 NOT_AUTHORIZED;
- A70/A71 suspended;
- PR #2/#4 untouched;
- PR #9 stays OPEN.
