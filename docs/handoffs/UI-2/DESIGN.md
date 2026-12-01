# UI-2 — wire the UI-1 conflict UI to the real WP-SYNC-7 server in a local multi-device dev sandbox — spec (G1; DEC-95)

Authority: A161. Inputs:
- UI-1 `packages/ui-01-note-conflict/` and WP-SYNC-7 `packages/wp-sync-7-notes-http/`, both merged (A160);
- WP-SYNC-1..6 on `main`;
- UI-AMEND-01 (A151).

Base: `main` at the Board122 commit. New branch `exec/UI-2-sandbox`, new PR.

**Constraints:**
- Loopback only: nothing leaves 127.0.0.1, no real Nutstore, no real data or credentials.
- Node v22.23.5 built-ins only. Zero dependencies.
- **Zero changes to existing packages**, including UI-1 and WP-SYNC-7; their modules are imported read-only. If a change is needed → STOP.
- The rest of Module 002 remains NOT AUTHORIZED, including the real note editor.

## 1. Why a gateway is needed
The WP-SYNC-7 envelope (from WP-01) demands four things a browser on `http://127.0.0.1` cannot supply:
- the exact Origin `https://app.wp01.invalid`;
- a `__Host-` Secure session cookie;
- a CSRF token;
- Fetch Metadata.

UI-2 therefore adds a **same-origin, loopback-only dev gateway per device**. It serves the UI files and forwards a whitelisted set of `/api/v1` calls to that device's WP-SYNC-7 server **in the same process**. The gateway builds the envelope itself, using the server's synthetic owner session from `server.control`.

The gateway is a **dev sandbox shim, not product authentication**. Its README must say so prominently.

## 2. Scope (new package only: `packages/ui-02-sandbox/`)
| Path | Responsibility |
| --- | --- |
| `src/gateway.mjs` | `createDeviceGateway({noteServer, staticRoots})`. It binds `127.0.0.1`, port 0 or a given port. Its own checks:<br>• the `Host` header must equal its exact `127.0.0.1:port` (DNS-rebinding guard);<br>• unsafe methods require `Origin` equal to its own origin **and** `Sec-Fetch-Site: same-origin`;<br>• a client-supplied `Cookie`, CSRF or `Origin` header is **never** forwarded;<br>• it forwards only the routes in §3, to its own in-process server address;<br>• bodies are capped as WP-SYNC-7 caps them;<br>• static files carry the strict CSP `default-src 'self'`, `nosniff` and no-store;<br>• logs hold only the route template and status. |
| `src/sandbox.mjs` | `startSandbox({devices: 2\|3, syncIntervalMs})` starts, in one process:<br>• one WP-SYNC-4 loopback fake WebDAV service;<br>• per device: a WP-SYNC-6 memory keychain enrolment, a WP-SYNC-4 transport, a WP-SYNC-2 engine on a **real timer** (default 5 s, Q5), a WP-SYNC-3 `NoteService`, a WP-SYNC-7 server and a gateway;<br>• fault switches: `offline(device, on)` and `revoke(device)` / `restore(device)`.<br>Clean shutdown on SIGINT. |
| `src/dev-actions.mjs` | **Dev-only** buttons, so the user can create situations without the unauthorized editor:<br>• "write edit A/B" to a chosen field, via the real PUT;<br>• "delete note" via `NoteService` (HTTP has no delete);<br>• "make unreadable version" (test-only injection);<br>• "go offline / online", "revoke / restore password".<br>They are exposed through gateway-only `POST /dev/*` routes, which require the same Origin and Fetch-Metadata checks. Each one is visibly labelled **DEV**. |
| `web/index.html`, `web/app.mjs` | The per-device page. It uses UI-1's real `api/client.mjs`, the models, i18n and custom elements **unchanged**, against the gateway:<br>• device header: name, URL and colour band, with a text label (not colour only);<br>• the sandbox fixture papers (XFAKE001–004) listed with `<lms-conflict-badge>`;<br>• note view: `<lms-sync-status>`, the five fields read-only, `<lms-conflict-banner>` and `<lms-conflict-dialog>` for the real resolve flow;<br>• a Sync now button (`POST /sync/now`);<br>• the DEV panel.<br>Refresh by polling `/sync/status` and the note GET every 2 s. No WebSocket. |
| `scripts/dev-sandbox.mjs` | The user's entry point. It prints one URL per device, opened as separate browser windows. |
| `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs` | The audit runs on the named branch, with count-neutral negatives. Import rules:<br>• `node:http` only in `src/gateway.mjs` and `support/`;<br>• no `net`, `dns`, `tls`, `https` or `child_process`;<br>• no external URLs.<br>Plus the mutation check. |
| `test/*.test.mjs`, `README.md` | Tests and the UX-R2 checklist. |

Docs: `docs/handoffs/UI-2/QA_HANDOFF.md`.

## 3. Forwarded API routes (whitelist)
- `GET /api/v1/health`
- `GET` and `PUT /api/v1/papers/{t}/{l}/{k}/research-note`
- `GET …/research-note/versions/{revision}`
- `POST …/research-note/resolve`
- `GET /api/v1/sync/status`
- `POST /api/v1/sync/now`

