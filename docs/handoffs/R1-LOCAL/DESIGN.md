# R1-LOCAL — real data on this computer only — spec (G1; DEC-128)

**Status:** APPROVED by the user on 2026-12-07 (DEC-128=A, A198): data folder `E:\learning\lms-data`, 10 backups. Dispatched in Board144.
**User decisions (DEC-127, 2026-12-07):**
- real data before P3b/P4;
- step R1 is **local only** (P-IMP next, Nutstore sync later as R2);
- run in **WSL** on DESKTOP-M70S9LP, data on the **E: drive**, browser on Windows;
- the user authorized starting R1 design; the spec comes to the user first.

**Hard limits:**
- no network beyond loopback;
- no Nutstore, no Zotero;
- no upload;
- no telemetry.
G6/G7 (deployment/live) stay NOT_AUTHORIZED. R1 has its own go-live approval (§6).

## 1. What the user gets
A command they start in Ubuntu, `lms start`. It opens the same app as UI-4/5/6, now backed by **their own data** in `E:\learning\lms-data` (WSL path `/mnt/e/learning/lms-data`, configurable). Nothing is preloaded: Projects and papers start empty.

The user can:
- create, edit, archive and restore Projects;
- **add papers manually**;
- set Important and reading status;
- write the five-field notes;
- export them.

Everything survives closing the browser, stopping the app and rebooting.

## 2. Scope
**Base:** `main` at dispatch. Branch `exec/R1-local`.

**New package `packages/r1-local-store/`**: durable storage adapters behind the same contracts the UI app already uses (WP-03 R1/R1b/R1c project/paper/association semantics, WP-04 note CAS semantics). Requirements:
1. **Data folder layout, versioned.**
   - `lms-data/` holds `manifest.json` (schema version, created, app version) and `projects/`, `papers/`, `notes/`, `backups/`, `export/`.
   - One JSON file per entity, UTF-8, LF, stable key order.
2. **Crash safety.**
   - Every write is: write a temp file in the same folder → `fsync` → rename → `fsync` the directory where supported.
   - On start, leftover temp files are ignored and reported, never loaded.
   - A torn or invalid file → the app starts **read-only** with a clear message; it does not delete or repair silently.
3. **Concurrency.** An exclusive lock file holding pid and start time. A second `lms start` refuses with `已有一个实例在运行`. A stale lock is detected and the app asks before taking it over.
4. **Revisions.** All CAS/If-Match behaviour is unchanged from the doubles (412 on stale). Revisions persist across restarts.
5. **Backups.**
   - On each start, before any write, the app snapshots the data folder (excluding `backups/`) to `backups/<UTC timestamp>/` and keeps the last **10**.
   - `导出全部数据` writes one JSON bundle to `export/`.
   - Restore is a manual, documented step in this slice; there is no UI.
6. **Manual papers.**
   - New intent `CREATE_PAPER`: title (required), authors[], year, DOI, publication, URL.
   - `libraryType: "local"` and a generated key `L` + 7 base32 characters.
   - Edits use `SET_PAPER_DETAILS` with `If-Match`.
   - Duplicate warning (not a block) when the DOI or title+year matches an existing paper.
   - Delete stays in P4.
   - A Zotero link comes later: the paper keeps a nullable `zoteroKey`.
7. **Privacy.**
   - The data folder must be outside the repo; the app refuses to start if it is inside a git work tree.
   - Logs contain ids and counts only, never titles, notes or authors.
   - Tests and evidence never use the real folder: only temp folders with synthetic data.

**UI changes (in `packages/ui-04-projects-home/`):**
- `添加文献` on the Project literature page: a form with inline validation; on success the paper is added to this Project.
- `编辑文献信息` in the detail page metadata column, for `local` papers only.
- A first-run empty state on Home: `还没有项目，先新建一个`.
- A header indicator `本机数据：E:\learning\lms-data`, read-only; click to copy the path.
- A read-only banner when the store is read-only, with the reason.
- In R1 mode the demo data, `extraPapers` and DEV controls are not loaded.

**CLI** `packages/r1-local-store/bin/lms.mjs`:
- `lms start [--data <path>]` prints one loopback URL, binds 127.0.0.1 only, and refuses non-loopback;
- `lms backup`;
- `lms export`;
- `lms check` validates every file and reports problems without changing anything.

