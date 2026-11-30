# WP-SYNC-3 — research notes on the sync layer (synthetic, local only)

**Status: LOCAL_SYNTHETIC_ONLY, MEMORY_ONLY, FAKE_ONLY. Not production-suitable. Not a real API, not a
real Nutstore client and not a datastore.**

Authority: D007-A130 / DEC-73=A. Binding spec: `docs/handoffs/WP-SYNC-3/DESIGN.md` (G1). Immutable
Base: `6fc4a71a3a1b26d6bbae6af30f38fbc67cff867f`, branch `exec/WP-SYNC-3-notes-bridge`.

This package replaces WP-04's in-memory single-model note state with the WP-SYNC-1/WP-SYNC-2 version
graph and sync cycle: a research note written on one simulated device appears on the others, and
concurrent edits become a visible, resolvable conflict. The result is an in-process **note service**.
There is **no network, no real Nutstore, no real data or credentials, no HTTP server, no UI and no
disk persistence**; Node built-ins only; every existing package is imported read-only by relative path
and is byte-identical to the Base.

## Modules

| Path | Responsibility |
| --- | --- |
| `src/note-id.mjs` | Deterministic note id for the canonical paper tuple `(ownerScope, libraryType, libraryId, itemKey)`: `noteId = "rn:" + first 40 hex of sha256(canonicalJson(tuple))`. Tuple parts are validated with the WP-02 `catalog.mjs` rules (`LIBRARY_TYPES`, `LIBRARY_ID_RE`, `ITEM_KEY_RE`); the result matches the WP-SYNC-1 `NOTE_ID_RE`. |
| `src/note-body.mjs` | Closed body codec `{schema:"lms.research-note.v1", paper:{…}, fields:{five WP-04 keys}}` with every WP-04 text rule enforced before an op exists. Each rule has its own reason code; an undecodable body received from another device becomes an unreadable version. |
| `src/note-service.mjs` | `NoteService` over one WP-SYNC-2 `SyncEngine`: `read`, `write`, `resolve`, `delete`, `conflicts`, `list`, `export`. Stateless: a new service over a recovered engine shows the same state. No WP-04 ledger, quarantine or fault controls. |
| `src/export.mjs` | Saved-version Markdown export. `buildResearchNoteMarkdown` and `exportFilename` are imported from WP-04 (never copied); metadata comes from the frozen WP-02 fixture catalog. |
| `scripts/verify-candidate-scope.mjs` | Read-only candidate audit (branch, Base ancestry, byte-identical Base, closed addition list, no dependencies, no network imports, `--negative` self-checks). |
| `scripts/mutation-check.mjs` | 18 named mutants against scratch copies outside the repository. |
| `support/notes.mjs` | Deterministic test support: note tuples/fields, service wiring, dedicated-code assertions, canonical service snapshots, sync/quiesce helpers and restart wiring. Not a test file. |
| `test/s3-01…s3-10` | The DESIGN §4 suite. |

`support/notes.mjs` imports the WP-SYNC-2 test-support world (`makeWorld`, manual scheduler, crash
hooks) read-only by relative path; nothing in it modifies that package.

## Note id

* `noteIdFor(tuple)` accepts `[ownerScope, libraryType, libraryId, itemKey]` or the equivalent closed
  object; array/object form and key order do not change the bytes. The tuple is canonicalised with the
  WP-SYNC-1 canonical JSON (sorted keys, no whitespace, UTF-8) and hashed with SHA-256.
* The id is pure: no clock, random source, device id or fixture membership. The same tuple gives the
  same id on every device and in every process.
* `ownerScope` uses the WP-01 principal id shape `/^[a-z][a-z0-9_]{0,63}$/` (WP-02 has no owner rule of
  its own, and the frozen fixture uses the owner id verbatim). `libraryType`, `libraryId` and `itemKey`
  use the WP-02 regexes.
* Pinned example: `owner_synth_001/user/fakeLib01/XFAKE001` →
  `rn:fc4676cc8a5e52188a8c17e5cf7e7f024a079e87`.
* Invalid tuple codes: `TUPLE_NOT_OBJECT`, `TUPLE_ARITY`, `TUPLE_PART_TYPE`, `TUPLE_UNKNOWN_PART`,
  `TUPLE_MISSING_PART`, `TUPLE_OWNER_SCOPE_INVALID`, `TUPLE_LIBRARY_TYPE_INVALID`,
  `TUPLE_LIBRARY_ID_INVALID`, `TUPLE_ITEM_KEY_INVALID`, `NOTE_ID_INVALID`.

