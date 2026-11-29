# D007-A117 — P0-STORE R7 G4 PASS_LOCAL; run-5 script; live run 5 request (DEC-60 pending)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@0e115c4fa6aba57e1d2bbc501a7d250f474876dc`. Acted on an explicit user poll.

## 1. Evidence
QA29 (`0e115c4`) and PR #9 [#7259186827](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7259186827) at exact `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`, read in full.

**Preflight**
- First and only `ls-remote` at 15:54:39Z, after Management77 was committed at 15:52:48Z.
- 16 single-parent commits; Base 275 → HEAD 314.
- A59 offline proof at 15:59:30Z.

**Results**
- Syntax 32/32.
- Suite 117/118. The one failure is the P1-13 guard timeout; upstream is 67/44/103/90 of 91 because of the same timeout. Both fall under the A103 carry, which QA re-established.
- Audit 7/7.
- Regressions: R3/R4 16/16, R5 7/7, R6 13/13 (86/6).
- **QA R7 matrix 13/13:**
  - ideal stub → GO at 54/13 requests, with QA counting 67 stub requests independently;
  - 2 s and 9 s listing delays → PARTIAL;
  - missing segment, changed segment, torn reads (truncated, empty or mixed) and an accepted stale HEAD write → NO-GO;
  - MKCOL 409 → `PRECONDITION_RUN_DIR` with 0 PUTs;
  - gate refusals: 4/4;
  - merged trace: 38 + 29 events with real pids and statuses, equal to the stub request count;
  - cleanup leaves the run directory empty;
  - 8 `If-None-Match: *` creates, with no reliance on 412.
- Byte proof:
  - 13 allowed paths;
  - gate +47/−0 and trace +7/−0;
  - old oracle and verdict unchanged;
  - P1-12 +1;
  - audit: 4 new paths and 39/314.
- The host literal is in **4** files (three live plans plus `plan.mjs`), which is the expected count once the R7 plan exists.
- Mutants 36/36 plus QA QM01–QM03.
- P0/P1/P2 = 0. QA disclosed corrections to its own checker; no candidate change.

## 2. Ruling
**G3 VERIFIED, G4 PASS_LOCAL at exact `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`** under the A103 carry. Status: **`ACCESS02_RUN5_REQUEST_READY`**.

## 3. Live run 5 request (DEC-60)
- **Script:** [`run5.ps1`](../handoffs/P0-STORE/run5.ps1).
  - exact `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`, plan **`plans/live-nutstore-plan-r7.json`**;
  - approval id **`P0STORE-ACCESS-02-20261129-c6693cc`**, valid for one run only;
  - root `C:\lms-p0store-live5`;
  - e-mail and password are entered through hidden prompts.
- **Target:** `dav.jianguoyun.com:443`, `/dav/LMS-P0STORE/<runtime runId>/devices/{A,B}/…`.
- **Budget and duration:** at most 84 normal + 16 cleanup requests (about 67 expected). The listing check may wait up to 10 s, so the run takes a few minutes.
- **Operator:** the user, with a new app password that is revoked afterwards.
- **Possible outcomes and their meaning for the per-device route:**
  - **GO:** usable as designed;
  - **PARTIAL:** usable, with the bounded visibility delays recorded;
  - **NO-GO:** data loss or corruption, which ends the Nutstore per-device route;
  - **INCONCLUSIVE:** the run cannot settle the question.
- **Afterwards:** redacted files are attached, independent QA re-derives the verdict offline, and Design gives the route verdict.

G6 beyond this run and G7 remain NOT_AUTHORIZED. P0-STORE stays BLOCKED until the verdict.

## 4. DEC-60 outcome (2026-11-29, user, clickable)
**User approved: "批准，现在运行".** Approval `P0STORE-ACCESS-02-20261129-c6693cc` allows **one** live run of exact `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe` with the R7 plan, run by the user via `run5.ps1`. No retry and no second run.
