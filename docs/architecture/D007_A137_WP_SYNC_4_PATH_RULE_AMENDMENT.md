# D007-A137 — WP-SYNC-4 spec amendment 1: bootstrap `MKCOL /LMS` exception; re-dispatch

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@55fcc04` (Execution58). This is a correction that implements the already-made DEC-76 (A136); no new DEC is needed.

## 1. Execution58 STOP (correct)
- WSL preflight and probe passed.
- WP-SYNC-2 `#doBootstrap` first calls `#ensureCollection('/LMS')`, and the engine's own `#assertRequestPath` allows exactly `/LMS` (`sync-engine.mjs` lines 274–282 and 972–975, verified by Design).
- WP-SYNC-4 §3 confined every path to `/LMS/<vaultId>/`. Under that rule bootstrap is blocked at the first call.
- Execution's stub inside `run-offline.sh` showed `{"calls":[["MKCOL","/LMS"]],"rejected":"VAULT_PATH_OUTSIDE","HTTP_REQUESTS":0}`.
- No branch, PR or package change was made.

## 2. Finding (Design omission)
The A136 path rule did not account for the WP-SYNC-2 bootstrap parent.

## 3. Amendment
[WP-SYNC-4/DESIGN](../handoffs/WP-SYNC-4/DESIGN.md) §3:
- **Allowed:** exactly `MKCOL /LMS`, plus everything under the vault root.
- **Refused before any socket:**
  - any other method on `/LMS`;
  - `MKCOL /`;
  - another vault;
  - look-alike prefixes (`/LMSx`).

S4-03 covers the exception and its neighbours, plus one mutant ("allow any method on `/LMS`"). The engine is not changed.

## 4. Re-dispatch
Execution restarts WP-SYNC-4 on the Board100 commit as Base, with the same scope and gates as A136.
