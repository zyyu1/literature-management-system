# D007-A207 — R1-LOCAL G5 CLOSED at M23 `1745e8d`; go-live on the user's folder approved (DEC-137=A); next slice P-IMP (DEC-138=A)

**Design ruling — 2026-12-07 Europe/Berlin.** The user decided by clickable choice.

## G5
Management merged PR #23 as **M23 `1745e8d6db64e5dbcff403c456f7405838bf24b1`**, whose second parent is the exact candidate `18ac91d`.

**Design check:**
- the non-bus path set of `M23^1..M23` is **22** paths, with blobs identical to `2007dfa..18ac91d`;
- only `docs/` changes after M23;
- post-merge runs: R1 17/17, UI package 38/38, WP-03 103/103, WP-04 94/94.

**QA63** [#7494656360](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7494656360): A174 §1 PASS; **601/601** across 15 suites (S6-04 NOT_RUN); R1 mutants 12/12; P0/P1/P2 = 0.

**R1-LOCAL G5 CLOSED.** The A206 limitations carry over.

## DEC-137 = A — go-live (user only)
The user runs R1 on **DESKTOP-M70S9LP WSL**:
- from a **dedicated clone of `main` at `~/lms-app`**, never the role clones `~/lms-execution` or `~/lms-qa`;
- with data folder `/mnt/e/learning/lms-data` (Windows `E:\learning\lms-data`).

Design guides the first start in chat.

**The rule for Execution and QA is unchanged:** they never read or write the real folder, and test only with temporary synthetic folders. Backups and exports stay in the data folder, outside Git.

## DEC-138 = A — next slice: P-IMP
The next slice imports the user's template notes (template v1 / profile `v1-jcas`) from `E:\learning\literature notes`. Design drafts the P-IMP spec (G1) next. The user approves it before dispatch.

Until P-IMP is approved, nothing is dispatched. P3b, P4–P6 and R2 remain NOT AUTHORIZED.
