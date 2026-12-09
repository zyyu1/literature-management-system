# P-IMP — Import template notes into the local store (with UX-CLICK)

**Status: APPROVED by the user 2026-12-07 (DEC-141=A, A209). Dispatch on Board154.**

**Authority:**
- DEC-138=A: P-IMP is the next slice.
- DEC-139=A: import runs from a web page.
- DEC-140=A: JCAS quotes and extra fields are stored and shown read-only.
- BUILD_PLAN: profiles `v1` and `v1-jcas`, plus UX-CLICK.

**Base:** `main` at dispatch, which contains M23 R1-LOCAL. The work branch is `exec/P-IMP`.

## Goal
The user picks the folder holding the template notes (e.g. `E:\learning\literature notes`). The system shows a **preview** of what would be created or updated. The user resolves conflicts field by field and confirms. Only then is anything written to the local store.

The source folder is **never modified**.

## D1 — Import page
- **Route and link.** A new page `/import`, linked from the Home header as `导入笔记` / `Import notes`.
- **Folder input.** One text field for the folder path. It accepts:
  - a Windows path `X:\…`, mapped to `/mnt/x/…` (drive letter lower-cased; backslashes become slashes; spaces allowed);
  - an absolute POSIX path.

  Relative paths, `..` segments and paths inside the data folder are rejected.
- **What is read.**
  - Top-level `*.md` files only, not recursive.
  - Symlinks are not followed.
  - At most 500 files and 1 MiB per file. Over a limit → that file is listed as skipped with a reason.
- **Read-only start.** In read-only mode the page shows the existing R1 read-only notice, and apply is disabled.

## D2 — Recognition
| File | Recognized as |
|---|---|
| Front matter `lms_template: v1`, has a `title` key | v1 literature note |
| Front matter `lms_template: v1`, no `title` key, `##` headings | v1 **project list** (`项目清单`) |
| Front matter `lms_template: v1-jcas` | v1-jcas literature note |
| Anything else (e.g. `使用说明.md`, plain notes) | skipped: `不是模板笔记` |

- **Unfilled templates** are skipped with `模板未填写`. This means a note whose `title` is empty, or a JCAS note whose `note_id` is `PXX`.
- **Encoding.** UTF-8 with or without a BOM. CRLF and LF are both accepted. Invalid UTF-8 → skipped with a reason.

## D3 — Parsing
**Front matter.** A YAML **subset**:
- scalars, which may be quoted or unquoted;
- inline arrays `[a, "b"]`;
- integers;
- empty values;
- `#` comments, both whole-line and trailing.

Anything outside the subset → that file is an error with the line number. No YAML library with code execution is used.

**v1 note body.** The five exact headings, in order: `## 研究问题`, `## 论点与内容`, `## 理论与方法`, `## 贡献与创新`, `## 局限`, then `## 关键引文`.
- Text under each heading goes verbatim into the matching note field: researchQuestion, argumentsAndContent, theoriesAndMethods, contributionsAndInnovations, limitations.
- `<!-- … -->` comments are removed; everything else (Markdown, LaTeX) is kept byte-for-byte, trimmed at both ends.
- A missing heading means an empty field. Headings that are renamed or out of order → a warning in the preview, and that text is listed as **unmapped**.

**v1 `## 关键引文`.** Each blockquote becomes a quote. A final line `— p. <x>` becomes its location.

**v1-jcas** follows [MAPPING.md](../../templates/literature-note-v1-jcas/MAPPING.md), with this correction:
- `publication` and `url` map to the existing **paper fields** of the same name. They are not part of the import record.
- The `一句话定位` blockquote above §1 → 研究问题, first.
- Each mapped section keeps its own heading, demoted to `###`.
- §1 is used only to cross-check identity. Its summary paragraph, if any, goes to 论点与内容 under `### 简要摘要`.
- §9 table rows → quotes: text, 中文解释, 论点, location. An empty template row (`“...”`) is ignored.
- Evidence tags, tables and LaTeX are kept verbatim.
- The `# PXX — …` title line is dropped, because the title comes from the front matter.

**v1 project list.** Each `## Name` is a project. The text under it, with comments stripped, is the description, at most what R1 allows; anything longer is a warning and is truncated in the preview.

**Unmapped content** is shown in the preview and never silently dropped. "Unmapped" means text outside any mapped section, or a section that is missing in a JCAS file.

## D4 — Matching papers
The order is:
1. `zotero_key` = the existing `paper.zoteroKey`;
2. DOI (case-insensitive, without a `https://doi.org/` prefix);
3. title + year (whitespace collapsed, case-insensitive).

- **No match** → a new local paper.
- **More than one candidate** → the user picks a candidate or `新建` in the preview. Nothing is chosen automatically.
- **Two files in one run resolving to the same paper** → the second file is an error (`同一文献重复`). The user resolves it in the source folder and re-previews.
- A non-empty `zotero_key` is stored into `paper.zoteroKey` when that field is empty. It is never overwritten.

