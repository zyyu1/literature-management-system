# WP-SYNC-3 — Research Notes on the sync layer (synthetic, local only) — spec (G1; DEC-73)

Authority: A130. Inputs:
- WP-04-R1 note contract: `packages/wp-04-research-notes-r1/README.md` — five-field schema, text rules, saved-version export.
- WP-SYNC-1 `packages/wp-sync-1-oplog-core/` (A124) and WP-SYNC-2 `packages/wp-sync-2-sync-cycle/` (A129).
- [Per-device model](../../architecture/P0STORE2_PER_DEVICE_MODEL.md) §7: keep both with marker, whole-note choice, resolve from any device.
- [Sync design](../../architecture/P0STORE2_SYNC_LAYER_DESIGN.md) §5–§7 and §11.

Base: `main` at the Board93 commit. New branch `exec/WP-SYNC-3-notes-bridge`, new PR.

**Constraints:**
- no network, no real Nutstore, no real data or credentials, no HTTP server, no UI;
- Node v22.23.5, built-in modules only; read-only relative imports from WP-02, WP-04, WP-SYNC-1 and WP-SYNC-2;
- **zero changes to any existing package**; if one is needed → STOP and report.

## 1. Goal
Replace WP-04's in-memory single-model note state with the sync engine, so a research note written on one simulated device appears on the others, and concurrent edits become a visible, resolvable conflict. The result is an in-process **note service**; the HTTP route layer and the UI come later.

## 2. Scope (new package only: `packages/wp-sync-3-notes-bridge/`)
| Module | Responsibility |
| --- | --- |
| `src/note-id.mjs` | Paper tuple `(ownerScope, libraryType, libraryId, itemKey)`, validated with WP-02 `catalog.mjs` regexes → `noteId = "rn:" + first 40 hex of sha256(canonicalJson(tuple))`. Deterministic, the same on every device, and matching WP-SYNC-1 `NOTE_ID_RE`. |
| `src/note-body.mjs` | Body codec `{schema:"lms.research-note.v1", paper:{ownerScope, libraryType, libraryId, itemKey}, fields:{five keys in WP-04 order}}`. Closed schema. The WP-04 text rules are applied **before** any op is created: exact five keys; string values; no lone surrogate; no U+0000; ≤ 16 KiB per field and ≤ 48 KiB total (UTF-8); values byte-identical (no normalisation). Each rule has its own reason code. A body received from another device that fails this codec is **not** rendered as a note: it is reported as an unreadable version (§3). |
| `src/note-service.mjs` | `NoteService` over one `SyncEngine` (§3). |
| `src/export.mjs` | Saved-version Markdown export, reusing WP-04 `buildResearchNoteMarkdown` and `exportFilename` by import (no copy); metadata comes from the WP-02 fixture catalog. |
| `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs` | Audit (branch `exec/WP-SYNC-3-notes-bridge`, count-neutral negatives) and mutants. |
| `test/*.test.mjs`, `README.md` | Tests and docs. |

Docs: `docs/handoffs/WP-SYNC-3/QA_HANDOFF.md`.

## 3. Note service (normative)
- **`read(tuple)`** returns one of:
  - `{exists:false}` (no note, or the only head is a delete with no conflict);
  - `{exists:true, fields, revision}`, where `revision` is the opaque current versionId;
  - `{exists:true, conflict:true, fields, revision:null, versions:[…]}`. In this case `fields` and the `default` version follow the WP-SYNC-1 default-head rule (an edit beats a delete). `versions` lists every head with: `versionId`; `kind` (`edit`/`create`/`resolve`/`delete`); its fields, or `null` for a delete; the producing `deviceId` and `hlc`; and `readable:false` for a body that fails the codec. The order is deterministic and identical on every device.
- **`write(tuple, fields, {create:true} | {ifRevision})`**, the WP-04 semantics mapped onto ops:
  - create needs no current note (absent or deleted), otherwise `NOTE_EXISTS`;
  - update needs `ifRevision` equal to the single current head, otherwise `STALE_REVISION` with `currentRevision`;
  - any write while the note is in conflict → `NOTE_IN_CONFLICT` (no op created);
  - invalid fields → their codec reason code (no op created);
  - success creates exactly one WP-SYNC-1 op and calls `engine.notifySave()` (Q5 on-save trigger); returns `{revision}`.