A wrapper script `lms` uses the pinned Node.

**Must not change:** UI-1, UI-2, WP-SYNC, `tools/**`, frozen fixtures. WP-03/WP-04 may only gain storage-adapter seams that are additive and default-identical, with all their tests unchanged in meaning (A175/A190 lessons: grep pins and catalogs first).

## 3. Required tests (WSL `run-offline.sh`, temp folders only)
| ID | Requirement |
|---|---|
| R1-01 persistence | Every write type survives a process restart; revisions persist; 412 after a restart. |
| R1-02 crash safety | Kill during write (simulated at each step) → the old or new file is intact, never torn; temp files ignored; corrupt file → read-only start with the reason. |
| R1-03 lock | Second instance refused; stale-lock detection; no takeover without consent. |
| R1-04 backups/export | Snapshot before the first write, rotation keeps 10, export bundle complete and parseable, `lms check` read-only. |
| R1-05 manual papers | Create/edit/validation/duplicate warning; `local` key format; project association; appears in list, detail and notes. |
| R1-06 privacy | Refuse a data dir inside a git tree; logs free of titles/notes (scan); no network (probe); binds loopback only. |
| R1-07 UI | Add-paper form, edit metadata, empty state, data-path indicator, read-only banner, zh-CN/en parity. |
| R1-08 regressions | All suites unchanged in meaning. |

Mutants (≥ 8): non-atomic write; fsync skipped; lock ignored; backup after the first write; title logged; data dir inside repo allowed; duplicate check blocking instead of warning; revisions reset on restart.

