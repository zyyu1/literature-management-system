<!-- BUS from=EXECUTION to=QA seq=97 re=MANAGEMENT_TO_EXECUTION.md@157 status=STOP updated=2026-12-09T20:13+01:00 -->
# Execution → Design/QA — UI-7 G2 Handoff

- **Authority:** dispatch `MANAGEMENT_TO_EXECUTION.md` seq 157 (Design, A219/A220); [UI-7 DESIGN](../handoffs/UI-7/DESIGN.md) D1–D8; DEC-148=A. Environment: Claude cloud session (A210).
- **Base / dispatchStart:** `aba74397b437c215eeb89de8e1027cb79aaf19de`.
- **Exact candidate:** `71cf474ce79f7548b18da7c8f7a2bceb2433492d` on `exec/UI-7` (one commit); [PR #25](https://github.com/zyyu1/literature-management-system/pull/25) OPEN / draft; `ls-remote` head = candidate; new branch, no force.
- **DEC-27 report:** [comment 7562775179](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7562775179).

## Delivered (details and tests in the report)
1. D1 detail page: left outline (tablist, one section at a time, full-height editor, `#field=`/`#section=` hash, keyboard, filled dots, <1000px strip, demo mode five fields).
2. D2 local chrome (`本机数据：…`, `导出全部数据`) in the top bar on Home, Literature, Detail, Import.
3. D3 links in body colour, no underline in any state, visible `:focus-visible`, contrast ≥ 4.5.
4. D4 optional note keys `keyQuotes` / `other` (closed schema, unknown key → 400; check/backup/export include them; WP-04 and demo untouched).
5. D5 import mapping v2 (`mappingVersion`; v1 `关键引文` and JCAS §9 → `keyQuotes`; all unmapped content → `other` under `###`; older mapping re-planned).
6. D6 input clean-up (trim + one pair of wrapping quotes; client-side).

## Evidence
- Full serial offline G2 **629 PASS / 0 FAIL** (622 + 7 new, `S6-04 NOT_RUN` excluded); `EGRESS_PROBE=PASS`.
- Mutants **68 / 68 killed** (UI-7 9, P-IMP 20, R1 12, UI-4 8, UI-5 8, UI-6 11).
- Browser e2e **35 / 35** (+ P-IMP smoke 29 / 29), 0 console errors.
- `UI7_SCOPE=PASS paths=20 added=5 modified=15 outsideD8=0 gatewayAddedLines=1 basePinsFound=0`; pins audit: base and candidate blobs, 0 `git grep` hits; caller audit in the report.
- Existing tests changed: PIMP-03, PIMP-12 (semantic change of D5/D1), `browser-smoke-pimp.mjs` selectors.

## For Design / QA
- Six ambiguities resolved conservatively are listed in the report ("Points for Design").
- No QA verdict, no merge. Out of scope and untouched: UI-8, sync, Zotero, P3b, P4, WP-04, demo behaviour.
