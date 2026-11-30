# WP-SYNC-7 — Research Note HTTP routes on the sync layer (synthetic, local only) — spec (G1; DEC-90)

Authority: A152. Inputs:
- the WP-04-R1 route contract: `packages/wp-04-research-notes-r1/README.md` and `src/server.mjs`;
- WP-SYNC-3 `NoteService` and its four contract decisions (A131 §3);
- WP-SYNC-2 `SyncEngine`, and WP-SYNC-4 transport plus loopback fake;
- WP-SYNC-6 per-device credentials;
- **UI-AMEND-01** (A151): the status vocabulary, conflict behaviour and N-version resolve that the UI will need from this API.

Base: `main` at the Board113 commit. New branch `exec/WP-SYNC-7-notes-http`, new PR.

**Constraints**
- No network beyond 127.0.0.1. No real Nutstore, data or credentials. No UI.
- Node v22.23.5 built-ins only.
- **Zero changes to existing packages** — WP-04 stays as the historical model-only contract. Needing a change → STOP.
- Every test runs in WSL inside `run-offline.sh` (A135).

## 1. Goal
Expose the WP-04 Research Note HTTP contract with **`NoteService` as the backing store instead of the WP-04 in-memory model**. Add the routes UI-AMEND-01 needs:
- conflict display;
- resolve;
- sync status;
- sync now.

One server instance represents **one device**.

## 2. Scope (new package only: `packages/wp-sync-7-notes-http/`)
| Module | Responsibility |
| --- | --- |
| `src/server.mjs` | `createSyncedNoteServer({wp01Raw, wp02Raw, noteService, engine, …})`. It keeps WP-04's safety envelope by read-only import or a faithful re-implementation:<br>• 127.0.0.1, port 0 only;<br>• WP-01 sessions, CSRF, exact origin, Fetch Metadata;<br>• strict UTF-8 JSON with duplicate-key detection;<br>• closed schemas;<br>• request, response and header limits;<br>• neutral `403 NOT_AVAILABLE` for foreign or missing tuples;<br>• Workspace read-only;<br>• sanitized logs (time, method, route template, status, code only). |
| `src/routes.mjs` | The routes in §3. |
| `src/ledger.mjs` | Operation-id idempotency, keyed by principal + `operationId`:<br>• exact replay → the original result with `replayed:true`;<br>• the same id with a different fingerprint → `409 OPERATION_ID_REUSE`.<br>WP-04's UNKNOWN/quarantine machinery is **not carried over**: writes are local and synchronous, so the outcome is always definite. Document this in the README. |
| `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs` | Audit (named branch, count-neutral negatives; import rule `node:http` only in `src/server.mjs` and `support/`; no `net`/`dns`/`tls`/`https`/`child_process` in `src/`) and mutants. |
| `support/`, `test/*.test.mjs`, `README.md` | Harness, tests, docs. The README includes a **parity table**: every WP-04 route behaviour marked *kept*, *changed (why)* or *dropped (why)*. |

Docs: `docs/handoffs/WP-SYNC-7/QA_HANDOFF.md`.

## 3. Routes (`/api/v1`) — normative
| Route | Behaviour |
| --- | --- |
| `GET /health` | As in WP-04: `LOCAL_SYNTHETIC_ONLY`, `runId`, plus `syncBacked:true`. |
| `GET /papers/{t}/{l}/{k}/research-note` | Owner and Workspace can read.<br>• **Absent** → `{exists:false, runId}`, no ETag.<br>• **Single version** → `{exists:true, fields, revision, syncState, runId}` with a strong `ETag: "rev_<versionId>"`. `syncState` is `saved-local` while that note has unpushed ops, otherwise `synced`.<br>• **Conflict** → `200 {exists:true, conflict:true, fields(default), revision:null, versions:[{revision, kind, deviceLabel, thisDevice, hlc, fields\|null, readable}], runId}`, **no ETag**, versions in deterministic order.<br>• **Single unreadable head** → `{exists:true, fields:null, revision, readable:false}`. |
| `PUT …/research-note` | Owner only. The body is the WP-04 closed schema `{operationId, modelRunId, scope:"GLOBAL_PAPER", fields}`.<br>• Create requires `If-None-Match: *`; update requires exactly one strong `If-Match` equal to the current revision. Missing → 428; malformed → 400; stale → `412 STALE_RESOURCE_REVISION` with `currentRevision`; exists on create → `412 NOTE_EXISTS`.<br>• **Note in conflict → `409 NOTE_IN_CONFLICT`**, with no op created.<br>• Codec failures → WP-04's 422/413 codes.<br>• Success → `200`/`201` `{revision, syncState:"saved-local"}` and `engine.notifySave()`. It **never** reports `synced` or `durable` on the write response. |
| `POST …/research-note/resolve` | **New**, owner only, CSRF required. The body is `{operationId, modelRunId, basedOn:[revision…], keep:revision}` **or** `{…, basedOn, fields}`.<br>• `basedOn` must equal the current head set exactly. Otherwise → `412 CONFLICT_CHANGED` with the current versions (UI-AMEND-01.A8).<br>• No conflict → `409 NO_CONFLICT`.<br>• Keeping a delete head → `409 KEEP_DELETE_REFUSED` (LIM-SYNC1-1).<br>• Keeping an unreadable head → `409 KEEP_UNREADABLE_REFUSED`.<br>• Success → `200 {revision, syncState:"saved-local"}`. |
| `GET …/research-note/export` | Owner only, as WP-04. Absent → `409 NO_SAVED_NOTE`; conflict → `409 NOTE_IN_CONFLICT`; unreadable → `409 NOTE_UNREADABLE`. The bytes are identical to the WP-04 renderer for a single version. It never mutates anything. |
| `GET /sync/status` | Owner only. Returns:<br>• `{state}`, where `state` is one of `idle-synced`, `pending`, `syncing`, `offline`, `failed-retrying`, `auth-required` (UI-AMEND-01.A1);<br>• `pendingOps` (count);<br>• `conflicts` (count);<br>• `lastSyncedHlc` (or `null`).<br>It contains no secret, user name or path. |
| `POST /sync/now` | Owner only, CSRF. Calls `engine.syncNow({reason:"manual"})` (Q5 manual trigger) and returns `202 {accepted:true}` at once. Single-flight is inherited from the engine. |