## Body codec

```
{ schema: "lms.research-note.v1",
  paper:  { ownerScope, libraryType, libraryId, itemKey },
  fields: { researchQuestion, argumentsAndContent, theoriesAndMethods,
            contributionsAndInnovations, limitations } }
```

The object is closed at all three levels. The five text rules are enforced before any op is created:
exactly the five WP-04 keys in the frozen order; string values (empty allowed); no lone surrogate; no
U+0000; ≤ 16 KiB UTF-8 per field and ≤ 48 KiB UTF-8 for the five together; values stored
**byte-identically** — no Unicode normalisation, trimming, newline conversion, tab expansion or HTML
conversion (TAB, CR, LF, Markdown characters and `U+0001` are preserved; `U+0001` is accepted).

| Rule | Code |
| --- | --- |
| body/paper/fields shape | `NOTE_BODY_NOT_OBJECT`, `NOTE_BODY_UNKNOWN_KEY`, `NOTE_BODY_MISSING_KEY`, `NOTE_SCHEMA_INVALID`, `NOTE_PAPER_INVALID`, `NOTE_FIELDS_NOT_OBJECT` |
| exact five keys | `NOTE_UNKNOWN_FIELD`, `NOTE_MISSING_FIELD` |
| string values | `NOTE_FIELD_NOT_STRING` |
| no U+0000 | `NOTE_TEXT_NUL` |
| no lone surrogate | `NOTE_TEXT_LONE_SURROGATE` |
| ≤ 16 KiB per field | `NOTE_FIELD_TOO_LARGE` |
| ≤ 48 KiB total | `NOTE_TEXT_TOO_LARGE` |

`decodeBodyOrUnreadable(body)` never throws for a bad body; the NoteService uses it so a malformed
body from another device is reported as an **unreadable version** and is never rendered.

## Note service (DESIGN §3)

`read(tuple)` is exactly one of:

* `{exists:false}` — no note, or the only head is a delete (no conflict);
* `{exists:true, fields, revision}` — one readable head;
* `{exists:true, conflict:true, fields, revision:null, versions:[…]}` — every head, in the
  deterministic WP-SYNC-1 `(hlc, deviceId, seq)` order. Each version is
  `{versionId, kind, fields, deviceId, hlc, readable}`; a delete has `fields:null` and
  `readable:false`; `fields` on the read result are the **WP-SYNC-1 default head's** fields (an edit
  beats a delete).

`write(tuple, fields, {create:true} | {ifRevision})`: create needs no current note (absent *or
deleted*), otherwise `NOTE_EXISTS`; an update needs `ifRevision` equal to the single current head,
otherwise `STALE_REVISION` with `details.currentRevision` (`null` when there is no visible note); any
write while conflicted → `NOTE_IN_CONFLICT`; invalid fields → the codec code. Failures create no op
and do not call `notifySave()`. Success creates exactly one WP-SYNC-1 op, calls
`engine.notifySave()` (Q5 on-save trigger) and returns `{revision}` (the opId). Creating a note after
its delete resurrects it in one `edit` op whose parent is the tombstone.

`resolve(tuple, {keep:versionId} | {fields})` works from any device. `keep` must name a current head:
`KEEP_TARGET_NOT_HEAD` otherwise, `KEEP_DELETE_REFUSED` (LIM-SYNC1-1) for a delete head and
`KEEP_UNREADABLE_REFUSED` for a head whose body fails the codec. `fields` is a whole-note merge
validated by the codec. One resolve op names every current head, so afterwards there is one head;
two concurrent resolves are simply a new conflict (WP-SYNC-1 rule) that stays resolvable.
`NO_CONFLICT` / `NO_SAVED_NOTE` / `RESOLVE_CHOICE_INVALID` are the other refusals.

`delete(tuple, {ifRevision})` creates one delete op on the single current head (`STALE_REVISION` on a
mismatch). It is a **tombstone only**: no remote file is deleted (LIM-P0S-4) and the WP-SYNC-2
transport has no delete method at all.

`conflicts()` lists every note with more than one head, and `list()` lists every existing note, both in
a deterministic order (canonical tuple bytes, then noteId). `list()` entries are `{tuple, revision}`
(`revision:null` for a conflicted note); `conflicts()` entries are the conflict shape above plus
`tuple`. A note whose every version body is undecodable has no recoverable tuple (the noteId is a
one-way hash) and is listed with `tuple:null` rather than disappearing.

