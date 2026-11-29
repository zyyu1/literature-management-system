# WP-SYNC-2 — sync cycle against a local Nutstore-faithful mock (synthetic, local only) — spec (G1; DEC-68)

Authority: A125. Design sources:
- [P0STORE2_SYNC_LAYER_DESIGN](../../architecture/P0STORE2_SYNC_LAYER_DESIGN.md) §1, §2, §4, §7, §8, §11 (Q5, Q6, Q7);
- [P0STORE2_PER_DEVICE_MODEL](../../architecture/P0STORE2_PER_DEVICE_MODEL.md);
- WP-SYNC-1 (merged at `4bc5ab3`, A124): `packages/wp-sync-1-oplog-core/`;
- Nutstore facts from runs 1–5 (A109, A113, A114, A118, A119).

Base: `main` at the Board88 commit. New branch `exec/WP-SYNC-2-sync-cycle`, new PR.

**Constraints:** no network, no real Nutstore, no real data, no real credentials, no UI, no real disk persistence (the "disk" is an in-memory object that survives a simulated crash). Node v22.23.5, built-in modules only; WP-SYNC-1 is imported by relative path. Everything async goes through injectable clock and scheduler so tests are deterministic.

## 1. Scope (new package only: `packages/wp-sync-2-sync-cycle/`)
| Module | Responsibility |
| --- | --- |
| `src/transport.mjs` | Transport interface the engine uses: `propfind(path, depth)`, `get(path)` → `{status, etag?, bytes?}`, `put(path, bytes, {ifMatch?, ifNoneMatch?})` → `{status, etag?}`, `mkcol(path)`. **No `delete` method exists** (LIM-P0S-4). Credentials come from an injected provider; they never appear in return values, errors or logs. |
| `src/mock-nutstore.mjs` | In-memory WebDAV mock with the **Nutstore profile** (§2) and fault hooks (§3). Records every request (method, path, conditional headers, status) for audit. |
| `src/local-store.mjs` | Device-local durable store (in-memory "disk" passed to a new engine after a crash). Holds: all own ops, built segments with state `built → uploaded → verified → listed`, own published HEAD, per-remote-device fetched segment names, remote HEAD ETag cache, `seen` vector. Each write is atomic per record. |
| `src/sync-engine.mjs` | `bootstrap()`, `push()`, `pull()`, `syncNow()`; trigger front-end (§4). Owns one WP-SYNC-1 `Replica`; restores it from the local store after a crash. |
| `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs` | Audit and mutants, same pattern as WP-SYNC-1 (branch `exec/WP-SYNC-2-sync-cycle`). |
| `test/*.test.mjs`, `README.md` | Tests and docs. |

Docs: `docs/handoffs/WP-SYNC-2/QA_HANDOFF.md`.

**WP-SYNC-1 change allowance (only if needed):** if the engine cannot restore a `Replica` after a crash with the existing API (for example, `lastSeq` of own ops), Execution may add **one additive method** in `packages/wp-sync-1-oplog-core/src/replica.mjs` (e.g. `restoreLocal(ops)`), with **zero changes to existing lines**, plus new tests in the WP-SYNC-1 package. Then WP-SYNC-1 must stay **58/58 + new tests** and mutants **14/14**. Any other change outside the new package → STOP and report.

## 2. Mock Nutstore profile (normative; matches live runs)
- MKCOL needs an existing parent, otherwise 409; MKCOL on an existing collection → 405.
- PUT returns **no ETag**; GET returns an ETag; HEAD-equivalent not needed.
- **`If-None-Match: *` is ignored** (a create may overwrite).
- `If-Match` is enforced for **sequential** requests (stale → 412). Concurrent conditional PUTs on the same path may both succeed (lost update) — the engine must never depend on this, because only one device writes its own subtree.
- **Eventual visibility:** a configurable delay (in mock ticks) during which PROPFIND and GET of another device's new files may return the old view.
- 401 when the credential provider returns a revoked credential.
- PROPFIND Depth 1 lists child names only.
- The mock **refuses DELETE** and counts any attempt as an audit failure.

## 3. Fault injection (mock hooks, seeded)
- **lost response:** the server applies a PUT but the client receives an error/timeout;
- **corrupted upload:** stored bytes differ from the sent bytes (truncate or flip);
- **transient 5xx / timeout** on any request;
- **crash points** in the engine: after segment PUT, after GET-back verify, before HEAD PUT, after HEAD PUT but before the local `listed` mark, in the middle of a pull (after some segments were ingested);
- **visibility delay** per device and per file.

## 4. Engine behaviour (normative)
**Bootstrap:** MKCOL chain `/LMS/`, `/LMS/<vaultId>/`, `devices/`, `devices/<id>/`, `ops/`; write `vault.json` (only if absent) and own `device.json` once. Idempotent. A 409 during push or pull re-runs bootstrap once.

