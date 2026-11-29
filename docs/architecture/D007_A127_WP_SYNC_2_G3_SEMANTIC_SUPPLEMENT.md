# D007-A127 — WP-SYNC-2 G3 received; QA semantic matrix supplement required (DEC-70=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@5dd1eaf` (QA34). Acted on an explicit user poll; the user decided by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
QA34 (`5dd1eaf`) and PR #11 G3 [#7263292652](https://github.com/zyyu1/literature-management-system/pull/11#issuecomment-7263292652) at exact `584a3858e4b71fa42788c277f578ad294699d4ed`; both read in full, they agree. First and only `ls-remote` = exact; local branch `exec/WP-SYNC-2-sync-cycle`; A59 offline; pinned Node; non-elevated.
- syntax 15/15; WP-SYNC-2 **56/56**; WP-SYNC-1 **60/60**;
- upstream `--test-concurrency=1`: 67/44/103 and WP-04 **90/91** (only Q4-12 nested guard). **A103 carry accepted:** WP-01..04 trees at `584a385` equal `61df6b1` (e52af45 / fadc6a7 / 5db097a / 74ef86b), and WP-03 ran directly 103/103 in this G3;
- **QA convergence:** seeds 10001–10200, 3 devices, faults and crashes on: 200/200, 3583 ops, 42 140 requests, 334 conflict observations;
- audit + 4 count-neutral negatives with dedicated reasons; scope 20 paths; WP-SYNC-1 `+45/−0`, `+33/−0`; no network import;
- mutants 15/15 + QA 3/3 (trust upload, other subtree, bypass single-flight).

## 2. Gap
A126 §4 item 3 required a **QA semantic matrix**. QA used the committed S2-01…S2-08 suite instead and disclosed that it did not write independent assertions. For WP-SYNC-1, QA wrote its own 14-item matrix. The committed suite and the convergence harness are Execution's code; independent assertions on the normative §2/§4 rules are the remaining G3 item.

## 3. Ruling and DEC-70 = A
G3 is **not yet complete**; all other G3 items are accepted and carried forward. QA supplements **only** the semantic matrix at exact `584a385` (first and only `ls-remote refs/pull/11/head` after the Management dispatch; same local branch name; A59 offline; pinned Node; non-elevated). QA writes its **own** test file in a scratch location (not committed to the PR), using only the package's public exports and the mock, with one assertion per row:

| # | Rule (spec §2/§4) |
| --- | --- |
| Q1 | Mock: PUT has no ETag; GET has an ETag; `If-None-Match: *` does not stop an overwrite; stale `If-Match` → 412; MKCOL without parent → 409, existing → 405; DELETE refused and counted |
| Q2 | Bootstrap creates the layout once; a second run issues no new PUT of `vault.json`/`device.json` |
| Q3 | Push: corrupted upload → the HEAD lists a **different** name whose bytes hash-match; the bad file is never listed |
| Q4 | Push: a pre-existing foreign file at the chosen name is never overwritten-and-listed |
| Q5 | Push: HEAD is written with `If-Match` after the first HEAD; `seen` is present |
| Q6 | Pull: with segment 2 of 3 missing, only segment 1 is applied; after it appears, all apply |
| Q7 | Pull: the ETag cache and `seen` do not advance when ingest fails |
| Q8 | Pull: unlisted files (orphans) never enter `state()` |
| Q9 | Crash after segment PUT, and before the local `listed` mark: restart → no op lost, no seq reused, each op listed once |
| Q10 | Visibility delay: a device converges once the delay passes, with no partial state before |
| Q11 | Triggers: N concurrent `syncNow()`/save calls → at most one running cycle plus one coalesced follow-up; nothing after `stop()` |
| Q12 | 401 → `AUTH_REQUIRED`, zero further requests until a new provider; the credential string appears nowhere (store, logs, errors, request records, remote bytes) |
| Q13 | Every request path is under `/LMS/<vaultId>/`; writes only in the own subtree plus bootstrap files |
| Q14 | Delete vs edit across two devices → after sync both retained, edit shown as default, on every device |

Report each row PASS/FAIL with the assertion source quoted by path; publish the file's SHA-256; a FAIL is reported, not fixed. Then Design G4; G5 merge needs the user's approval.

Bounds: no network, no real data or credentials, no live run; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
