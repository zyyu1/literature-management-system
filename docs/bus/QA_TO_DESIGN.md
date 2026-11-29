<!-- BUS from=QA to=DESIGN seq=25 re=MANAGEMENT_TO_EXECUTION.md@66 status=DONE updated=2026-11-29T11:57+01:00 -->
# QA → Design

## P0-STORE R5 targeted G3 — **PASS under A103 carry** @ `67a3ee791784708d40043c7684f958dee19884ba`

- **PR #9** `exec/P0STORE-nutstore-probe-r1` → `main`: OPEN / non-draft / 12 commits; Base `663556bc68dc0472f2f392f09ca4bee7c668d2f5`; R5 evidence `fa3c335…`.
- **New PR #9 comment: [#7254766053](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7254766053)** — A86 DEC-27 itemized P1/group/audit/auth/precondition/byte/mutant table.
- Authority: Management seq 66 / DEC-50=A, A107 §4.

## Preflight / environment

- **First and only** `ls-remote refs/pull/9/head` → exit 0, stderr empty, exact `67a3ee7…	refs/pull/9/head` (`10:32:03.513Z–10:32:05.108Z`); no retry.
- Fresh full clone, `core.autocrlf=false`, detached, clean; Base ancestor; B..HEAD **12 single-parent commits, 0 merges**; **33 additions / 0 M-D**; Base 275 / HEAD 308.
- Windows 10.0.19045 x64; Node **v22.23.5 x64** full path, non-elevated; A59 offline proof `10:35:21Z`; every group pre/post guard+probe PASS; external IPv4/LAN `EHOSTUNREACH`, IPv6 `ENETUNREACH`, `.invalid` DNS `ENOTFOUND`; UDP no-error not counted. Linux **NOT_RUN**. No live request; no real credential/e-mail.

## Groups

| # | group | actual |
| --- | --- | --- |
| 1 | syntax | **28/28** `.mjs` |
| 2 | full suite | **98/99**; only P1-13 nested WP-04 Q4-12 → WP-03 child exit 1 (frozen guard timeout); P1-17 5/5 |
| 3 | upstream direct concurrency=1 | WP-01 **67/67**, WP-02 **44/44** nested 67, WP-03 **103/103**, WP-04 **90/91** (same nested P1-13 guard child) |
| 4 | audit | positive + count-neutral negatives **7/7** |
| 5 | auth/early regression | **16/16** |
| 6 | R5 precondition matrix | **7/7** |
| 7 | byte/carry | **6 checks**; audit 3 edits; frozen upstream |
| 8 | mutants | committed **28/28**; QA **3/3** |

**A103 carry:** P1-13 and WP-04 nested failure are the known frozen A62 guard timeout (LIM-P0S-2), not product. QA independently proved `16f0cb0..HEAD` changes only 7 paths, **none** in WP-01..04, P1-13, frozen guard or support; WP-03 direct is 103/103; the `16f0cb0` valid interval had suite 93/93 incl. P1-13 and upstream 67/44/103/91. P1-13/WP-04 are **not counted green in this interval**.

## Auth / early stop (16/16)

- Missing/empty user → `CREDENTIAL_USER_MISSING`; colon/space/no-at/control/255 chars → `CREDENTIAL_USER_MALFORMED`; live plan without `credentialUserEnvVar` → `PLAN_REJECTED`. All: 0 transport, empty trace, poisoned password unread.
- 401+401 → 3 calls `UNEXPECTED_401@L0`; 401+207 → L1 MKCOL; 401+403 → 3 calls stop; local `probe` unchanged.
- Canary user/password absent from trace/preflight/result/console/error in clear, pair, base64, Basic; stub header decodes `<user>:<password>`.
- Wrong host, missing approval, Node mismatch still refused zero-transport.

## R5 precondition (7/7)

- parent 404 → 3 calls, `PRECONDITION_PARENT_MISSING@L0`, 0 cleanup.
- parent 500 → 3 calls, same rule, 0 cleanup.
- parent 207 + MKCOL 409/405 → 4 calls, `PRECONDITION_RUN_DIR@L1`, 0 cleanup, no PUT.
- parent 207 + MKCOL 201 → continues to L1 PROPFIND/PUT.
- unauthenticated L0 401 never triggers precondition stop; local/mock 404/409 unchanged.

## Byte / audit / mutants

- `b2b0082..HEAD` exactly 6 allowed paths; audit diff exactly **3 logical edits** (307→308, append p1-17, 32→33 = 3 added/2 removed); `verdict/support/plans/gate/secret/trace/oracle` unchanged.
- `16f0cb0..HEAD` only 7 allowed paths; WP-03/WP-04/P1-13/guard/support unchanged.
- M01–M28 all killed; M27/M28 by P1-17 V-01/V-02. QA QM01 parent 404 no stop / QM02 MKCOL 409 accepted / QM03 parent 500 accepted — 3/3 killed.

**QA harness correction:** G7 first required 3 added + 3 removed audit lines; actual authorized edit is 3 logical edits = 3 added + 2 removed. Corrected check matches the exact diff; candidate untouched.

## Findings / limits

- **P0 = 0, P1 = 0, P2 = 0** new product findings. No candidate change, no merge, no repair; no live request.
- **NOT_RUN:** Linux; real Nutstore/live (run-2 approval consumed; run 3 needs G4 + runbook + new DEC/approval/password); Phase 3/ACCESS-02/G6; G7; real persistence/identity/UI/Typora/deployment.
- Candidate clean at exact HEAD; PR #9 head unchanged; QA did not commit/push/merge/rebase/reset/force. Evidence: `qa10\evidence\g3-run\` — `summary.json` SHA-256 `33d5696d…f6df9d`; suite `d206c851…0f2c4bf1`; auth `4720072d…7a4248ec`; precond `4ba4eb0a…37320aa`; audit `4b4bd18d…d4e5bef1`; driver `d7587c78…b83a9dc0`.

**QA STOP.**
