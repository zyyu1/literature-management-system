# WP-SYNC-4 — real WebDAV HTTP transport + credential store interface (tested only against a loopback fake) — spec (G1; DEC-76)

Authority: A136. Inputs:
- WP-SYNC-2 `packages/wp-sync-2-sync-cycle/src/transport.mjs` (the transport contract), `src/mock-nutstore.mjs` (the Nutstore profile) and `src/sync-engine.mjs` (it awaits every transport call);
- Nutstore facts from live runs 1–5 (A109, A113, A114, A118, A119);
- [sync design](../../architecture/P0STORE2_SYNC_LAYER_DESIGN.md) §8 and §11 (Q6: one app password per device);
- the PR #9 probe package `packages/p0store-nutstore-probe/` (not on `main`), which may be read as a reference for HTTP/PROPFIND handling. Anything ported is rewritten in the new package and credited in the README; nothing is imported from PR #9.

Base: `main` at the Board99 commit. New branch `exec/WP-SYNC-4-http-transport`, new PR.

**Test environment: WSL2 with `run-offline.sh` (A135).** Every test, server and mutant runs inside the namespace. **No request to any real Nutstore or other external host — not even in a manual check.** A live run needs a separate user DEC and G6.

## 1. Why a new transport
WP-SYNC-2's `createTransport` calls the adapter **synchronously**. With an async HTTP adapter it would:
- log `NaN` statuses;
- **not redact errors from rejected promises**.

WP-SYNC-4 therefore provides its own **async** transport with the same four-method contract. WP-SYNC-2 stays unchanged.

## 2. Scope (new package only: `packages/wp-sync-4-http-transport/`)
| Module | Responsibility |
| --- | --- |
| `src/http-transport.mjs` | `createHttpTransport({baseUrl, vaultRoot, credentials, deviceId, logger, limits, allowLoopbackHttp})` → a frozen object with exactly `propfind`, `get`, `put` and `mkcol`, all async. It passes WP-SYNC-2 `assertTransport` and has **no `delete`**. **The only module allowed to import `node:http` / `node:https`.** |
| `src/webdav-xml.mjs` | A minimal, strict PROPFIND `multistatus` parser: hrefs percent-decoded, collection vs file, `getetag`. Malformed or oversized XML → an error code. No external dependency, no entity expansion. |
| `src/credential-store.mjs` | `CredentialStore` interface `{get(deviceId), set(deviceId, secret), clear(deviceId)}`, a **memory** implementation and an adapter to WP-SYNC-2 `createCredentialSource`. It never writes a file. The OS-keychain backend comes in a later slice (it needs OS integration). |
| `support/fake-nutstore-server.mjs` | Test-only **HTTP front for WP-SYNC-2 `MockNutstore`**: 127.0.0.1, ephemeral port, Basic auth mapped to a device and its secret, Nutstore profile kept exactly. HTTP-level faults: reset, delay, 5xx, truncated body, oversized body, redirect. |
| `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs` | Audit on branch `exec/WP-SYNC-4-http-transport` with count-neutral negatives, plus an import rule: `node:http` / `node:https` only in `src/http-transport.mjs` and `support/`, and no `node:net`, `node:dns`, `node:tls` or `child_process` in `src/`. Mutants. |
| `test/*.test.mjs`, `README.md` | Tests and docs. |

Docs: `docs/handoffs/WP-SYNC-4/QA_HANDOFF.md`. **Zero changes to existing packages** (needed → STOP). **Never add files to `tools/offline/`** (A134).

## 3. Normative HTTP behaviour
**Origin rule.** `baseUrl` must be `https://dav.jianguoyun.com/dav/`, or, only when `allowLoopbackHttp:true`, `http://127.0.0.1:<port>/…`. Anything else is refused **at construction**, before any socket: another host or port, http to a non-loopback host, credentials in the URL, a query or a fragment.

