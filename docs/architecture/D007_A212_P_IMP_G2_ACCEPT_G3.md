# D007-A212 — P-IMP G2 accepted at `33ae6d3`; gateway exception (DEC-144=A); full G3 released

**Design ruling — 2026-12-09 Europe/Berlin.**

## Execution95
- PR [#24](https://github.com/zyyu1/literature-management-system/pull/24), exact `33ae6d3a1ff06aad5e7017588dd5df8aa784667c`, Base `44581ee`.
- DEC-27 report [#7558860337](https://github.com/zyyu1/literature-management-system/pull/24#issuecomment-7558860337).
- 616/616 (S6-04 NOT_RUN); mutants 51/51 (P-IMP 12/12).

## Design independent re-check
Cloud, `run-offline.sh`, local `exec/P-IMP` at the exact head.

**Diff:**
- `git diff --name-status 44581ee 33ae6d3`: **22** paths (11 added, 11 modified).
- All are in `r1-local-store/**` or `ui-04-projects-home/web/**`, plus `ui-04-projects-home/src/gateway.mjs`. WP-03/WP-04: 0.
- `git diff --check` is clean.

**Tests and audit:**
- R1 **32/32**, UI package **38/38**, WP-03 **103/103**, WP-04 **94/94**.
- `PIMP_MUTATION_SUMMARY killed=12/12`.
- `PIMP_SCOPE=PASS paths=22 outsideD13=0 gatewayException=1 basePinsFound=0`.
- `BROWSER_SMOKE=PASS checks=23`. The checks cover:
  - the import link;
  - UX-CLICK on card and row, by mouse and Enter, with inner controls not navigating and the `打开` link removed;
  - preview counts, skip reason, conflict default `保留系统`, apply and result links;
  - a `使用文件` choice appearing on the detail page;
  - the panel's record, quote and source, rendered as text only, with JCAS fields;
  - zh⇄en on the import page and the panel;
  - persistence across restart;
  - the source folder unchanged;
  - 0 console errors.

**Code read:** the `项目清单` row is selectable on its own. Error rows start **selected**, which blocks apply until they are deselected.

## Rulings
- **DEC-144=A:** the user confirmed the gateway exception (P-IMP Amendment 1). **G2 accepted.**
- **Two preview behaviours are deferred to the user's real-import UX-R** (the user's choice):
  - error rows start selected;
  - a selected `项目清单` creates every listed missing project, including the template's sample.

  These are not defects for G3.
- **G3 is released** at the exact `33ae6d3` (bus seq 153, `to=QA`).