- **`resolve(tuple, {keep: versionId} | {fields})`**, from any device (§8 of the model): `keep` must name a current head (an unreadable or delete head may not be kept in this slice; keep-delete stays LIM-SYNC1-1); `fields` is a whole-note merge validated by the codec. Creates one resolve op; afterwards the note has one head.
- **`delete(tuple, {ifRevision})`** — creates a delete op on the current single head. A remote delete is a tombstone only; **no remote file is deleted** (LIM-P0S-4).
- **`conflicts()`** — all notes in conflict, deterministic order.
- **`export(tuple)`** — only for a single readable head; absent → `NO_SAVED_NOTE`; conflict → `NOTE_IN_CONFLICT`. Never writes or changes state.
- **`list()`** — all existing notes with tuple and revision.
- **Restart:** a new `NoteService` over a recovered engine (WP-SYNC-2 local store) shows the same state. No ledger, quarantine or fault controls are carried over from WP-04. Those belong to the later HTTP layer.

## 4. Required tests (minimum)
| Group | Cases |
| --- | --- |
| S3-01 note id | Deterministic across devices; distinct tuples give distinct ids (≥ 1000 random tuples, no collision); invalid tuple parts rejected; WP-02 fixture papers map to valid ids. |
| S3-02 body codec | Every WP-04 text rule incl. byte fidelity (TAB, CR, LF, Markdown, U+0001 kept); limits at exact boundary ±1; closed schema; malformed remote body → unreadable version, never a crash or a rendered note. |
| S3-03 local write/read | Create, update, `NOTE_EXISTS`, `STALE_REVISION`, delete, create after delete; one op per successful write; failed writes create no op. |
| S3-04 two-device sync | Device A writes → sync → device B reads identical fields and revision. |
| S3-05 conflict | Concurrent edits on A and B → after sync both devices show `conflict:true` with both versions, identical order and default; write refused with `NOTE_IN_CONFLICT`; export refused. |
| S3-06 resolve anywhere | Resolve on C by `keep` and by `fields` → after sync every device shows one head; concurrent resolves on two devices → a new conflict between both resolutions (WP-SYNC-1 rule), then resolvable. |
| S3-07 delete vs edit | Edit default; delete version listed with `fields:null`; keep-delete refused (LIM-SYNC1-1); no remote DELETE request. |
| S3-08 restart | Crash and restart (WP-SYNC-2 hooks) mid-sync → the same `read`/`list`/`conflicts` after recovery. |
| S3-09 export | Byte-identical to the WP-04 renderer for the same metadata and fields; refusals as in §3. |
| S3-10 convergence | **3 devices, ≥ 200 seeds**: random note writes, conflicts, resolves, deletes and syncs with WP-SYNC-2 faults on → after quiescence every device returns identical `list()`, `conflicts()` and `read()` for every tuple, and no accepted write is lost. |

**Mutants (≥ 10),** for example: a noteId from a non-canonical tuple; skip a text rule; normalise newlines; allow a write in conflict; render an unreadable body; non-deterministic version order; allow keep-delete; export a conflicted note; create an op on a failed write; skip `notifySave`.

## 5. Evidence and gates
First-pass G2 on the new PR at the final exact HEAD, itemized (DEC-27):
- diff limited to §2, with byte proof that every existing package is unchanged;
- syntax; the suite; WP-SYNC-1 60/60 and WP-SYNC-2 56/56; WP-01..04 run directly, **each with `--test-concurrency=1`**;
- the audit on the named branch with count-neutral negatives; the mutants; the S3-10 seed list;
- A59 offline interval.

Then independent G3, which **must include QA's own semantic file not importing the package's test-support helpers** (A127/A128 lesson), then G4, then G5 with user approval.

No live request, no real data. G6/G7 NOT_AUTHORIZED.
