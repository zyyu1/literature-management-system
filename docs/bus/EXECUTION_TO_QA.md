<!-- BUS from=EXECUTION to=QA seq=95 re=MANAGEMENT_TO_EXECUTION.md@152 status=STOP updated=2026-12-09T18:25+01:00 -->
# Execution → Design/QA — P-IMP G2 Handoff

- **Authority:** dispatch `MANAGEMENT_TO_EXECUTION.md` seq 152 (Design, A211); spec [`docs/handoffs/P-IMP/DESIGN.md`](../handoffs/P-IMP/DESIGN.md) D1–D13; DEC-141=A / A209. Environment: Claude cloud session (A210).
- **Base / dispatchStart:** `44581ee3bed5dece95e76ac1a845b1284d734f83` (contains M23).
- **Exact candidate:** `33ae6d3a1ff06aad5e7017588dd5df8aa784667c` on `exec/P-IMP`; [PR #24](https://github.com/zyyu1/literature-management-system/pull/24) OPEN / draft; `ls-remote` head = candidate.
- **DEC-27 report:** [comment 7558860337](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7558860337).

## ⚠ Scope exception (needs Design ruling)
`packages/ui-04-projects-home/src/gateway.mjs` is outside D13 but required for `/import` and the import APIs. **The user approved it in the Execution window on 2026-12-09.** Local-mode routes only (plus `/click-open.mjs` as a shared asset for UX-CLICK); two base lines replaced (timeout, body limit), old defaults kept for every other route; demo mode returns 404 for `/import*`.

## Counts
- Paths `git diff --name-only <Base> HEAD`: **22** (11 added, 11 modified); WP-03/WP-04: 0.
- Full serial offline G2 in `run-offline.sh`: **616 PASS / 0 FAIL** + `S6-04 NOT_RUN`; all 15 suite commands exit 0 (R1-local-store 32 = 17 + 15 new).
- Mutants **51/51**: P-IMP 12/12 (incl. all six D12 mutants), R1 12/12, UI-4 8/8, UI-5 8/8, UI-6 11/11.
- Scope audit `PIMP_SCOPE=PASS`; `git diff --check` PASS; browser smoke `BROWSER_SMOKE=PASS checks=23`.

## Pins list (base blobs, `git grep` hits = 0 for all)
README.md `8d8ec11`, api.mjs `c03788f`, start.mjs `e6cdb7e`, store.mjs `3d5f10a`, store.test.mjs `26380c0`, gateway.mjs `35de41c`, app.mjs `aac8999`, literature.mjs `7ff78df`, local-strings.mjs `229bdd0`, local-ui.mjs `78742fa`, styles.css `43f1159`. One in-package assertion updated: `store.test.mjs` R1-04 export keys now include `imports` (D8).

## Caller audit
New: `POST /api/v1/local-import/preview` and `/apply` → `web/import.mjs`; `GET /api/v1/papers/local/local/{L…}/import-info` → `web/import-panel.mjs` (loaded by `local-ui.mjs` on local paper pages). Changed: export bundle and `lms check` gain `imports` → `local-ui.mjs` export button (checks `ok` only), `bin/lms.mjs`, R1-04. No existing request schema changed.

## For Design re-check (details in the report)
Gateway exception; R1 note-size limits make an oversized mapped note an error row; a new paper needs ≥1 project; error rows start selected; 项目清单 creates every listed missing project.

**G3 handoff:** QA runs the full D12 browser end-to-end at this exact SHA after Design re-check and user DEC. Execution wrote no QA verdict and did not merge. No real data folder was accessed. **Execution STOP.**
