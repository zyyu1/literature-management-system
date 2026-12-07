# D007-A206 — R1-LOCAL G3 accepted, UX-R7 by Design walkthrough (DEC-135), G4 PASS_LOCAL; G5 merge approved (DEC-136=A)

**Design ruling — 2026-12-07 Europe/Berlin.** The user decided by clickable choice.

## 1. G3 — ACCEPTED
Exact `18ac91db31408f849e042f5927a38aa0968c76dc`, PR #23.
- **QA60** [#7493253040](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7493253040):
  - 601/601 across 15 suites (S6-04 NOT_RUN); candidate mutants 12/12; QA mutants 3/3;
  - A202 tuple 403 and schema 400 with zero writes and WP-03 parity;
  - dialog `operationId`, retry and schema checks;
  - **Chromium real-browser end-to-end:** create project → add/edit paper → Important → note → restart persistence → detail-page zh⇄en (`手动录入` → `Entered manually`), with 0 page errors.
- **QA61** (PARTIAL) and **QA62** [#7493798267](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7493798267): the A201 storage groups on the exact head:
  - true SIGKILL stages, corruption → read-only;
  - live/stale lock, pre-write backup with 10-file rotation, export, privacy;
  - multi-file failure: 503, then a read-only restart with `UNLINKED_PAPER_RECOVERY_REQUIRED` and export refused.
  - The scratch harness was removed, and the scope audit was re-run as PASS.
  - QA's combined harness CLI start/stop subtest failed in the harness (3/4). Design's own runs (A200, A204) cover start, SIGINT stop and lock release. This is not a product finding.
- P0/P1/P2 = **0/0/0**.

## 2. UX-R7 — Design walkthrough (DEC-135, the user's choice)
The user chose not to try it personally and accepted Design's runs as UX-R7. These are:
- A200: first start, empty state, path banner, persistence, lock, `lms check`;
- A201: wording;
- A204: full browser end-to-end including edit and restart.

Open UX note: the duplicate warning is a native `alert()`. It is cosmetic and is carried to the backlog.

## 3. G4
**R1-LOCAL G4 PASS_LOCAL** at exact `18ac91d`.

**Limitations:**
- multi-file operations are non-transactional; recovery is a read-only start plus manual restore (DEC-130);
- Windows-native and E: drive durability NOT_RUN (WSL only);
- S6-04 NOT_RUN;
- `alert()` for duplicates;
- local papers only (no Zotero import; that is P-IMP);
- no sync (R2).

## 4. DEC-136 = A — G5
1. **Management merges PR #23.**
   - Check: `refs/pull/23/head` = exact `18ac91d…`; Base `8ce67aa` is an ancestor of `main` (Design verified this); the PR is open. Convert from draft if needed; make no other change.
   - Make a normal, non-force merge commit. On any difference or conflict → STOP.
   - Record **M23**.
2. **QA post-merge regression, once (A174 §1 rule).**
   - M23 is an ancestor of the tip, and only `docs/` changes after it.
   - `M23^2` = `18ac91d`.
   - The non-bus path set of `M23^1..M23` equals that of `2007dfa..18ac91d`: **22** paths, counted by Design, with the same blobs.
   - Run each suite once: 67 / 44 / 103 / 94 / 60 / 56 / 47 / 15 / 17 / 8 (S6-04 NOT_RUN) / 10, UI-1 13, UI-2 12, UI package 38, **R1 17**.
3. **Design then rules G5.**

## 5. Not authorized by this ruling
**Merging is not go-live.** Pointing R1 at the user's real folder `E:\learning\lms-data` needs a separate user decision after G5. Until then, every window keeps the rule: never touch the real data folder.