**Push** (only own ops; one segment per push for all queued ops):
1. Segment name `seg-<firstSeq>-<rand>.json`. Because `If-None-Match: *` is ignored, GET the name first; anything but 404 → new name.
2. PUT; GET it back; compare sha256. Mismatch or lost response → treat as not uploaded, retry under a **new** name (the bad file stays as an orphan; no delete).
3. GET own `HEAD.json` (ETag), append the entry and the current `seen` vector, PUT with `If-Match` (first HEAD: absent → plain PUT). 412 → re-read and retry (only this device writes it).
4. Mark the segment `listed` in the local store.
- After a crash: segments in `built`/`uploaded`/`verified` are re-checked from step 1–3; a segment already listed in remote HEAD is just marked; a segment never listed is either re-verified and listed or replaced by a new name. **No op is lost, no seq reused.**

**Pull:**
1. PROPFIND `devices/`; for each other device GET `HEAD.json`; skip if the ETag equals the cached one.
2. Validate HEAD (WP-SYNC-1 `validateHead`); invalid → skip the device this cycle.
3. Fetch listed, not-yet-fetched segments **in seq order**; verify against HEAD and ingest through `Replica.ingestSegment`. A missing or mismatching segment stops that device for this cycle (later segments of that device wait); nothing partial is applied.
4. Update the `seen` vector and the ETag cache only after successful ingest.
- Files not listed in any HEAD (orphans, conflict copies) are ignored.

**Triggers (Q5):** on save (debounced), on a timer (injectable scheduler), and manual `syncNow()`. **Single-flight:** at most one cycle per device runs; triggers during a cycle coalesce into one follow-up cycle. Offline / transport failure → ops stay queued; retry with capped backoff.

**Auth (Q6):** 401 → state `AUTH_REQUIRED`, stop all cycles, no retry until `setCredentialProvider()` is called again. The credential is never stored in the local store, logs, errors or reports.

**Scope:** every request path is under `/LMS/<vaultId>/`; a device writes (PUT/MKCOL) only `vault.json` (once), `devices/` and `devices/<ownId>/…`.

## 5. Required tests (minimum)
| Group | Cases |
| --- | --- |
| S2-01 mock fidelity | Each §2 rule has a test: no PUT ETag, GET ETag, `If-None-Match` ignored, stale `If-Match` 412, MKCOL 409/405, visibility delay, DELETE refused. |
| S2-02 bootstrap | Empty vault → layout; second run idempotent; 409 recovery re-runs bootstrap once. |
| S2-03 push | Segment + HEAD; GET-back verify; corrupted upload → new name; name collision → new name; lost response → new name; self 412 → re-read and retry; `seen` written. |
| S2-04 pull | ETag skip; missing segment waits without partial state; hash mismatch; invalid HEAD skipped; visibility delay converges later; orphans ignored. |
| S2-05 crash recovery | Each §3 crash point → new engine from the same local store → no op lost, no seq reused, no duplicate listing, convergence after recovery. |
| S2-06 multi-device convergence | **3 devices, ≥ 200 seeds**: random edits, conflicts, resolves from any device, delete-vs-edit, triggers, and all §3 faults. After quiescence (faults off, every device syncs twice): identical `state()` everywhere, every op present, conflicts retained, and the write audit shows each device wrote only its own subtree (plus bootstrap files). Report the seed list; any failing seed is reproducible. |
| S2-07 triggers | Save/timer/manual coalesce; single-flight; offline queue and backoff; nothing runs after `stop()`. |
| S2-08 auth and security | 401 → `AUTH_REQUIRED` and no further requests; credential string absent from the store, logs, errors and request records; all paths under `/LMS/<vaultId>/`; **zero DELETE requests**; no `net/http/https/dns` import. |

**Mutants (≥ 12),** for example: skip GET-back verify; reuse a name after corruption; write HEAD before verify; trust `If-None-Match`; apply a segment past a missing one; update the ETag cache before ingest; drop the crash-recovery re-check; reuse a seq after restart; write into another device's subtree; issue a DELETE for an orphan; retry after 401; run two cycles concurrently.

## 6. Evidence and gates
First-pass G2 on the new PR at the final exact HEAD, itemized per DEC-27:
- the diff limited to §1 (plus the optional additive WP-SYNC-1 method), byte proof for everything else;
- syntax, the package suite, **WP-SYNC-1 58/58 (+ new tests if any)**, the upstream WP-01..04 suites run directly **with `--test-concurrency=1`** (A103 carry rule if the host guard times out), the audit with a count-neutral negative **on the named branch**, the mutants;
- the S2-06 seed list and summary;
- an A59 offline interval.

Then independent targeted G3, Design G4, and G5 merge with the user's approval.

No live request, no real data. G6/G7 NOT_AUTHORIZED.