## D5 — Projects, Important, reading status
- **Projects** are matched by exact name.
  - A missing project is **created**, with its description from the project list if present. The preview marks it `新项目`.
  - Archived projects are matched, and the paper is still added; the preview shows a warning.
- **Membership is only added.** Import never removes an association and never clears Important.
- **Important.** `important_in` must be a subset of `projects`. If a name is not in `projects` → a warning, and that Important flag is ignored.
- **Reading status mapping:** v1 `未读/在读/已读` → `To Read/Reading/Read`; JCAS per MAPPING. Any other value → an error for that file.
- **Existing paper, different status** → a conflict (D6).

## D6 — Conflicts (existing paper)
Conflicts are decided per field, for:
- the five note fields;
- reading status;
- metadata: authors, year, DOI, publication, url.

The title is the identity, so it has no conflict.

| System value | File value | Result |
|---|---|---|
| empty | any | take the file value (no question) |
| equal | equal | no change |
| non-empty | empty | keep the system value (no question) |
| non-empty | different | **the user chooses**: `保留系统` / `使用文件` / `两者都保留` |

- `两者都保留` applies to note fields only. The result is the system text, then `\n\n---\n\n`, then the file text.
- The default selection is `保留系统`.

## D7 — Preview and apply
**The preview** writes nothing. It shows one row per file:
- status: `新建` / `更新` / `无变化` / `跳过` / `错误`;
- target paper (`新文献` or the existing title);
- projects, with new ones marked;
- per field, which source sections landed there;
- unmapped content;
- warnings;
- conflict controls.

A summary line gives the counts.

**Apply** (`确认导入`):
- It is allowed only when no `错误` row is selected. Files with errors can be deselected; skipped files are ignored.
- The preview is bound to each file's SHA-256. If a file changed since the preview, that file aborts with `文件已变化，请重新预览`, and the other files continue.
- **One backup snapshot** is taken before the first write. This uses the existing R1 backup mechanism and counts toward the 10-snapshot rotation.
- Files are written one at a time through the same R1 store and commit path: atomic per entity, with revisions.
- A write failure → stop. R1 read-only rules apply, and the result lists the files done, the failed file and the files not done.
- **Idempotence.** Re-importing an unchanged file whose SHA-256 is already recorded for that paper → `无变化`.
- **Result screen:** counts, plus links to the created or updated papers.

## D8 — New stored entity `imports/`
- One file per paper: `imports/<paperId>.json`. It contains:
  - `paperId`;
  - `sources[]`: each with `fileName`, `sha256`, `profile`, `importedAt`;
  - `record`: the extra JCAS front-matter keys, verbatim strings or arrays (`note_id`, `citation_key`, `volume`, `issue`, `pages`, `pdf_filename`, `publication_type`, `primary_role`, `relevance`, `keywords`, `last_reviewed`, and any other unknown key);
  - `quotes[]`: each with `text`, `explanation?`, `argument?`, `location?`, `source` (`v1`|`v1-jcas`), `matched` (always `false`; P5 will set it).
- Merging on re-import: `record` keys follow the D6 rules; quotes are appended de-duplicated by exact text.
- **Store rules.** The manifest stays `schemaVersion: 1`. The kind is additive, and a missing `imports/` directory is valid. `check`, backup and export include it, and validation is strict. An `imports` file whose paper does not exist is a broken relationship → read-only start, as in R1.
- File names and source paths are **stored but never logged**.

## D9 — Detail page: read-only `导入信息` panel
- It appears only when an imports entity exists. It shows:
  - the record fields as a key/value list;
  - the quotes: text, explanation, argument, location;
  - the source file names with their import times.
- Everything is rendered as **text** (no HTML or Markdown execution), and there are no edit controls.
- zh-CN and en strings, with key parity.

## D10 — UX-CLICK (user request 2026-12-07)
- **Home card view:** the whole card opens the project. The separate `打开`/`Open` link is removed.
- **Home list view and the project's literature list:** the whole row opens the project or paper detail.
- **Inner controls** keep their own action and do not navigate: 编辑, 归档, 恢复, Important, the reading-status control and any other button or input.
- **Keyboard:** the card or row is focusable, opens on Enter, and has an accessible name (project name or paper title). Focus outline visible.
- Middle-click / Ctrl+click opening a new tab is **not required**.

## D11 — Privacy and safety
- **Logs** hold counts and ids only: no titles, note text, quote text, file names or folder paths.
- **Network:** no request leaves loopback. Writes to the source folder are impossible by construction; a test asserts the folder's byte-hash manifest is unchanged.
- **CSRF and origin:** the import endpoints use the existing R1 guards, and both preview and apply are POST with `operationId` and the closed schema (A202/A203 lesson).