`export(tuple)` renders the single readable saved head through the WP-04 renderer: it returns
`{filename, markdown}` whose UTF-8 bytes are byte-identical to WP-04 for the same metadata and fields.
Refusals: `NO_SAVED_NOTE` (absent/deleted), `NOTE_IN_CONFLICT`, `NOTE_UNREADABLE` (single head whose
body fails the codec), `UNKNOWN_PAPER` (the frozen WP-02 catalog has no metadata). Export never calls
a mutating engine method, never dispatches an op and never triggers a save.

**Restart:** a new `NoteService` over a recovered engine (same WP-SYNC-2 local store) returns the same
`read`/`list`/`conflicts`; the service keeps no state of its own.

### Documented decisions beyond the literal §3 text

These are forced by the combination of "unreadable bodies are never rendered" and "metadata comes from
the WP-02 fixture catalog", and each has its own reason code:

* a single **unreadable** head is `{exists:true, fields:null, revision}` — the note is not rendered but
  is not hidden, and it cannot be exported (`NOTE_UNREADABLE`);
* export of a note whose paper is not in the frozen WP-02 catalog is refused with `UNKNOWN_PAPER`;
* `resolve` requires an actual conflict (`NO_CONFLICT`), and a delete-vs-delete conflict is reported as
  a conflict (`fields:null`, both heads), resolvable by `{fields}` only;
* an update of a deleted note is `STALE_REVISION` with `currentRevision:null`; resurrection is
  `{create:true}`.

## Tests

Run inside the isolated host boundary (A59). Node exactly `v22.23.5` x64, ES modules, no dependencies.

```powershell
cd packages/wp-sync-3-notes-bridge
Get-ChildItem -Recurse -Filter *.mjs | ForEach-Object { node --check $_.FullName }
node --test                                   # 47 tests
node scripts/verify-candidate-scope.mjs       # prints CANDIDATE_SCOPE_OK
node scripts/verify-candidate-scope.mjs --negative   # six negative self-checks
node scripts/mutation-check.mjs               # prints MUTATION_SUMMARY killed=18/18
```

| Group | File | Tests | Focus |
| --- | --- | --- | --- |
| S3-01 | `test/s3-01-note-id.test.mjs` | 6 | Pure canonical id; array/object and key-order equivalence; 1200 seeded random tuples with no collision; every invalid tuple part with its own code; all four frozen WP-02 fixture papers; a note id accepted by WP-SYNC-1 `buildOp`. |
| S3-02 | `test/s3-02-codec.test.mjs` | 6 | Closed body/paper/fields schema; lone surrogate; U+0000 (with U+0001 preserved); exact ±1 boundaries for 16 KiB per field and 48 KiB total, measured in UTF-8 bytes; byte fidelity of TAB/CR/LF/Markdown/U+0001 through a real sync; malformed remote body → unreadable version, no render, no leak, no crash. |
| S3-03 | `test/s3-03-local-write-read.test.mjs` | 8 | Create/read, `NOTE_EXISTS`, update, `STALE_REVISION` and precondition errors, invalid fields with no op, delete tombstone, create after delete, exactly one op + one `notifySave` per success, no op/no save on failure. |
| S3-04 | `test/s3-04-two-device-sync.test.mjs` | 3 | A writes → sync → B reads identical fields and revision; update and stale revision on B; a write on B syncs back to A. |
| S3-05 | `test/s3-05-conflict.test.mjs` | 5 | Both versions with deterministic order and default on both devices; `conflicts()` matches; write/delete refused `NOTE_IN_CONFLICT` with no op; export refused; another sync neither duplicates nor drops a version. |
| S3-06 | `test/s3-06-resolve.test.mjs` | 5 | Resolve on a third device by `keep` and by `fields`; one head everywhere; concurrent resolves → new conflict → resolvable; refusals with no op; an unreadable head cannot be kept. |
| S3-07 | `test/s3-07-delete-vs-edit.test.mjs` | 6 | Edit is the default; the delete version has `fields:null`; keep-delete refused (LIM-SYNC1-1) with no op; keep-edit closes the conflict; no DELETE request, no remote file removed, no transport delete; two concurrent deletes are a conflict that only a merge can resolve. |
| S3-08 | `test/s3-08-restart.test.mjs` | 3 | Restart with the same read/list/conflicts; crash after pull-ingest keeps exactly one copy and finishes the cycle; every WP-SYNC-2 crash step recovers the same note state. |
| S3-09 | `test/s3-09-export.test.mjs` | 4 | Byte-identical to the WP-04 renderer (including metadata bullets, headings and trailing LF); the saved head is exported, not a draft; refusals (`NO_SAVED_NOTE`, `NOTE_IN_CONFLICT`, `NOTE_UNREADABLE`, `UNKNOWN_PAPER`); export never writes. |
| S3-10 | `test/s3-10-convergence.test.mjs` | 1 | 3 devices × 200 fixed seeds of random writes/conflicts/resolves/deletes/syncs/crashes with WP-SYNC-2 faults on: identical `list()`/`conflicts()`/`read()` and canonical engine state on every device, and no accepted revision lost. |

