# D007-A146 — WP-SYNC-6 OS keychain + per-device app passwords dispatched (DEC-84, DEC-85)

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@d57bcd7`. Both decisions were made by the user's clickable choice. The sync milestone is complete (A145).

## DEC-84 = A — WP-SYNC-6
Spec: [WP-SYNC-6/DESIGN](../handoffs/WP-SYNC-6/DESIGN.md). Contents of the new package `packages/wp-sync-6-keychain/`:
- **Targets:** production targets `LMS/<vault>/<device>` are strictly separated from test targets `LMS-TEST/<run>/<device>`.
- **Keychain:** an async keychain interface with a memory backend.
- **Windows backend:**
  - It talks to Windows Credential Manager through a fixed PowerShell P/Invoke script.
  - The secret travels on stdin only: never in argv, the environment, files or logs.
  - Timeouts and output caps apply.
- **Q6 flow:** enroll, open, rotate and forget, one app password per device.
- **Integration test:** two engines over the WP-SYNC-4 loopback fake. Revoking and rotating one device's password affects only that device.

## DEC-85 = A — Windows-native keychain group without network isolation
The S6-04 group may run on native Windows without the A59 interval. This is limited to the keychain group. The basis:
- the package has no network imports (enforced by audit);
- only synthetic secrets are used, under `LMS-TEST/`;
- cleanup is verified.

All other groups and upstream suites stay in the WSL namespace (A135).

## Boundaries
- no live request;
- no real credentials or data;
- zero changes to existing packages;
- G6/G7 NOT_AUTHORIZED;
- A70/A71 suspended;
- PR #2/#4 untouched;
- PR #9 stays open.
