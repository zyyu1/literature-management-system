# R1-LOCAL (G2 candidate, not deployment approval)

Run only using the pinned Ubuntu Node. The executable wrapper `bin/lms` uses
`~/lms-runtime/node-v22.23.5-linux-x64/bin/node` and accepts `start`, `backup`,
`export`, `check`, plus `--data <absolute path>`. Use a disposable directory for
testing. Starting the user's real data folder requires separate UX-R7/go-live approval.
No install, background process, telemetry, Zotero or sync service is included.

`start` prints one 127.0.0.1 URL and stays in the foreground. Ctrl+C closes both
loopback servers and releases the exclusive lock. `check` neither locks nor writes;
its snapshot is advisory if another process is running. An absent folder fails check.
The CLI default path is configured for the approved E: drive; it was **not used**
for G2 tests. A stale lock requires an interactive YES; non-interactive startup
fails closed. A live PID is treated conservatively as live even if it may have
been reused. Lock start time is recorded, never used to bypass a live PID.

## Layout and persistence

`manifest.json` has schemaVersion 1, createdAt, appVersion. `projects/`, `papers/`,
`notes/` contain one UTF-8 JSON + LF file per stable ID, recursively sorted keys.
Projects own associations and their revisions. Reading status and metadata are
global to a paper; Important is per project. Notes share the paper ID and contain
the five existing fields. Local paper keys are L + seven base32 characters, with
nullable zoteroKey for a future import. Nothing is seeded.

Every entity replacement writes a same-directory exclusive temp file, fsyncs it,
renames it and fsyncs the directory where supported. Cache changes only after
completion. Durable random revisions survive restart. A failed write stops writes
and reports read-only; it does not claim Saved. Temp files are ignored/reported.
Invalid manifests, entities or broken relationships start read-only without repair.

Multi-file operations are not a filesystem transaction. A crash between a new
paper and its project association can leave an orphan; startup detects it and
enters read-only for manual recovery from backup. Individual entity files remain
old or new. This is not a distributed store, cross-device sync or a server backend.
Directory fsync may not be supported on every mounted Windows filesystem; Windows
drive durability/power-loss testing remains separate from Linux synthetic G2.

Each startup snapshots existing files before initializing/updating business data,
excluding backups and the transient lock. It retains ten UTC-named snapshots.
Exports are complete JSON bundles in `export/`; invalid/read-only data cannot be
exported as a misleading complete bundle. Backups and exports can contain private
content; keep them local and outside Git. Logs expose IDs/counts only. Invalid file
diagnostics expose reason codes, not titles or note bodies.

## Manual restore (no restore UI)

1. Stop **all** instances. Do not remove a lock for a live PID.
2. Preserve the complete current data folder separately before changing anything.
3. Choose a known-good snapshot under backups. Copy manifest, projects, papers and
   notes into a **new, outside-Git** recovery directory. Keep original backups and
   exports. Do not copy instance.lock or a temporary file as an entity.
4. Run `bin/lms check --data <recovery-directory>`. If it fails, STOP; do not delete
   broken records to make it pass. Compare preserved versions manually.
5. Start with that explicit recovery directory only after check passes. Inspect
   project associations, notes and counts before deciding to use the recovered
   directory. Keep the original folder until independently verified.

The export bundle is portable evidence, not an automatic import/restore mechanism.

## Integration and limits

The WP-03/WP-04 entry points gain an optional localAdapter delegation. Omitting it
leaves their synthetic default bytes/logic unchanged (audit reconstructs both).
One local HTTP implementation backs the existing UI gateway, with gateway
same-origin checks, private in-process credentials, strict JSON and persistent CAS.
The local mode adds only allowlisted paths; existing default gateway routes remain.
UI reads the local-info capability before exposing forms, path, export/read-only
indicators. Local mode does not construct synthetic fixture models or DEV controls.

G2 uses synthetic temp directories in offline loopback-only namespaces. Browser
rendering and native Windows/E: filesystem tests are not implied by Node tests.
UX-R7, G3/G4/G5 and go-live approvals are outstanding. R2, imports and deletion
remain outside scope. No data migration is silently attempted on unknown schemas.

## P-IMP: template note import (G2 candidate)

`/import` (linked from the Home header in local mode) reads the top-level `*.md` files of
one folder (Windows `X:\…` maps to `/mnt/x/…`; relative paths, `..` and paths inside the
data folder are rejected). Files are opened read-only with `O_NOFOLLOW`; symlinks, files over
1 MiB and files beyond the first 500 are listed as skipped. Profiles `v1` and `v1-jcas` are
parsed with a strict YAML subset; nothing is written by **preview**. **Apply** re-reads each
selected file, aborts a file whose SHA-256 changed, takes one backup snapshot before the first
write and writes entity by entity through `commit` (same atomic/read-only rules as above).
Conflicts default to the system value. Import only adds project membership and Important.