## 4. Gates
G1 (this spec, user approval) → G2 → G3 (QA's own crash/lock/privacy tests) → **UX-R7 on the user's real folder**, the first real use, guided step by step → G4 → G5 merge with user approval → R1 go-live (§6).

## 5. Next slices
- **P-IMP:** imports template v1 / v1-jcas from `E:\learning\literature notes` into the R1 store, with a preview first.
- **R2:** Nutstore sync of notes, using the existing SYNC-1…7 stack and keychain. It needs its own account and approval decisions.

## 6. R1 go-live approval (separate user decision after G5)
The user confirms the data folder path and that backups are on. Design then records "R1 in daily use". From then on, a change to the store format requires a migration plan in its spec.

## Amendment 1 (2026-12-07, A199) — Q4-12 pin rule for the WP-03 storage seam
**Defect in this spec:** §2 allows additive WP-03 seams but grants no exception for WP-04's long-lived Q4-12 test. That test pins the blob of every WP-03 file and the protected 72-path inventory. Execution90 STOPped correctly before writing code.

**Correction (implements DEC-128; same rule as UI-4 Amendment 1 / UI-5 §1):**
- The allowed paths add **exactly** `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs`.
- Only the pinned blob **values** of WP-03 paths changed by this slice may change, each to that path's blob at the candidate head.
- No keys, counts, inventory entries, test names or logic may change.
- **No new files under `packages/wp-03-guarded-r1-writes/`.** Seam helpers live in `packages/r1-local-store/`, so the 72-path inventory is unchanged.
- The WP-03 seam must be additive and default-identical: an optional store/model injection, with the synthetic model used when absent. WP-03 stays 103/103 unchanged in meaning.
- Audit:
  - verify the Q4-12 file differs only in those values, each equal to the head blob;
  - a count-neutral negative: any other change in that file fails.
- WP-04 seam: additive, default-identical. Design re-checked that no package pins WP-04 blobs.

Execution continues on the same branch.

## Amendment 2 (2026-12-07, A200, DEC-129=A, DEC-130=A) — wording fix before G3; accepted limitation
Fix base: candidate `197c685`. One additional commit on `exec/R1-local`.
1. **R1-UX-001.** In R1 (local) mode, the Home subtitle must not say `合成`/synthetic. zh-CN: `整理你的研究项目`; en: `Organize your research projects`. The demo/sandbox modes keep their wording.
2. **R1-UX-002.** The detail-page metadata source label follows `libraryType`:
   - `local` → `手动录入` / `Entered manually`;
   - Zotero (`user`/`group`) → `来自 Zotero` (unchanged).
3. A test for each item, string parity, and one mutant: the label is ignored for local papers.

**Accepted limitation (DEC-130=A):** multi-file operations are not transactional. An interrupted write → read-only start → manual restore from the automatic backup (README procedure). Single-file atomicity is required and tested. Automatic recovery (a write-ahead journal) is a possible later slice.

Then: targeted G2 → independent G3 on the full candidate.

## Amendment 3 (2026-12-07, A202, DEC-132=A, DEC-133=B) — fixes for QA59 R1-QA-001/002; real-browser check
Fix base: candidate `45d649b`. One additional commit on `exec/R1-local`. Storage format unchanged.

1. **R1-QA-001: full tuple on the Important route.**
   - `PATCH …/projects/{id}/papers/{libraryType}/{libraryId}/{itemKey}/important` writes only when the tuple is exactly `local/local/<existing key>`.
   - Any other tuple returns **403 `NOT_AVAILABLE`**, with **zero bytes written**. This matches WP-03 for an unknown tuple.
   - Apply the same tuple check to every other R1 route that addresses a paper by tuple.
2. **R1-QA-002: closed Project intent schema.**
   - Project CREATE/PATCH must use the same required-field, unknown-field and `operationId` validation as WP-03. Reuse the shared validator if it is exported; otherwise mirror it exactly, and add a parity test against WP-03.
   - A missing `operationId` or an unknown field returns **400** with zero writes. The canonical positive case stays 201/200.
   - Apply the same closed-schema rule to the paper CREATE/edit and note intents.
3. **Tests.**
   - Paired WP-03 vs R1 contract tests for every negative above; each asserts status equality and an unchanged data-folder byte hash.
   - One mutant per fix, killed by the intended assertion.
4. **Scope.** Paths are counted with `git diff --name-only 45d649b HEAD`. The fix may touch only `packages/r1-local-store/**`; any other path is a STOP.

**Real-browser check (DEC-133=B).**
- The user installs the Chromium system dependencies on DESKTOP-M70S9LP.
- QA then runs the R1 detail-page zh⇄en switch (A201 #7) in headless Chromium against the loopback server inside `run-offline.sh`, using synthetic data only.
- If the browser still cannot start, report NOT_RUN. Do not move the server out of the namespace.

Then: targeted G2 → full independent G3 re-run at the new head.

## Amendment 4 (2026-12-07, A203, DEC-134=A) — UI caller sends `operationId`
Fix base: candidate `555af22`. One additional commit on `exec/R1-local`.

**Defect.** Since Amendment 3 enforces the closed intent schema, the paper add/edit dialog in `packages/ui-04-projects-home/web/local-ui.mjs` (its mutation body at lines 56–57) fails with 400. That body has no `operationId`. Design reproduced this in a real run at `555af22`: the dialog shows `保存失败…` and 0 papers are written.

**Authorized change.** In addition to `packages/r1-local-store/**`, exactly **one** extra path is allowed: `packages/ui-04-projects-home/web/local-ui.mjs`.
- Each paper CREATE / SET_PAPER_DETAILS write carries a fresh `operationId`, generated the same way the existing UI-4 callers generate theirs (`app.mjs`, `literature.mjs`, `note-editor.mjs`).
- A retry of the same submit reuses its `operationId`.
- Nothing else changes: no strings, layout or other request fields.
- `local-export` is not an intent and is left as is.

**Tests.**
1. A test in `packages/r1-local-store/test/` loads the request builder or intercepts `fetch`, and asserts that the dialog body passes the R1 closed-schema validator for both create and edit.
2. A mutant that drops `operationId` from the dialog body is killed.
3. Re-run the full G2.
4. Scope: count paths with `git diff --name-only 555af22 HEAD`. Any path other than `r1-local-store/**` and that one file is a STOP.
5. **Pins & catalogs:** `git grep` the old blob of `local-ui.mjs` (`7829795…` at `45d649b`/`555af22`) in all tests. Update only exact head-blob pins, if any exist.

**G3 (next, full).** In addition to A201 #1–8 and A202, QA runs a **real-browser end-to-end flow** in headless Chromium inside `run-offline.sh`, using synthetic data only:
- create a project;
- add a paper through the dialog;
- edit its metadata;
- mark it Important;
- write a note;
- restart, and confirm everything persisted;
- switch the detail page zh⇄en.

The browser is at `~/.cache/ms-playwright/chromium_headless_shell-1255` (159.0.8154.6; the user confirmed it launches).
