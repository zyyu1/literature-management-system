# D007-A108 — P0-STORE R5 G4 PASS_LOCAL; run-3 script; live run 3 request (DEC-51 pending)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@b50ef3238017eccb45765b91fa8385490baf0387`. Acted on a scheduled poll.

## 1. Evidence
QA25 (`b50ef32`) and PR #9 [#7254766053](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7254766053) at exact `67a3ee791784708d40043c7684f958dee19884ba`, read in full.

**Preflight**
- First and only `ls-remote` at 10:32:03Z, after Management66 was committed at 10:31:00Z; it returned the exact SHA.
- 12 single-parent commits; Base 275 → HEAD 308.
- A59 offline proof at 10:35:21Z with guard and probe around every group.

**Results**
- Syntax 28/28.
- Suite **98/99**. The only failure is P1-13 nested WP-04 Q4-12 → WP-03, with the known guard-timeout signature (LIM-P0S-2).
- Upstream run directly: 67/44/103 and **90/91**. The one WP-04 failure is the same nested-WP-03 guard timeout.
- QA independently re-established the A103 carry: `16f0cb0..HEAD` touches none of WP-01..04, P1-13, the guard or `support/`, and WP-03 run directly is 103/103.
- Audit 7/7.
- Regression 16/16: AUTH-01..08, EARLY-01..04, canary, R3 gates.
- **QA precondition matrix 7/7**: parent 404 and 500 → 3 calls, `PRECONDITION_PARENT_MISSING@L0`; MKCOL 409 and 405 → 4 calls, `PRECONDITION_RUN_DIR@L1`; 207+201 continues; unauthenticated 401 does not stop; mock is unchanged.
- Byte proof: 6 paths against `b2b0082`, and exactly 3 logical edits in the audit file.
- Mutants 28/28, plus QA QM01–QM03.
- P0/P1/P2 = 0.

QA disclosed and corrected its own check, which had expected the audit-line counts to be 3+/3−; the actual diff is 3+/2−. The candidate was not changed.

## 2. Ruling
**G3 VERIFIED, G4 PASS_LOCAL at exact `67a3ee791784708d40043c7684f958dee19884ba`** under the A103 carry-forward rule. P1-13 and WP-04 Q4-12 were **not** green in this interval; they are carried by byte identity from `16f0cb0` and were green in the R5 G2 interval at `fa3c335`. LIM-P0S-2 stays recorded.

Status: **`ACCESS02_RUN3_REQUEST_READY`**.

## 3. Live run 3 request (DEC-51)
- **Script:** [`run3.ps1`](../handoffs/P0-STORE/run3.ps1), the same flow as `run2.ps1` with these settings:
  - exact `67a3ee791784708d40043c7684f958dee19884ba`;
  - approval id **`P0STORE-ACCESS-02-20261129-67a3ee7`**, one run only;
  - root `C:\lms-p0store-live3`;
  - the Node path from run 2 is tried first.
- **Target:** `dav.jianguoyun.com:443`, `/dav/LMS-P0STORE/<runtime runId>/`. U8 is done: the parent folder exists and is empty.
- **Operator:** the user. The user creates a new app password before the run and revokes it afterwards. The e-mail and password are typed only into the run window.
- **If a precondition fails again:** the run stops after 3–4 requests, with nothing created.
- **Outcome handling:** as in A98 §4. Execution attaches the redacted files, independent QA re-derives the verdict offline, and Design rules under A90 §6/§10.

G6 for anything beyond this one run, and G7, remain NOT_AUTHORIZED. P0-STORE stays BLOCKED until the Design verdict.

## 4. DEC-51 outcome (2026-11-29, user, clickable)
**The user approved and chose to run it now ("批准，现在运行").** Approval `P0STORE-ACCESS-02-20261129-67a3ee7` covers **one** live run of exact `67a3ee791784708d40043c7684f958dee19884ba`. The operator is the user, using `run3.ps1`. There is no retry and no second run. G6 beyond this run, and G7, stay NOT_AUTHORIZED.