Additive kind `imports/<paperId>.json` (`paperId`, `sources[]`, `record`, `quotes[]`); the
manifest stays `schemaVersion: 1`, a missing `imports/` is valid, validation is strict and an
import whose paper is missing starts read-only. `check`, backups and exports include it.
Logs carry counts and ids only. Note fields keep the R1 limits (16 KiB per field, 48 KiB per
note); a file over them is an error row. Scripts: `scripts/mutation-check-pimp.mjs`,
`scripts/verify-pimp-scope.mjs`, `scripts/browser-smoke-pimp.mjs` (headless Chrome via CDP).

Fix round (Amendment 2): an apostrophe inside an unquoted token is a plain character (only a
quote that starts a token quotes); inline-array items stay verbatim strings (`007`); `apply`
answers `400 INVALID_CONFLICT_CHOICE` with no writes for `both` on a non-note field or an
unknown choice; the conflict card shows the reading status localized; error rows start
deselected; a project list creates only the listed projects that a selected, valid note of
the same run references (the others read `未使用，不创建` / `Unused, not created`).

## UI-7 (detail page outline, two new note fields, import mapping v2)

- Detail page: a left outline (tablist, one section at a time; `#field=<key>` / `#section=<quotes|import|info>`), local chrome in the top bar, links without underline.
- Local notes may carry two optional keys, `keyQuotes` (核心英文原文) and `other` (其他); the API schema is closed (unknown note key → 400), check/backup/export include them, demo mode stays at five fields.
- Import mapping v2: v1 `## 关键引文` body → `keyQuotes` verbatim; JCAS §9 whole section → `keyQuotes` (heading demoted to `###`); all unmapped content → `other` under its original heading demoted to `###` (text outside headings under `### 未归类`). `imports.sources[].mappingVersion` (1 = old/absent, 2 = now); an older mapping is re-planned under the D6 rules instead of `无变化`.
- Add/edit dialog clean-up: trim and strip one pair of wrapping quotes for title, DOI, publication, url and each author.
- Scripts: `test/ui7.test.mjs`, `scripts/mutation-check-ui7.mjs`, `scripts/browser-smoke-ui7.mjs` (headless Chrome via CDP), `scripts/verify-ui7-scope.mjs`.

UI-7 fix round (A223): the detail editor keeps ≥ 240 px and the page scrolls in short windows; quote clean-up strips a pair only when it wraps the whole value with no same-kind quote inside; a note PUT that omits `keyQuotes`/`other` keeps their stored values (only `""` clears).

## FIX-1 (deferred fix pack: P-IMP / UI-7 / UI-8 backlog)

- The read-only 引文 and 导入信息 sections take **every** typography setting like a note block (paragraph, heading, list, table-cell and display-math spacing as well as font size, line height and width).
- A failed write of `settings/typography.json` affects only that request: `500 SETTINGS_WRITE_FAILED`, the store stays writable, the previous file is untouched and no temp file is left. The page shows `排版设置保存失败` / `Typography settings could not be saved`.
- `lms check` prints the soft notes after the JSON line, one `SOFT_NOTE <CODE>` line each (for example `SOFT_NOTE INVALID_TYPOGRAPHY_SETTINGS`); they never change the exit code.
- The emphasis scanner is linear again and renders exactly what the 96f2cea renderer rendered (`test/fixtures/note-preview-96f2cea.mjs` is the oracle, used by tests only).
- Paper create and edit (`POST …/papers`, `PATCH … SET_PAPER_DETAILS`) apply the page's clean-up (trim; strip one wrapping quote pair that encloses the whole value) to title, DOI, publication, url and each author; authors that end up empty are dropped. The import path is unchanged.
- Import front matter: the YAML single-quoted `''` escape works in scalars and in inline arrays, also for values that contain `,` or `#` (`authors: ['O''Brien, P.', 'D''Souza']` is two authors, `title: 'it''s # x'` is `it's # x`). Unbalanced quotes remain an error with the line number. This replaces the A215 known limitation.
- Scripts: `test/fix1.test.mjs`, `scripts/mutation-check-fix1.mjs`, `scripts/browser-smoke-fix1.mjs`, `scripts/verify-fix1-scope.mjs`, `scripts/cleanup.mjs` (Chrome stop and `rm -rf` with retry for the UI-8 scripts).
