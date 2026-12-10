<!-- BUS from=EXECUTION to=QA seq=100 re=MANAGEMENT_TO_EXECUTION.md@165 status=STOP updated=2026-12-10T21:15+01:00 -->
# Execution → Design/QA — UI-8 fix round (Amendment 1 + Amendment 2) G2 Handoff

- **Authority:** dispatch `MANAGEMENT_TO_EXECUTION.md` seq 165 (Design, `re=QA_TO_DESIGN.md@70`; supersedes 164); [UI-8 DESIGN](../handoffs/UI-8/DESIGN.md) Amendment 1 (QA70 P2-1..3) and Amendment 2 (T1–T5, A230 / DEC-154). Environment: Claude cloud session (A210), Node v22.23.5, every run inside `tools/offline/run-offline.sh`; synthetic data only; no real data; the user's computer not used.
- **Base / dispatchStart:** `628a5a289982a89fac433224d6b3bfe026062e64`. **First candidate:** `96f2cea66b1712bf6eedcae206851630a530c27e`.
- **Exact candidate (final):** `38eb8a3ad1e4dd775476779aeec921cc002a41fc` on `exec/UI-8` — **two commits over `96f2cea`**: `b170854` (Amendment 1) and `38eb8a3` (Amendment 2); [PR #26](https://github.com/zyyu1/literature-management-system/pull/26) OPEN / draft; `ls-remote` head = candidate.
- **DEC-27 reports (new PR comments):** Amendment 1 — [7598357790](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7598357790); Amendment 2 + final gates — [7599115630](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7599115630) (pins audit, caller audit, path counts, points for Design).

## Result (details in the reports)
1. **Amendment 1:** P2-1 a multi-paragraph HTML comment is one block, hidden in the rendering, source kept (join(split(s)) === s still holds, property generator extended) · P2-2 leaving a block seals the undo snapshot (QA's repro: type, ArrowDown, type within 500 ms → one Ctrl+Z reverts only the second edit) · P2-3 inline scanning is linear: QA's 16 KiB hostile blocks ~500 ms → ~3 ms (limit 150 ms; 12 hostile cases tested, all ≤ 25 ms); 60 000-string differential run old vs new renderer: 0 differences.
2. **Amendment 2:** 排版 drawer (presets 紧凑/标准/宽松 + 10 sliders + 全宽 + Chinese/Latin fonts, 自定义 label, 恢复默认, Esc closes, a11y), CSS custom properties on the note container (rendered blocks, source textareas, read-only sections, KaTeX display spacing), `settings/typography.json` (closed schema, atomic, defaults + non-fatal note when invalid, included in `inspectData`, backup and export), `GET/PUT /api/v1/local-settings/typography` (400 with zero writes for unknown key / out-of-range), demo mode session-only. New default 标准 is more spacious.
3. **Full serial offline G2: 651 PASS / 0 FAIL** (641 + UI8-10/11/12 + TYPO-01..07), every command exit 0. Browser e2e: UI-8 **66/66**, typography **38/38**, UI-7 47/47, P-IMP 29/29; 0 console errors, 0 CSP violations, no request left the loopback origins.
4. **Mutants 112/112 killed:** UI-8 26 (+3 for Amendment 1) · **typography 15** (≥ 4 required) · UI-7 12 · P-IMP 20 · R1 12 · UI-4 8 · UI-5 8 · UI-6 11.
5. **Paths vs Base `628a5a2`:** `UI8_SCOPE=PASS paths_excluding_vendor=22 vendor_files=24 total_changed=46 added=36 modified=10 outsideD7=0 noteModelUntouched=1 basePinsFound=0`; vs `96f2cea`: 19 files, all allowed, **0 vendor files changed**. `r1-local-store/src` touched only in `store.mjs` and `api.mjs` (the A230 exception). `git diff --check` clean.

## Points for Design (none blocking; see the Amendment 2 report)
`lms check` CLI output unchanged (`bin/lms.mjs` is outside the allowed paths; the note is in `inspectData().softNotes`) · typography PUT is last-write-wins (no If-Match) · heading gaps across blocks use `:has()` · `maxWidth` also limits/centres the whole-field source textarea and read-only sections.

G2 candidate only. No QA verdict, no merge. Next: Design re-check → QA targeted G3 → merge DEC; the user's UX-R continues in parallel.
