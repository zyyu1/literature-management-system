# D007-A136 — WP-SYNC-4 real WebDAV HTTP transport dispatched in parallel (DEC-76)

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@9909689`. Decided by the user's clickable choice. **Parallel to** WP-SYNC-3 G3 (Board94), which QA continues; Execution was idle.

## DEC-76 = A — WP-SYNC-4
Spec: [WP-SYNC-4/DESIGN](../handoffs/WP-SYNC-4/DESIGN.md). It adds the new package `packages/wp-sync-4-http-transport/`.

**Transport and parsing.**
- An **async** `createHttpTransport` with the four-method WP-SYNC-2 contract and no delete. This is needed because WP-SYNC-2's transport wraps the adapter synchronously and would not redact errors from rejected promises.
- A strict PROPFIND parser.

**Origin and path rules.** Only `https://dav.jianguoyun.com/dav/`, or loopback http in tests. Paths stay under the vault root. Redirects are not followed.

**Limits and secrets.** Timeouts and size caps apply. The secret never appears in any output.

**Credential store.** An in-memory credential store interface. The OS keychain backend is deferred.

**Test-only fake server.** An HTTP front over the WP-SYNC-2 `MockNutstore`.

**Tests and mutants.** Tests S4-01…S4-09, including 3 devices over HTTP for ≥ 50 seeds with faults; ≥ 12 mutants.

**Environment.** WSL2 + `run-offline.sh` (A135). Nothing leaves 127.0.0.1, and no real Nutstore request is made, even manually.

**Gates.** G1 → G2 → G3 → G4 → G5 (merge with user approval).

**Boundaries.**
- no live request;
- no real credentials or data;
- zero changes to existing packages;
- no files in `tools/offline/`;
- G6/G7 NOT_AUTHORIZED;
- PR #9 stays open as a record;
- A70/A71 suspended;
- PR #2/#4 and the frozen UI untouched.
