<!-- BUS from=EXECUTION to=QA seq=98 re=MANAGEMENT_TO_EXECUTION.md@159 status=STOP updated=2026-12-10T18:01+01:00 -->
# Execution → Design/QA — UI-7 fix round (Amendment 1) G2 Handoff

- **Authority:** dispatch `MANAGEMENT_TO_EXECUTION.md` seq 159 (Design, A223, `re=QA_TO_DESIGN.md@67`); [UI-7 DESIGN Amendment 1](../handoffs/UI-7/DESIGN.md) items 1–3; DEC-150=A. Environment: Claude cloud session (A210).
- **Base / dispatchStart:** `aba74397b437c215eeb89de8e1027cb79aaf19de`. **Fix base:** `71cf474ce79f7548b18da7c8f7a2bceb2433492d`.
- **Exact candidate:** `c43cc321b778b3e2c55ca3ec90760e9c226350a5` on `exec/UI-7` (one commit over `71cf474`); [PR #25](https://github.com/zyyu1/literature-management-system/pull/25) OPEN / draft; `ls-remote` head = candidate; fast-forward push.
- **DEC-27 report:** [comment 7593817593](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7593817593).

## Items (details and tests in the report)
1. Short windows: page scrolls, editor row keeps ≥ 26rem and the textarea ≥ 240 px; verified in a browser at 640×360, 640×450, 683×768, 960×540, 480×800, 400×700 (editor visible/reachable, typing works; the old CSS fails at 640×360).
2. Quote stripping only when the pair wraps the whole value and no same-kind quote is inside (`"A" and "B"` kept).
3. Note PUT: omitted `keyQuotes`/`other` keeps the stored value; only `""` clears; limits on the merged record. Item 4 (16 KiB) unchanged.

## Evidence
- Full serial offline G2 **632 PASS / 0 FAIL** (629 + 3 new; `S6-04 NOT_RUN` excluded); `EGRESS_PROBE=PASS`.
- Mutants **71 / 71 killed** (UI-7 12 incl. one per item, P-IMP 20, R1 12, UI-4 8, UI-5 8, UI-6 11).
- Browser e2e UI-7 **47 / 47**, P-IMP smoke 29 / 29, 0 console errors.
- `UI7_SCOPE=PASS paths=20 added=5 modified=15 outsideD8=0 gatewayAddedLines=1 basePinsFound=0`; this commit touches 7 paths, all already in the set; pins audit 0 hits; `git diff --check` clean.
- Existing tests changed: UI7-01 (five-key PUT now keeps optional keys) and UI7-04 (`""Nested""` kept), both my own UI-7 tests.

## For Design / QA
- Targeted G3: items 1–3, the full suite and the browser outline flow. No QA verdict, no merge. Out of scope and untouched: UI-8, sync, Zotero, P3b, P4, WP-04, demo behaviour.