**Path rule (amended by A137).** Every request path is under `vaultRoot` (`/LMS/<vaultId>/`), with exactly one bootstrap exception: **`MKCOL` of the parent collection `/LMS` itself**. WP-SYNC-2 `#doBootstrap` creates `/LMS` first, and its own `#assertRequestPath` allows exactly `/LMS`. No other method on `/LMS`, nothing else outside `vaultRoot`, and never `/`. Each segment is percent-encoded. These are refused before any socket:
- `..` or `.` segments;
- encoded `/` or `\`;
- NUL characters;
- absolute or protocol-relative URLs.

**Methods.** Only `PROPFIND` (`Depth: 0|1`, fixed XML body), `GET`, `PUT` and `MKCOL` are ever constructed.

**Headers.**
- `Authorization: Basic` is built from the device's user + secret at call time.
- `If-Match` and `If-None-Match` are passed through exactly as given.
- `User-Agent` is fixed.
- No cookies, no proxy, no `Expect`.

**Redirects.** 3xx is **not followed**; it is returned as error `HTTP_REDIRECT_REFUSED`.

**Results.** Each method returns the same shape as the mock: `{status, etag?, bytes?, entries?}`.
- The ETag comes from GET and PROPFIND. A PUT without an ETag is normal on Nutstore.
- A 401 throws WP-SYNC-2 `AuthRequiredError`.
- Network errors throw `TransportError` with codes `TIMEOUT`, `RESET`, `5XX` and `BODY_TOO_LARGE`, which the engine treats as transient.

**Limits.** These are configurable, with safe defaults:
- connect and total timeouts;
- maximum response bytes (segment size + margin);
- maximum PROPFIND bytes;
- maximum header bytes.

**Secrets.** The secret never appears in:
- return values;
- errors (including `cause` and the stack message);
- logs;
- audit records;
- URLs.

Errors are redacted. Log records hold method, path template, status and duration only.

## 4. Required tests (minimum)
| Group | Cases |
| --- | --- |
| S4-01 contract | `assertTransport` passes; exactly four async methods; no `delete`; result shapes equal the mock's for the same scenario. |
| S4-02 HTTP mapping | Methods, headers, Depth, conditional headers, percent-encoding of unicode/space/`#`/`%` names, status mapping, ETag forms (strong/weak/absent), PROPFIND parsing of Nutstore-like samples incl. encoded hrefs; malformed, oversized or entity-bearing XML is refused. |
| S4-03 security | Origin and https rule; path rule incl. the A137 exception (`MKCOL /LMS` allowed; `PROPFIND`/`GET`/`PUT` on `/LMS`, `MKCOL /`, `/LMS/other-vault/…` and `/LMSx` refused before any socket); no redirect follow; proxy env vars ignored; Basic header only to the allowed origin; secret absent from every output (decoded scan of logs, errors and records); no request ever leaves 127.0.0.1 in tests (server-side connection log). |
| S4-04 limits and faults | Timeout, reset, 5xx, truncated body, oversized body, slow headers → the right codes; no hang (every test bounded). |
| S4-05 fake fidelity | The fake server reproduces the §2 Nutstore profile over HTTP: no PUT ETag, `If-None-Match` ignored, stale `If-Match` 412, MKCOL 409/405, eventual visibility, DELETE → 405 and counted. |
| S4-06 end-to-end | WP-SYNC-2 `SyncEngine` × **3 devices** through `createHttpTransport` against one fake server: bootstrap, push, pull, conflict, resolve, crash/restart → identical state; **≥ 50 seeds** with HTTP-level faults on; zero DELETE. |
| S4-07 auth | 401 → `AUTH_REQUIRED`, no further requests until a new credential is set; a wrong user or a revoked secret behave alike. |
| S4-08 credential store | Per-device secrets; `clear` works; no file written (temp-dir scan); integrates with `createCredentialSource`. |
| S4-09 imports | `node:http`/`https` only where allowed; no `net`/`dns`/`tls`/`child_process` in `src/`. |

**Mutants (≥ 12)**, for example:
- follow a redirect;
- allow http to a non-loopback host;
- accept another host;
- skip path encoding;
- allow `..`;
- leak the secret in an error;
- drop `If-Match`;
- parse a weak ETag as strong;
- no response size cap;
- no timeout;
- retry after 401;
- add a `delete` method.

## 5. Evidence and gates
First-pass G2 at the final exact HEAD, itemized (DEC-27), **all in WSL inside `run-offline.sh`**:
- the preflight;
- the probe before each group;
- syntax;
- the suite;
- WP-01..04, WP-SYNC-1, WP-SYNC-2 and, if merged by then, WP-SYNC-3, each with `--test-concurrency=1`;
- the audit on the named branch with count-neutral negatives;
- the mutants;
- the S4-06 seed list;
- byte proof that existing packages are unchanged.

Then independent G3 (QA semantic file importing only `src/`), G4, and G5 with user approval.

**Not in this slice:**
- an OS keychain backend;
- any live request;
- UI;
- the app process that wires everything together.

G6/G7 NOT_AUTHORIZED.

## Amendment 1 (A137, 2026-11-30)
The §3 path rule now allows exactly `MKCOL /LMS` as the bootstrap exception. Reason: WP-SYNC-2 bootstraps by `MKCOL /LMS` before the vault root (Execution58 STOP, correct). S4-03 tests the exception and its neighbours. Add one mutant: "allow any method on `/LMS`".
