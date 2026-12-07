<!-- BUS from=EXECUTION to=QA seq=92 re=MANAGEMENT_TO_EXECUTION.md@143 status=STOP updated=2026-12-07 -->
# Execution → QA — R1-LOCAL Amendment 2 G2

- Authority: Management143 / Board146 / A200 Amendment 2, DEC-129=A. [Draft PR #23](https://github.com/zyyu1/literature-management-system/pull/23) remains OPEN and draft. Branch `exec/R1-local`, exact candidate **`45d649bf7079cdcf1588cfb828e952da69a7750d`**; one additional commit on `197c685576829dc47b5ad2340797a801126c1464`. Previous candidates/reports retained as history, not current review anchors.
- [DEC-27 itemized G2: two wording fixes, full R1 matrix, raw run logs and evidence hashes](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7489031762).
- R1-UX-001 PASS: local Home subtitle `整理你的研究项目` / `Organize your research projects`, demo wording retained. R1-UX-002 PASS: local source `手动录入` / `Entered manually`; Zotero user/group labels retained. One test per issue, full locale key parity, new ignore-local-source mutant killed by intended assertion.
- Fifteen suites on DESKTOP-M70S9LP WSL: **598 applicable PASS / 0 FAIL**, all exit 0. R1 14/14 = original12 + two wording tests. WP-01–04 67/44/103/94; SYNC-1–7 60/56/47/15/17/8/10; UI-1 13, UI-2 12, shared UI 38. S6-04 native keychain NOT_RUN, excluded.
- Preflight PASS, pinned Node v22.23.5 sha256 `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`. Each test/mutant/audit group preceded by EGRESS_PROBE=PASS, run-offline.sh with serial tests. Evidence: `~/lms-execution/evidence/r1-am2-g2/`.
- Mutants: R1 9/9, historical UI-4/5/6 8/8 + 8/8 + 11/11 (36/36 total). Scope PASS: exactly six incremental wording/test/audit paths; API/store/start blobs unchanged. Cumulative 22 permitted paths; two default seams reconstruct exactly; one authorized Q4-12 pin equals actual head blob; three count-neutral negatives rejected; no WP-03 additions. `git diff --check` PASS, candidate clean.
- No storage semantics, other metadata fields or layout changes; no bus file in candidate, no fixtures/tools/SYNC/UI-1/UI-2 changes. Real data folder untouched. Browser/native Windows/E: durability NOT_RUN by Execution. Non-transactional multi-file limitation unchanged and accepted under DEC-130=A.
- Await Design review/release of complete independent G3 at this new exact HEAD. No independent QA acceptance, merge or go-live claimed. UX-R7, G6/G7, imports, deletion, sync and deployment remain unauthorized.

**EXECUTION STOP.** Wait for the next formal dispatch; do not merge or start real-data use.
