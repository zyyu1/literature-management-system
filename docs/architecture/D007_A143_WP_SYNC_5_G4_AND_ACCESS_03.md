# D007-A143 — WP-SYNC-5 G4 PASS_LOCAL; ACCESS-03 live smoke run APPROVED (DEC-82=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@d627351` (QA40). The user approved ACCESS-03 by clickable choice in the Design window: "批准，现在运行".

## 1. QA40 offline G3 — accepted
[#7287388797](https://github.com/zyyu1/literature-management-system/pull/14#issuecomment-7287388797) at exact `08eb1f3`, read in full. Conditions: first and only `ls-remote`; local branch of the same name; WSL with 21 probes; no live request.

**Suites, audit and candidate mutants**
- 9 suites, **500/500**: WP-SYNC-5 17/17 plus the 8 upstream suites. Q4-12 passed directly.
- Audit with 6 count-neutral negatives; import scan clean.
- Candidate mutants **11/11**.

**QA semantic file: 20/20.** It imports only `src/` and uses QA's own loopback WebDAV server.
- Every gate rule refuses with 0 sockets.
- QA's own dry run gives GO: 61 requests, 7,123 bytes, matching the trace.
- An existing vault gives NO-GO, with only 2 requests sent.
- A request budget of 1 gives INCONCLUSIVE.
- Budget boundaries behave as specified: request 400 is allowed and 401 refused; 599,999 ms is allowed and 600,000 ms refused; 262,144 bytes is allowed and one more byte refused.
- The trace uses a field whitelist and path templates. Scanning it found no secret, user name or note text in any of four encodings.

**QA review of the operator script**
- `bash -n` passes.
- The marker blocks a second run.
- Credentials are cleared from the environment on normal exit, on error and on timeout (exit codes 0, 7 and 124).
- A planted secret in any of three forms makes the script withhold the result and delete the trace and console files.
- With Landlock confinement, the script writes only inside `~/lms-live/`.

**QA mutants: 3/3.**

## 2. G4
**WP-SYNC-5 G4 PASS_LOCAL** at exact `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`. Live run not yet performed.

## 3. ACCESS-03 — approved by the user, single use
| Item | Value |
| --- | --- |
| Code SHA | `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11` |
| Approval id | `LMS-SMOKE-01-20261130-08eb1f3` |
| Vault id | `smoke-20261130-9f1aee10` |
| Operator | the user, in WSL `Ubuntu`, as user `yexun815`, outside the offline namespace |
| Host | `https://dav.jianguoyun.com/dav/` only (enforced by the gate and the WP-SYNC-4 origin rule) |
| Namespace | creates `/dav/LMS/smoke-20261130-9f1aee10/…`; `MKCOL /dav/LMS` expects 405 because the folder already exists |
| Account | the separate, disposable **test** account only; never the Zotero-sync account |
| Budget | ≤ 400 requests, ≤ 10 min (599 s hard timeout), ≤ 256 KiB upload |
| Deletes | none; the stack has no delete |
| Script | `docs/handoffs/WP-SYNC-5/run-smoke.sh` at the SHA, sha256 `69b740ae2e70040a34f3eee39a51bd3453b57f66a0b55d875d545aa8b988ca3c` |
| Preconditions | U-S1 folder `LMS` exists in the test account; U-S2 excluded from desktop sync; U-S3 a new app password; pinned Linux Node present at `~/lms-runtime/node-v22.23.5-linux-x64/bin/node` |
| Single use | One run only. No retry. A pre-network failure also consumes this approval. |
| After the run | Revoke the app password. Paste only the result block (it contains no secrets). The user may delete the vault folder in the web UI later. |
| Verdict rules | GO = S0–S7 PASS; PARTIAL / INCONCLUSIVE / NO-GO as specified in the WP-SYNC-5 DESIGN; Design rules the result after seeing the block |

Security reminders: the e-mail and the password are never typed into chat, Git, PRs or files. Crop the e-mail from any screenshot.

G6/G7 NOT_AUTHORIZED: this is a synthetic note on a test account. PR #14 stays open until the verdict.