Anything else, including export, → `404` from the gateway itself.

## 4. Required tests (Node, WSL `run-offline.sh`)
| Group | Cases |
| --- | --- |
| U2-01 gateway security | Bind, and refusal of `0.0.0.0`. Foreign `Host` → 421. Cross-origin or missing `Origin` on unsafe methods → 403. Missing `Sec-Fetch-Site` → 403. Client `Cookie`/CSRF/`Origin` stripped (proven at the server). Non-whitelisted path → 404. Traversal and encoded separators refused. CSP and no-store on static files. Logs carry no token. |
| U2-02 end-to-end through gateways | 2 devices:<br>• A writes through the gateway; the status goes `saved-local`, then `synced` after a timer sync;<br>• B shows the note;<br>• A and B write concurrently, and both show the badge and the conflict summary;<br>• the UI-1 model loads the versions through the gateway;<br>• a resolve with a stale `basedOn` gets 412, and the UI-1 model handles it;<br>• the resolve succeeds, and both devices converge. |
| U2-03 dev actions | The delete, unreadable and offline/online actions behave as specified. Revoke leads to `auth-required`, then restore and resume. The dev routes enforce the gateway checks. |
| U2-04 lifecycle | `startSandbox` with 3 devices. SIGINT closes every server and timer, with no open handles. Ports never collide. |
| U2-05 page contract | Static checks: `web/` uses only UI-1 exports and i18n; no `innerHTML`; every control has a label; DEV controls are visibly marked. |

**Mutants (≥ 10).** Examples:
- forward the client cookie;
- skip the Host check;
- skip the Origin check;
- forward a non-whitelisted route;
- bind to `0.0.0.0`;
- forward to a non-loopback target;
- no CSP;
- timer disabled;
- dev route without checks;
- resolve without `basedOn`.

## 5. UX-R2 (user, before G4)
The user runs `node packages/ui-02-sandbox/scripts/dev-sandbox.mjs` in WSL and opens the device A and device B URLs side by side. The README checklist covers:
- writing on A, then seeing it on B after a sync;
- making a conflict, seeing the badge and banner on both, and resolving it on B;
- a concurrent resolve on both devices;
- offline, then back online;
- a revoked password giving Sign-in needed, then restore;
- delete and unreadable versions;
- desktop and phone widths.

## 6. Gates
G2 (Execution, WSL) → G3 (QA's own semantic and gateway file, plus mutants) → UX-R2 (user) → G4 → G5 with user approval.

**Not in this slice:** the note editor and the rest of Module 002; real auth; real persistence; live requests. G6/G7 NOT_AUTHORIZED.

## Amendment 1 (A162, 2026-12-01) — sandbox WebDAV and fixture papers
Raised by Execution77's STOP, which was correct on both points.

1. **The sandbox gets its own loopback WebDAV front.**
   - **Problem:** the WP-SYNC-4 `support/fake-nutstore-server.mjs` is **test support**. It asserts the A54/A59 egress precondition before it listens, so it only runs inside `run-offline.sh`, whose network namespace a normal browser cannot reach.
   - **New module:** UI-2 adds `src/sandbox-webdav.mjs`.
     - It is an HTTP front over WP-SYNC-2 `createMockNutstore`, a read-only `src` import, and keeps the Nutstore profile: no PUT ETag, `If-None-Match` ignored, sequential `If-Match`, MKCOL 409/405, and DELETE refused and counted.
     - It accepts per-device Basic auth with **sandbox-only synthetic secrets**, generated randomly at start and kept in the WP-SYNC-6 memory keychain. No secret is ever printed.
     - It binds **only 127.0.0.1**. Any other host is refused before `listen`. It never opens an outbound connection.
   - **Loopback check at start:** `startSandbox` asserts that every device transport `baseUrl` equals that loopback WebDAV URL. WP-SYNC-4's origin rule already allows only loopback http when `allowLoopbackHttp` is set. A non-loopback value is refused before any socket opens.
   - **Running it:**
     - The user's **manual** sandbox run (UX-R2) happens in normal WSL, outside the namespace, as the UI-1 demo did. By construction it only opens 127.0.0.1 sockets.
     - **All automated tests** (Execution and QA) still run inside `run-offline.sh`.
     - The README states this split.
   - **New tests in U2-01:**
     - the sandbox WebDAV refuses to bind `0.0.0.0` or `::`;
     - it keeps the profile rules;
     - a socket-level connection log shows only 127.0.0.1 peers during a full U2-02 run;
     - `startSandbox` refuses a non-loopback transport URL.
   - **New mutants:**
     - "sandbox WebDAV binds 0.0.0.0";
     - "transport URL not checked".
2. **Fixture papers.** The frozen WP-02 fixture gives the synthetic Owner exactly three available tuples:
   - `user/fakeLib01/XFAKE001`
   - `group/fakeLib02/XFAKE001`
   - `user/fakeLib01/XFAKE002`

   The sandbox list shows **these three** and nothing else. XFAKE003 and XFAKE004 are dropped. U2-02 uses at least two of these tuples, including the group one.
