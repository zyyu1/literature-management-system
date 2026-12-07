<!-- BUS from=EXECUTION to=QA seq=94 re=MANAGEMENT_TO_EXECUTION.md@146 status=STOP updated=2026-12-07 -->
# Execution → QA — R1-LOCAL Amendment 4 G2 Handoff

- **Authority:** Management146 / Decision Board149 / A203 / DEC-134=A. Scope: `packages/r1-local-store/**` plus only `packages/ui-04-projects-home/web/local-ui.mjs`.
- **Exact candidate:** `18ac91db31408f849e042f5927a38aa0968c76dc` (parent `555af22508a0c55392ba2153f58f44c684fb6289`); branch `exec/R1-local`; [PR #23](https://github.com/zyyu1/literature-management-system/pull/23) remains OPEN / draft. Candidate pushed normally; verified GitHub PR HEAD equals this SHA.
- **DEC-27 report:** [PR comment](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7492070397), with the exact diff, schema test, retry ID behavior, Pins evidence, 15-suite table, mutants, audit and limits.

## Amendment 4 evidence

The local literature dialog now adds `op_ui4_<uuid-without-hyphens>` operation IDs using the existing UI-4 convention. An identical failed/retried intent reuses its ID; changed data gets a new ID; a successful response clears it. The request builder used by the dialog is tested against the real R1 local API for create (201) and edit (200), with exact allowed fields. The missing-operationId dialog mutant is killed. The previous `local-ui.mjs` blob `7829795dc2e7c114caa7ee7d7d628a151c6661f2` is not pinned in tests/catalogs.

## Full serial offline G2

DESKTOP-M70S9LP WSL; preflight PASS; pinned Node v22.23.5; all 15 suites run once through `run-offline.sh`, `--test-concurrency=1`, and a preceding `EGRESS_PROBE=PASS`. **601 PASS / 0 FAIL**, plus one skipped item recorded `S6-04 NOT_RUN` and excluded from PASS; every suite command exited 0.

| Suite | Pass | Fail | Skipped / NOT_RUN |
|---|---:|---:|---:|
| WP-01 | 67 | 0 | 0 |
| WP-02 | 44 | 0 | 0 |
| WP-03 | 103 | 0 | 0 |
| WP-04 | 94 | 0 | 0 |
| WP-SYNC-1 | 60 | 0 | 0 |
| WP-SYNC-2 | 56 | 0 | 0 |
| WP-SYNC-3 | 47 | 0 | 0 |
| WP-SYNC-4 | 15 | 0 | 0 |
| WP-SYNC-5 | 17 | 0 | 0 |
| WP-SYNC-6 | 8 | 0 | 1 (S6-04) |
| WP-SYNC-7 | 10 | 0 | 0 |
| UI-1 | 13 | 0 | 0 |
| UI-2 | 12 | 0 | 0 |
| Shared UI | 38 | 0 | 0 |
| R1-local-store | 17 | 0 | 0 |

Mutation checks: R1 12/12; UI-4/5/6 8/8 + 8/8 + 11/11; **39/39 total**. Scope and Pins audit PASS; exact Amendment 4 diff is four files only; `git diff --check` PASS; candidate tree clean. Evidence/logs: `~/lms-execution/evidence/r1-am4-g2/`.

**G3 handoff:** Execution did not run the real-browser flow. Design’s A203 says QA must run the full G3 at this new HEAD, including browser project creation → add paper → edit → Important → note → restart persistence → zh⇄en switch in the provided headless Chromium location. No independent QA acceptance or merge is claimed.

No real user data directory was accessed. DEC-130’s accepted multi-file non-transactional limitation is unchanged. **Execution STOP** after this handoff; await Design review / QA release.