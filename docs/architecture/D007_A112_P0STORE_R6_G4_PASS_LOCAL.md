# D007-A112 — P0-STORE R6 G4 PASS_LOCAL; run-4 script; live run 4 request (DEC-55 pending)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@cff21d5e28c5b7ea9f3fcbb846efd1fe139c7f60`. Acted on a scheduled poll.

## 1. Evidence
QA27 (`cff21d5`) and PR #9 [#7256466934](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7256466934) at exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`, read in full.

**Preflight:** the first and only `ls-remote` ran at 12:47:23Z, after Management71 was committed at 12:46:11Z; 14 single-parent commits; Base 275 → HEAD 310; A59 offline proof at 12:53:01Z.

**Results**
- Syntax 29/29.
- Suite **105/106**. The single failure is P1-13's nested guard timeout (LIM-P0S-2). Upstream: 67/44/103/90 of 91, where the WP-04 failure is the same guard timeout. Both are covered by the **A103 carry**, which QA re-established independently.
- Audit 7/7. Regression R3/R4/R4.1 16/16 and R5 7/7.
- **QA R6 matrix 13/13:**
  - Nutstore-like stub → PARTIAL at 86 normal / 6 cleanup requests (counted by QA);
  - `If-Match` ignored on PUT or DELETE → NO-GO;
  - read-after-write body mismatch, 404 or 500 → no validator adopted and no guessed `If-Match`;
  - old plan → CREATE_OVERWRITE;
  - schema negatives → rejected;
  - PUT returning an ETag → no extra GET;
  - every L6 `If-Match` traced to a clean observed read;
  - plan diff and host literal (3 files) as specified;
  - R6 canary passes.
- Byte proof 7/7. Mutants 32/32 plus QA QM01–QM03.
- P0/P1/P2 = 0.

QA disclosed and corrected its own G7 harness scope (the deliberate negative `If-Match` probes at L7 and L9). The candidate was not changed.

## 2. Ruling
**G3 VERIFIED, G4 PASS_LOCAL at exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`** under the A103 carry rule. Status: **`ACCESS02_RUN4_REQUEST_READY`**.

## 3. Live run 4 request (DEC-55)
- **Script:** [`run4.ps1`](../handoffs/P0-STORE/run4.ps1).
  - exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`, plan **`plans/live-nutstore-plan-r6.json`**;
  - approval id **`P0STORE-ACCESS-02-20261129-6fdbb45`**, one run only;
  - root `C:\lms-p0store-live4`;
  - **the e-mail prompt is now hidden** as well.
- **Target:** `dav.jianguoyun.com:443`, `/dav/LMS-P0STORE/<runtime runId>/`.
- **Budget and duration:** ≤ 88 + 12 requests. The full run includes L6, which runs 5 race rounds with two writer processes, so expect a few minutes.
- **Operator:** the user, with a new app password that is revoked afterwards.
- **Possible outcomes:**
  - **PARTIAL:** route usable only with random-ID files and read-after-write validators;
  - **NO-GO:** `If-Match` not enforced, which ends the Nutstore route;
  - **INCONCLUSIVE:** e.g. read-after-write mismatch or stale visibility.
- **Afterwards:** redacted files are attached, independent QA re-derives the result offline, then Design gives the route verdict.

G6 for anything beyond this run, and G7, remain NOT_AUTHORIZED; P0-STORE stays BLOCKED.

## 4. DEC-55 outcome (2026-11-29, user, clickable)
**User approved: "批准，现在运行".** Approval `P0STORE-ACCESS-02-20261129-6fdbb45` covers **one** live run of exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef` with the R6 plan, run by the user via `run4.ps1`. No retry, no second run.
