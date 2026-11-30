# D007-A161 — UI-2 multi-device dev sandbox wiring UI-1 to WP-SYNC-7 dispatched (DEC-95)

**Design ruling — 2026-11-30 Europe/Berlin.** Parent `main@a1ebae9`. The user chose "UI-2：界面接到真实 WP-SYNC-7" (DEC-95).

**Finding.** A browser on `http://127.0.0.1` cannot meet the WP-SYNC-7/WP-01 envelope: the exact Origin `https://app.wp01.invalid`, a `__Host-` Secure cookie, CSRF and Fetch Metadata.

**Design.** Each device gets a **same-origin, loopback-only dev gateway** in the same process.
- It serves the UI and forwards whitelisted `/api/v1` calls.
- It builds the envelope from the synthetic owner session in `server.control`.
- It enforces its own Host, Origin and Fetch-Metadata checks.
- It never forwards client cookies or CSRF tokens.

It is documented as a **dev shim, not product auth**.

**Spec:** [UI-2/DESIGN](../handoffs/UI-2/DESIGN.md), new package `packages/ui-02-sandbox/`.
- **Sandbox:** a fake WebDAV, plus per device a keychain, transport, engine (real 5 s timer), `NoteService`, WP-SYNC-7 server and gateway.
- **Pages:** one per device, built from UI-1's components and client, unchanged.
- **DEV panel:** clearly marked actions to create edits, deletes, unreadable versions, offline and revoke, because the real editor is still not authorized.
- **Checks:** tests U2-01…U2-05 and ≥ 10 mutants; the user's UX-R2 runs the sandbox with two browser windows.

**Boundaries:** zero changes to existing packages; loopback only; no live request; no real data or auth; the rest of Module 002 is still NOT AUTHORIZED; G6/G7 NOT_AUTHORIZED.