S3-10 seeds are exactly **1 … 200** (`S3_10_SEEDS`). Each seed is deterministic (scenario PRNG, mock
faults, ids, visibility delays and timings). Reproduce one seed:

```powershell
$env:S3_10_SEED = "74"; node --test test/s3-10-convergence.test.mjs
```

The recorded development run over all 200 seeds: 200/200 converged, 3391 accepted ops, 28180 mock
requests, and 200/200 seeds ended with at least one visible conflict. A crashed device is restarted as
a **stopped** engine plus a new engine over the same store (a crashed process loses its
debounce/timer/retry callbacks), which is also how S3-08 models a restart.

## Candidate scope

`scripts/verify-candidate-scope.mjs` is read-only and is not discovered by `node --test`. It proves the
Base `6fc4a71…`, the branch `exec/WP-SYNC-3-notes-bridge`, that HEAD is Base or a descendant, that
**every one of the 373 Base paths is byte-identical** (no existing package, fixture, tool or doc
changed; the approved replacement list is empty), that the only new paths are the 19 enumerated
package files plus the optional `docs/handoffs/WP-SYNC-3/QA_HANDOFF.md`, no dependencies and no
`net`/`http`/`https`/`dns` imports, and that the WP-02 catalog, WP-SYNC-1 canonical JSON and WP-04
export renderer are reused by import. Per-path checks run before any count check.

A Windows `core.autocrlf=true` checkout may store a text file as the exact CRLF expansion of its Base
blob. The audit accepts only that one cryptographically determined form and reports how many paths used
it (`checkoutCrlfPaths` in the summary line; 307/373 in this Windows worktree); every other byte
difference is refused. `git diff --quiet 6fc4a71 -- .` is clean outside this package.

`--negative` (alias `--self-test`) proves six count-neutral/path-level negative cases each fail with
its own dedicated reason:

| Negative | Reason |
| --- | --- |
| modified-path | `PROTECTED_PATH_MODIFIED` |
| extra-path | `UNAPPROVED_PACKAGE_PATH` |
| protected-path | `PROTECTED_PACKAGE_MODIFIED` |
| non-additive-replacement | `PROTECTED_PATH_NOT_ADDITIVE` |
| missing-path | `BASE_PATH_MISSING` |
| over-broad-replacement | `APPROVED_REPLACEMENT_PATH_NOT_ALLOWED` |

## Mutation driver

`scripts/mutation-check.mjs` copies this package plus the read-only dependencies and the frozen WP-02
fixture to the OS temp directory, applies one exact text replacement per mutant and requires a failing
test with the expected title. The repository is never written to. 18 named mutants: non-canonical
noteId, skipped lone-surrogate rule, CRLF→LF normalisation, write allowed in conflict, unreadable body
marked readable, reversed version order, keep-delete allowed, conflicted export, codec skipped in
write, skipped `notifySave`, UTF-16 instead of UTF-8 field limit, U+0000 allowed, stale `ifRevision`
accepted, create over an existing note, skipped `libraryId` validation, skipped total limit, wrong
default head, non-null conflict revision in `list()`.

## Limits (NOT_COVERED)

No HTTP routes, no UI, no real Nutstore/WebDAV transport, no real identity or credentials, no real
data, no filesystem persistence, no client-side encryption (Q8; `enc` stays reserved), no remote
delete/GC (LIM-P0S-4), no keep-delete resolution (LIM-SYNC1-1), no per-field merge (whole note only,
Q2), no performance or durability claim, and no claim that WP-04's ledger/quarantine semantics carry
over: those belong to the later HTTP layer. G6/G7 are NOT_AUTHORIZED; PR #9 stays open as a record.
