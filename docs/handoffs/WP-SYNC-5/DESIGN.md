# WP-SYNC-5 — first bounded live smoke run of the sync stack (spec, G1; DEC-80)

Authority: A141. Builds on SYNC-1..4 on `main` (A124, A129, A139, A140) and the live-run discipline of P0-STORE runs 1–5 (A98–A119).

This slice has two separate parts:
1. **Offline part (this G1).** Execution builds the smoke driver and its run script, tests them offline in WSL, and then they go through G2 → G3 → G4. Nothing touches the network.
2. **Live run (later, separately approved).** After G4, Design writes an ACCESS packet. The **user** decides on it by clickable choice in a new DEC. The approval names the exact SHA, host, namespace, approval id and operator. Only then does the user run the script **once**. Each approval id is good for one run: no retry and no second run.

Base: `main` at the Board104 commit. New branch `exec/WP-SYNC-5-live-smoke`, new PR. The PR is **not merged** until the live verdict, the same treatment PR #9 received.

## 1. User preparation (before the live run; listed now so it can be done early)
| Step | What |
| --- | --- |
| U-S1 | In the Nutstore web UI of the **test account** (never the Zotero-sync account), create an empty top-level folder named exactly **`LMS`**. Nutstore needs an existing parent; the engine creates only `/LMS/<vaultId>/…`. |
| U-S2 | In the Nutstore desktop client, **exclude `LMS` from desktop sync** (Q3). The desktop client must not touch the vault. |
| U-S3 | Right before the run, create **one new app password** for this run. It is typed only into the script's hidden prompt and **revoked right after the run**. |
| U-S4 | After the run, the user may delete `/LMS/<vaultId>/` in the web UI. The stack itself never deletes anything (LIM-P0S-4). |

## 2. Scope (new package only: `packages/wp-sync-5-live-smoke/`)
| Path | Responsibility |
| --- | --- |
| `src/gate.mjs` | Live gate. **Every check runs before any socket**, and any failure refuses the run:<br>• `LMS_LIVE_APPROVAL_ID` must match `^LMS-SMOKE-01-\d{8}-[0-9a-f]{7}$`, and its sha7 must equal the checked-out HEAD;<br>• the working tree must be clean;<br>• the base URL must be exactly `https://dav.jianguoyun.com/dav/`;<br>• the vault id must be fresh (`smoke-<yyyymmdd>-<random 8 hex>`);<br>• user and secret must come only from the environment variables `LMS_WEBDAV_USER` and `LMS_WEBDAV_PASSWORD`, both non-empty. |
| `src/smoke.mjs` | Scenario with **two simulated devices A and B** in one process. Each has its own `LocalStore`, `SyncEngine` and `NoteService`, plus WP-SYNC-4 `createHttpTransport` and the memory credential store. In this smoke both devices use the same app password; Q6 per-device passwords come later. Steps:<br>**S0** bootstrap A and B;<br>**S1** A creates a note with every WP-04 text feature (TAB, CRLF, CJK, emoji, Markdown);<br>**S2** A syncs;<br>**S3** B polls until it sees the note, then checks byte identity and revision;<br>**S4** A and B edit concurrently and both sync;<br>**S5** both devices show the same conflict;<br>**S6** B resolves by fields;<br>**S7** both converge to one head.<br>Visibility polling: capped exponential backoff, at most **120 s** per wait. |
| `src/budget.mjs` | Hard caps: **≤ 400 HTTP requests**, **≤ 10 min** wall time, **≤ 256 KiB** uploaded in total. Reaching a cap stops the run as INCONCLUSIVE. |
| `src/trace.mjs` | Trace records hold seq, device, method, **path template** (vault id replaced by `<vault>`), status, ms and step. No secret, no user name, no note text, no header values. Results per step: PASS, FAIL or NOT_REACHED. Overall verdict: **GO** (S0–S7 PASS), **PARTIAL**, **INCONCLUSIVE** (budget, timeout or network) or **NO-GO** (a semantic FAIL). |
| `support/` | Test-only material. The offline harness runs the same scenario against the WP-SYNC-4 loopback fake server in **dry-run mode**, using loopback HTTP and a fixed synthetic approval id. |
| `docs/handoffs/WP-SYNC-5/run-smoke.sh` | WSL bash run script for the user. Steps in order:<br>1. one-run marker in `~/lms-live/smoke-01.marker`; if it exists → stop;<br>2. clone, check out the exact SHA, check the tree is clean;<br>3. pinned Linux Node by full path, with a sha256 check;<br>4. hidden prompts (`read -s`) for e-mail and app password;<br>5. `export` only into the child process;<br>6. `unset` both values in a `trap … EXIT`;<br>7. **live run outside the offline namespace**; the HTTP transport's origin rule limits it to Nutstore;<br>8. afterwards, a **leak scan** of the trace and console (clear text, URL-encoded and base64 forms of e-mail and password; counts only);<br>9. a result block for the user to paste. |
| `scripts/verify-candidate-scope.mjs`, `scripts/mutation-check.mjs` | Audit (named branch, count-neutral negatives, import rule: no `node:http/https/net/dns/tls/child_process` in this package's `src/`; network goes only through WP-SYNC-4) and mutants. |
| `test/*.test.mjs`, `README.md` | Tests and docs. |

Docs: `docs/handoffs/WP-SYNC-5/QA_HANDOFF.md`, `docs/handoffs/WP-SYNC-5/run-smoke.sh`.

**Constraints:**
- zero changes to existing packages;
- no files in `tools/offline/`;
- **no live request by Execution or QA, ever**;
- all tests run inside `run-offline.sh`.

## 3. Required offline tests
| Group | Cases |
| --- | --- |
| S5-01 gate | Each gate rule refused before any socket: no or bad approval id, sha7 mismatch, dirty tree, other base URL, missing credentials, reused vault id. A connection counter proves zero sockets. |
| S5-02 dry-run GO | Full S0–S7 against the loopback fake with visibility delay → GO; trace schema exact; no secret or user name in the trace (decoded scan). |
| S5-03 verdicts | Injected outcomes → PARTIAL, INCONCLUSIVE (budget hit, 120 s wait exceeded, reset storm) and NO-GO (bytes differ, no conflict, no convergence). |
| S5-04 budget | Each cap stops the run at the right point; the request count is exact. |
| S5-05 run script | `bash -n`; a dry-run with a fake node path refuses outside the real flow. The marker blocks a second run. The environment is unset on exit, both normal and error (proved with a child `env` dump in the test harness). The leak scan finds planted secrets in all three forms and reports counts only. |
| S5-06 zero delete | No DELETE in any trace; the transport has no `delete` method. |

**Mutants (≥ 10),** for example: skip the sha7 check; allow another base URL; log a header value; skip `unset`; no request cap; treat a timeout as GO; reuse the vault id; leak the user name into the trace; skip byte comparison at S3; no marker check.

## 4. Gates
- **G2:** Execution, in WSL inside `run-offline.sh`, including all eight upstream suites.
- **G3:** independent QA, with its own semantic file importing `src/` only.
- **G4:** Design, plus the **ACCESS-03 packet**: exact SHA, approval id, operator = user, host, namespace `/dav/LMS/<vaultId>/`, the U-S steps, budget, stop rules and verdict rules.
- **ACCESS DEC:** the user.
- **One live run:** the user.
- **Design verdict.**

Merge of PR #14 (or whichever number it gets) is decided after the verdict. G6/G7 remain NOT_AUTHORIZED: this is a synthetic note on a test account, not real data.