Unchanged from WP-04:
- other methods → 405 with `Allow`;
- unknown routes → 404;
- a query string → `400 INVALID_QUERY`.

**No DELETE route** (it is not part of the frozen or amended UI).

## 4. Required tests
| Group | Cases |
| --- | --- |
| S7-01 envelope parity | Every kept WP-04 safety behaviour, one assertion each: bind and port, origin and Fetch Metadata, CSRF, strict JSON with duplicate keys, closed schema, limits, neutral 403, Workspace read-only, 405, 404, `INVALID_QUERY`, sanitized logs. |
| S7-02 single-device semantics | Create, update, `NOTE_EXISTS`, stale `If-Match`, 428/400 precondition forms, byte fidelity through HTTP, export bytes equal the WP-04 renderer, idempotent replay and `OPERATION_ID_REUSE`. |
| S7-03 two-device HTTP over sync | Two servers (devices A and B), each with its own engine, over WP-SYNC-4 HTTP to the WP-SYNC-4 loopback fake (per-device WP-SYNC-6 memory credentials).<br>• A writes; `syncState` is `saved-local`, then becomes `synced` after a sync.<br>• B reads the same fields and revision.<br>• Concurrent PUTs on A and B → both show `conflict:true` with identical versions and order.<br>• PUT → 409. Export → 409.<br>• Resolve on B with the wrong `basedOn` → 412.<br>• Resolve on A with the right one → convergence. |
| S7-04 concurrent resolve | A and B resolve at the same time → a new conflict on both → it can be resolved again. |
| S7-05 delete and unreadable heads | Seeded through `NoteService` or the engine directly, because HTTP has no delete route.<br>• A delete head shows `fields:null`; keeping it gives `409 KEEP_DELETE_REFUSED`.<br>• An unreadable head shows `readable:false`; keeping it is refused. |
| S7-06 sync routes | Status transitions: `pending` → `syncing` → `idle-synced`. A transport error gives `failed-retrying`. A revoked credential gives `auth-required`. Calling `/sync/now` twice coalesces. No secret in any response or log (decoded scan). |
| S7-07 convergence | **3 device servers, ≥ 100 seeds.** Random HTTP PUT and resolve sequences, plus syncs, with WP-SYNC-4 HTTP faults. After quiescence, every server returns identical GET bodies (ignoring `runId`) for every tuple. No accepted write is lost. Zero DELETE. |

**Mutants (≥ 12)**, for example:
- allow PUT in conflict;
- send an ETag in conflict;
- skip the `basedOn` check;
- report `synced` on the write response;
- keep a delete head;
- drop CSRF on resolve;
- drop CSRF on `/sync/now`;
- Workspace can resolve;
- an export of a conflict succeeds;
- a replay with a different body is accepted;
- leak the user name into `/sync/status`;
- non-deterministic version order.

## 5. Evidence and gates
First-pass G2 at the final exact HEAD, itemized per DEC-27, **all in WSL inside `run-offline.sh`**:
- the preflight, plus the probe before each group;
- syntax;
- the suite;
- the 10 upstream suites (WP-SYNC-6 with S6-04 NOT_RUN);
- the audit with negatives;
- the mutants;
- the S7-07 seed list;
- the parity table.

