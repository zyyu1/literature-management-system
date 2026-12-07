# D007-A201 — R1-LOCAL G2 accepted at `45d649b`; independent G3 released (DEC-131=A)

**Design ruling — 2026-12-07 Europe/Berlin.**

## Execution92
- [#7489031762](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7489031762), Draft PR #23.
- Exact head `45d649bf7079cdcf1588cfb828e952da69a7750d`, which is one commit on `197c685`.
- 598/598 applicable; mutants 36/36 (R1 9/9).

## Design independent re-check
Cloud, `run-offline.sh`, local `exec/R1-local` at the exact head.

**Diffs (counted):**
- `git diff --name-status 197c685 45d649b`: **6** paths:
  - R1: `scripts/mutation-check.mjs`, `scripts/verify-candidate-scope.mjs`, new `test/wording.test.mjs`;
  - UI-4: `web/local-strings.mjs`, `web/local-ui.mjs`, `web/note-editor.mjs`.
- `2007dfa..45d649b`: **22** paths. `git diff --check` is clean.

**Pins:** no test pins the old blobs of the three changed UI files. Checked with `git grep`.

**Tests and audit:**
- R1 **14/14**, UI package **38/38**, WP-03 **103/103**, WP-04 **94/94**.
- `R1_MUTATION_SUMMARY killed=9/9`.
- `R1_SCOPE=PASS q4Pins=1 actualHeadBlobs=1 defaultSeams=2 reconstructed=EXACT countNeutralNegatives=3 wordingPaths=6 storageBytes=UNCHANGED`.

**Real run** (temporary folder, headless Chrome):
- Home subtitle: `整理你的研究项目`.
- A paper added manually shows `手动录入` in the detail metadata.
- Logs contain no titles. The folder was deleted afterwards.

**Note for QA:** in the headless run, clicking `English` on the detail page did not switch the label in Design's probe. Unit tests cover the en string. QA should verify the language switch on the detail page in a real browser.

## Ruling (DEC-131=A)
G2 is **accepted**. Independent **G3** is released at exact `45d649b`.

QA independently covers the following, using temporary folders with synthetic data only:
1. Persistence across restart.
2. Atomic single-file writes, and kill -9 during writes, followed by `lms check` and restart.
3. A second instance is refused; the read-only start path; startup backups and export.
4. Logs and stdout contain no titles or note text.
5. **Contract equivalence** of the R1 API with the WP-03/WP-04 semantics: CAS/412, stale `modelRunId`, validation errors, path/Origin guards.
6. The Q4-12 pin rule (A199).
7. R1-UX-001/002 in zh and en, including the detail-page language switch.
8. QA's own mutants.

The accepted limitation (multi-file operations are not transactional, DEC-130=A) is out of scope as a defect. No real data. No merge.
