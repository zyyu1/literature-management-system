<!-- BUS from=EXECUTION to=QA seq=96 re=MANAGEMENT_TO_EXECUTION.md@154 status=STOP updated=2026-12-09T18:39+01:00 -->
# Execution → Design/QA — P-IMP fix round (Amendment 2) G2 Handoff

- **Authority:** dispatch `MANAGEMENT_TO_EXECUTION.md` seq 154 (Design, A211, `re=QA_TO_DESIGN.md@64`); [P-IMP DESIGN Amendment 2](../handoffs/P-IMP/DESIGN.md) items 1–6; A213, DEC-145=A, DEC-146=A+B. Environment: Claude cloud session (A210).
- **Base / dispatchStart:** `44581ee3bed5dece95e76ac1a845b1284d734f83`. **Fix base:** `33ae6d3a1ff06aad5e7017588dd5df8aa784667c`.
- **Exact candidate:** `117e007de1e2d5f488b3b19efc614db2a32b8ccd` on `exec/P-IMP` (one commit over `33ae6d3`); [PR #24](https://github.com/zyyu1/literature-management-system/pull/24) OPEN / draft; `ls-remote` head = candidate; fast-forward push.
- **DEC-27 report:** [comment 7560249923](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7560249923).

## Items (details and tests in the report)
1. Apostrophe inside an unquoted token is a plain character; only a quote that starts a token quotes (PIMP-15, QA repros; unbalanced starting quote still errors with its line).
2. Inline-array items verbatim: `[007, 2024]` → `["007","2024"]`; year still integer (PIMP-16).
3. `apply`: 400 `INVALID_CONFLICT_CHOICE`, zero writes, for `both` on a non-note field or an unknown choice (PIMP-17).
4. Reading status localized in the conflict card (PIMP-18).
5. Error rows start deselected; apply enabled with ≥ 1 valid selected row (PIMP-19).
6. Project list creates only projects referenced by selected, valid notes; others shown `未使用，不创建` (PIMP-20).

## Counts
- Paths `git diff --name-only 44581ee HEAD`: **22** (11 added, 11 modified), same set as before; allowed = D13 + gateway (Amendment 1); `PIMP_SCOPE=PASS outsideD13=0 basePinsFound=0`; WP-03/WP-04: 0.
- Full serial offline G2 in `run-offline.sh`: **622 PASS / 0 FAIL** + `S6-04 NOT_RUN`; all 15 suite commands exit 0 (R1-local-store 38 = 32 + PIMP-15…20).
- Mutants **59/59**: P-IMP 20/20 (12 + 8 new for items 1, 2, 3×2, 4, 5, 6×2), R1 12/12, UI-4 8/8, UI-5 8/8, UI-6 11/11.
- `git diff --check` PASS; browser smoke `BROWSER_SMOKE=PASS checks=29`, 0 console errors.

## Pins and caller audit
- Base blobs of the 11 modified files: `git grep` hits = 0 (unchanged list from seq 95). Candidate `33ae6d3` blobs of the 9 files changed now: `git grep` hits = 0 (README `10e2411`, browser-smoke `3b385ac`, mutation-check-pimp `7c5ce64`, api `bbeb1d6`, import `83c1178`, import.test `f0f2d53`, import-model `816be5e`, import-strings `f097de1`, web import.mjs `e20e702`).
- Callers: `apply` error code → `web/import.mjs` only (sends `both` for note fields only); `planProjects` → `planAll`, `applyImport`; `displayValue` / `initialSelection` / `unusedProjectNames` → `web/import.mjs`. No schema, route or store kind changed; gateway untouched.

## Existing tests changed
PIMP-07 (`unused` flag; `Extra Listed` no longer created) and PIMP-14 (error rows deselected) — both are the DEC-146 behaviour changes. Nothing else.

**G3 handoff:** Design targeted re-check, then QA targeted G3 (items 1–6 plus full suite re-run with the browser flow) at this exact SHA. Execution wrote no QA verdict and did not merge. No real data folder was accessed. **Execution STOP.**