Then independent G3 (QA's own semantic file importing `src/` only, plus QA's own seeds), G4, and G5 with user approval.

**Not in this slice:** UI code; real persistence; live requests (a live run needs its own ACCESS DEC); a notes DELETE route; keep-delete. G6/G7 NOT_AUTHORIZED.

## Amendment 1 (A154, 2026-11-30) — supersedes the conflicting parts of §3 and §4
Raised by the Execution71 STOP, which was correct.

1. **`thisDevice` is per server.** Cross-device equality checks in S7-03, S7-04 and S7-07 compare GET bodies **ignoring `runId` and `thisDevice`**. Correctness of `thisDevice` is asserted separately: on each server, `thisDevice` is true exactly for the versions whose producing device is that server's own device, and false for all others.
2. **Conflict GET is a summary; version bodies are fetched one by one.** Five 48 KiB versions already exceed the 256 KiB response cap, so the conflict GET no longer carries field text:
   - `GET …/research-note` in conflict returns `200 {exists:true, conflict:true, revision:null, defaultRevision, versions:[{revision, kind, deviceLabel, thisDevice, hlc, readable, fieldDigests}], runId}`, with **no ETag** and no field text. `fieldDigests` maps each of the five field keys to the SHA-256 hex of the field's UTF-8 bytes; it is `null` for delete and unreadable versions. The order stays deterministic.
   - **New `GET …/research-note/versions/{revision}`.** Owner and Workspace may read it. It returns `{revision, kind, deviceLabel, thisDevice, hlc, readable, fields\|null}` with a strong ETag. A revision that is not a current head of that note gets `404 NOT_A_CURRENT_VERSION`; a foreign or missing tuple gets the neutral 403. One version is at most 48 KiB of fields plus metadata, so it always fits under the cap.
   - **Version limit.** A summary with more than **64** versions returns `409 CONFLICT_TOO_MANY_VERSIONS {count}`. Resolve stays possible through the versions route and `basedOn`. Tests cover 64 versions, which fits, and 65, which is refused.
   - Single-version and unreadable GETs are unchanged. Every response, including the summary, must stay within the WP-04 cap. That cap is not raised.
3. **New tests.**
   - **S7-08:** 5 devices × 48 KiB conflicting versions. The summary fits under the cap; each versions route response fits; the fetched fields are byte-identical to what was written; the digests match.
   - **S7-01** gains the versions route envelope cases.
   - **Mutants** gain: "summary includes field text"; "versions route serves a non-head revision"; "`thisDevice` true on two servers for one version".

## Amendment 2 (A155, 2026-11-30) — note-body response cap derived from the worst-case JSON escape
Raised by the Execution72 STOP, which was correct. A legal note body can serialize larger than 256 KiB:
- valid JSON must escape each U+0001 as the six bytes `\u0001`;
- three 16 KiB fields of U+0001 therefore take 294,912 bytes for the values alone;
- one version measured 295,121 bytes.

The same bound applies to the ordinary single-version note GET.

1. **Cap for note-body responses.** These responses get a **derived cap of 307,200 bytes (300 KiB)**:
   - `GET …/research-note` (single version and unreadable);
   - `GET …/research-note/versions/{revision}`;
   - the idempotent PUT and resolve replay bodies.

   The cap is **at most 6 bytes per stored field byte × 49,152 field bytes = 294,912**, plus metadata, which is bounded by the next rule. All other routes keep the WP-04 cap of 262,144. Only these named routes carry the derived cap; it is not a general increase.
2. **Metadata bounds.** `deviceLabel` is at most 64 UTF-16 code units, with control characters refused when the label is set. Revision, HLC and `runId` follow their existing formats. A test asserts that metadata stays under 12 KiB in the worst case.
3. **The conflict summary stays digest-based** (A154). It is still needed for N versions.
4. **New test S7-09: worst-case bodies.**
   - Cases: all fields U+0001 at the 16 KiB and 48 KiB limits; all `"` and `\`; mixed CJK and emoji.
   - Every case is delivered byte-identically on both routes and stays under 307,200.
   - A body forced past the cap by a test-only metadata injection is refused with `500 RESPONSE_TOO_LARGE`. No partial body is sent and no state changes.
5. **New mutants:**
   - "apply the 300 KiB cap to every route";
   - "no cap on the versions route".
6. **Recorded limitation LIM-WP04-RESP-1.** The historical WP-04 model-only package has the same latent issue. Under its own contract, an oversized confirmed response becomes UNKNOWN. WP-04 is not changed; it is superseded by WP-SYNC-7 for the synced app.