## D12 — Tests (synthetic only) and gates
**Fixtures.** Synthetic notes for both profiles, generated in temp folders inside tests. Never the user's files. They cover:
- CRLF, BOM, comments and LaTeX;
- the unfilled template, `使用说明.md` and the project list;
- ambiguous match, duplicate files, conflicts with all three choices, and idempotence;
- a file changed between preview and apply;
- over-limit files, invalid UTF-8, a symlink, and a path with spaces;
- a Windows path mapping;
- `..` rejection, and a path inside the data folder rejected;
- an archived project.

**Assertions:**
- the source folder's byte hashes are unchanged;
- logs contain no unique marker text from the fixtures;
- contract tests show 400 for a missing `operationId` or an unknown field.

**Mutants** (at least 6, each killed by its intended assertion):
- the source is written;
- unmapped content is dropped;
- a conflict defaults to the file value;
- Important is removed on import;
- a log leaks a file name;
- the inner Edit button navigates (UX-CLICK).

**Browser end-to-end** (Chromium headless in `run-offline.sh`, QA):
- pick the fixture folder → preview → resolve one conflict → apply;
- the detail page shows the fields and the `导入信息` panel;
- restart, and confirm persistence;
- zh⇄en;
- UX-CLICK by mouse and keyboard.

**Gates:** G2 (Execution plus a Design re-check) → G3 (QA, full) → UX-R (the user imports their real folder after a fresh backup, guided by Design) → G4 → G5.

## D13 — Scope and pins
**Allowed paths:**
- `packages/r1-local-store/**`: the import module, routes, the store kind, tests and scripts;
- `packages/ui-04-projects-home/web/**`: the new import page and module, the detail panel, UX-CLICK, strings and styles;
- WP-03/WP-04 only if a test pin requires it. Any such change follows the A199 pin-value rule and is listed explicitly.

**Pins & catalogs (A199/A203 lesson).** Before the first commit, Execution:
- runs `git grep` on the base blob IDs of every UI and R1 file it will touch, across all tests;
- audits every caller of any endpoint whose schema changes;
- reports both lists in G2.

Paths are counted with `git diff --name-only <base> HEAD`.

**Out of scope:**
- Zotero access and quote↔highlight matching (P5);
- writing back to or exporting Markdown;
- recursive folders and deleting anything;
- sync (R2);
- any edit of the source templates.

**Real data:** Execution and QA **never** read `E:\learning\lms-data` or `E:\learning\literature notes`.

## Amendment 1 (2026-12-09, A212, DEC-144=A) — gateway exception accepted
`packages/ui-04-projects-home/src/gateway.mjs` is added to the D13 allowed paths, for local-mode import routes and the `/click-open.mjs` shared asset only.
- Demo mode returns 404 for `/import*`.
- All other routes keep their base defaults (timeout, body limit).

The user confirmed this exception in the Design window.

## Amendment 2 (2026-12-09, A213, DEC-145=A, DEC-146=A+B) — fix round before UX-R
Fix base: candidate `33ae6d3`. One additional commit on `exec/P-IMP`. Allowed paths are those of D13 plus Amendment 1.

1. **QA-P2-1 (raised to P1, silent data change).** An apostrophe *inside* an unquoted token is a plain character. Only a `'` or `"` that **starts** a token opens a quoted string.
   - `authors: [O'Brien, D'Souza]` → two authors.
   - `title: Kant's Critique   # c` → `Kant's Critique`, with the comment stripped.
   - An unbalanced quote that starts a token stays an error with its line number.
2. **QA-P2-2.** Inline-array items are kept as verbatim strings for the import record: `[007, 2024]` → `["007","2024"]`. `year` still parses as an integer.
3. **QA-P2-3.** `apply` returns **400 `INVALID_CONFLICT_CHOICE`** with zero writes when `both` is chosen for a non-note field or an unknown choice is sent.
4. **QA-P2-4.** The conflict card shows reading status localized (`未读/在读/已读`, `To read/Reading/Read`), and the stored values stay internal.
5. **UX-1 (DEC-146 A).** **Error rows start deselected.** They remain visible with their reason, and apply is enabled when at least one valid row is selected.
6. **UX-2 (DEC-146 B).** A selected project list creates **only** the listed projects that some selected and valid note in the same run references; the description comes from the list. All other listed projects are shown as `未使用，不创建` / `Unused, not created`. Existing projects are unaffected.

**Tests.**
- One test per item, plus the QA repro cases.
- One mutant each for items 1, 3, 5 and 6.
- Full G2 again; the scope audit counts paths with `git diff --name-only 44581ee HEAD`.

Then: Design targeted re-check → QA **targeted** G3 (items 1–6 and a full suite re-run with the browser flow) → UX-R with the user's real notes.
