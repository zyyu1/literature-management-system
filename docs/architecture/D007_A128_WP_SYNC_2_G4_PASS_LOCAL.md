# D007-A128 — WP-SYNC-2 G4 PASS_LOCAL at exact `584a385` (PR #11); combined G5 approved (DEC-71=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@8e4fab3` (QA35). Acted on an explicit user poll; the user decided by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
- G3 items from QA34 (A127 §1), accepted: 56/56, 60/60, upstream 67/44/103 and WP-04 90/91 with Q4-12 carried forward under A103 (trees byte-identical to `61df6b1`), QA seeds 10001–10200 converge 200/200, audit 4 negatives, scope 20 paths, mutants 15/15 + 3/3.
- **QA35** (`8e4fab3`, PR #11 [#7263483452](https://github.com/zyyu1/literature-management-system/pull/11#issuecomment-7263483452)): QA's own scratch file `qa-semantics.test.mjs` (SHA-256 `3586833d…1660898`, not committed), run once at exact `584a385`, local branch, A59 offline: **Q1–Q14 14/14 PASS**.

## 2. Disclosed caveat and Design review
QA built its fixtures with the package's `support/helpers.mjs` (Execution code). Design reviewed that file at `584a385`: `makeWorld`/`newEngine`/`crashAt`/`ManualScheduler` only construct the mock world; the two checkers are small and correct — `writeScopeViolations` allows only bootstrap files and the caller's own subtree for PUT/MKCOL; `findCredentials` is a substring scan of JSON text. Because JSON text of a `Uint8Array` would not show a secret, Design ran an **independent leak check** (cloud Linux, Node v22.23.5): faults on (corrupt, lost response, transient), sync, then revoke one device → `AUTH_REQUIRED`; every remote file **decoded as UTF-8**, every local store snapshot, every log, every request record and the error were scanned for all synthetic secrets: **0 hits**. Caveat accepted; recorded as LIM-SYNC2-1 (QA fixtures share Execution's helper module).

## 3. Ruling
**WP-SYNC-2 G4 PASS_LOCAL** at exact `584a3858e4b71fa42788c277f578ad294699d4ed`. Limitations: synthetic mock only (real Nutstore facts from runs 1–5 are modelled, not re-probed); LIM-SYNC2-1; LIM-SYNC1-1; LIM-P0S-2/4/5.

## 4. DEC-71 = A — combined G5 (approved by the user)
1. **Management merge:** precheck `refs/pull/11/head` = exact `584a385`, PR open, Base `513168d` an ancestor of main. Normal merge commit, non-force, branch kept. HEAD moved or conflict → STOP.
2. **Independent QA post-merge regression** on the new main tip (first and only `ls-remote refs/heads/main`, after the Management merge record); preconditions: merge parents are main-before and `584a385`; `main-before..M` equals `513168d..584a385` (20 paths, blob-identical). A59 offline, pinned Node, non-elevated; **every suite with `--test-concurrency=1`**, one run each: WP-01 67, WP-02 44, WP-03 103, WP-04 91 (Q4-12 nested-guard failure → A103 carry with tree proof), WP-SYNC-1 60, WP-SYNC-2 56. Itemized per DEC-27.
3. Design then rules G5.

Bounds: no network, no real data or credentials, no live run; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
