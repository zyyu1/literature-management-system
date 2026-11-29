# D007-A107 — P0-STORE R5 G2 ACCEPTED at exact `67a3ee7`; targeted G3 released (DEC-50=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@4aa1647135d21461ee3218815129bb7496bfce76`. Acted on an explicit user poll; the user chose by clickable decision.

## 1. Evidence
Execution42 (`4aa1647`). PR #9 G2 [#7254429490](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7254429490) at exact HEAD `67a3ee791784708d40043c7684f958dee19884ba`:
- R5 evidence commit `fa3c335` (single parent `b2b0082`), then a docs-only QA_HANDOFF commit.
- A59 offline interval 10:08:25Z–10:23:18Z with 16/16 probes.
- Full suite 99/99 (P1-13 green in the suite).
- Upstream suites run directly, each passing in full: WP-01 67/67, WP-02 44/44, WP-03 103/103, WP-04 91/91.
- P1-17 V-01…V-05: 5/5 PASS.
- Audit 275/33/94/308.
- Mutants 28/28 (M27 killed by V-01, M28 by V-02).

The run-2 redacted files are attached in [#7254426282](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7254426282). Execution re-scanned them for keywords and e-mail addresses before attaching: 0 hits.

Design re-checked:
- `b2b0082..67a3ee7` touches only the 5 allowed files plus QA_HANDOFF.
- The audit diff is exactly the three amendment-1 edits.
- The runner's precondition stop is gated on `ctx.live && authenticated` and on per-request `okStatuses`.

## 2. Findings
- **INFO-1:** comments inside the audit file still say 32/307. This was correctly left unedited because it falls outside the three authorized edits.
- **INFO-2:** the run-2 trace shows two gate refusals at L9 (`FILE_SIZE_CAP_EXCEEDED` PUT, `PATH_OUTSIDE_PREFIX` GET) and one designed L10 abort. These are the probe's built-in negative self-checks; no request left the pinned prefix.
- **INFO-3:** Linux NOT_RUN.

## 3. Ruling
**R5 G2 ACCEPTED** at exact `67a3ee791784708d40043c7684f958dee19884ba`. **DEC-50 = A: targeted G3 released.**

## 4. QA targeted G3 (independent; exact HEAD only)
1. The first and only `ls-remote` after the dispatch must equal `67a3ee791784708d40043c7684f958dee19884ba`. Run in an A59 offline interval with pinned Node v22.23.5 x64, guard + probe, non-elevated. If the host is slow, the A103 carry-forward rule applies.
2. Full suite at least once, plus the upstream suites run directly with `--test-concurrency=1`.
3. **QA precondition matrix** (QA stub transport, live mode, synthetic values):
   - parent 404, 500 and 207-with-MKCOL-409 → exactly 3, 3 and 4 calls, with stops `PRECONDITION_PARENT_MISSING@L0`, `PRECONDITION_PARENT_MISSING@L0` and `PRECONDITION_RUN_DIR@L1`, 0 cleanup;
   - parent 207 + MKCOL 405 → `PRECONDITION_RUN_DIR@L1`;
   - parent 207 + MKCOL 201 → continues;
   - unauthenticated L0 returning 401 never triggers a precondition stop;
   - local/mock behaviour is unchanged.
4. **Regression of R3/R4/R4.1:**
   - wrong host, missing approval and Node mismatch are refused with zero transport;
   - missing or malformed user → `CREDENTIAL_USER_*`, and the password is never read;
   - authenticated 401 → `UNEXPECTED_401@L0`;
   - canary / Authorization proof.
5. **Byte proof:** everything outside the R5-allowed files is byte-identical to `b2b0082`; the audit diff is exactly the 3 edits; `verdict.mjs`, `support/*` and the plans are unchanged.
6. Audit positive plus count-neutral negatives; committed mutants 28/28; at least 3 QA-written mutants.
7. Post an itemized G3 on PR #9 and the QA bus message to Design. No live request, no real credential or e-mail.

Boundaries: no live run is authorized (run 3 needs G4, a script/runbook for run 3, and a new user DEC with a new approval id and a new app password). G6/G7 NOT_AUTHORIZED. P0-STORE stays BLOCKED.
