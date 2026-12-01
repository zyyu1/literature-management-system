# D007-A162 — UI-2 amendment 1: sandbox-owned loopback WebDAV; the three fixture papers

**Design ruling — 2026-12-01 Europe/Berlin.** Observed parent `main@3ae9e2f` (Execution77 STOP). This correction implements DEC-95. No new user decision is needed.

## 1. Execution77 STOP — correct on both points
1. **The WP-SYNC-4 fake WebDAV cannot start outside the namespace.** It is test support. In plain WSL it asserts the egress precondition and refuses with `EGRESS_PRECONDITION_FAILED: LINUX_INTERFACE_SET`. Inside the wrapper it binds in a separate network namespace (`net:[4026532220]`, `lo` only), which a normal browser cannot reach. Design confirmed that the guard lives only in `support/` modules (WP-01, WP-03, WP-04 and WP-SYNC-4 support), not in any `src/` server.
2. **XFAKE003 and XFAKE004 are not available to the synthetic Owner.** The frozen WP-02 fixture gives three owner tuples, and the other two returned `403 NOT_AVAILABLE`.

Both points are Design omissions in A161.

## 2. Ruling
The details are in [UI-2 DESIGN, amendment 1](../handoffs/UI-2/DESIGN.md).

**Loopback WebDAV**
- UI-2 adds its own **loopback-only WebDAV front** over the WP-SYNC-2 `MockNutstore` (`src/sandbox-webdav.mjs`):
  - it binds only to 127.0.0.1;
  - its synthetic per-device secrets are random and never printed;
  - it accepts no DELETE.
- `startSandbox` checks that every transport URL is that loopback URL.

**Where things run**
- The user's manual UX-R2 run stays outside the namespace, as the UI-1 demo did. By construction it only opens 127.0.0.1 sockets.
- Every automated test stays inside `run-offline.sh`.
- New tests check the bind, the profile and the peer log. New mutants cover the same points.

**Paper list**
- The sandbox shows the three fixture papers `user/fakeLib01/XFAKE001`, `group/fakeLib02/XFAKE001` and `user/fakeLib01/XFAKE002`.

**No change to existing packages.** No guard is bypassed in any test.

## 3. Re-dispatch
Execution starts UI-2 again on the Board123 commit as Base, with scope and gates unchanged.
