# D007-A176 — UI-4 G2 ACCEPTED at exact `21cb241` (PR #20); targeted G3 released (DEC-107=A)

**Design ruling — 2026-12-06 Europe/Berlin.** Observed parent: Execution83 on main. The user decided by clickable choice.

## 1. Evidence
Execution83 / [#7461035457](https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7461035457), at exact `21cb241cd110f69cf2207012b0ce68a71651170c`; Base `9a0b158` and dispatch start `f53fc13` are both ancestors.
- Host DESKTOP-M70S9LP, `PREFLIGHT=PASS`, 16 probed groups, serial.
- UI-4 14/14; mutants 6/6.
- Audit: 26 product paths + 1 amendment path, 0 byte mismatches, 5 negatives (one rejects a non-pin Q4-12 change).
- WP-01…04 67/44/103/**91**; WP-SYNC 60/56/47/15/17/8 (S6-04 NOT_RUN)/10; UI-1 13; UI-2 12.

## 2. Design independent re-check
Cloud Linux, inside `run-offline.sh`, local branch `exec/UI-4-projects-home` at the exact head.
- UI-4 **14/14**; WP-03 **103/103**; WP-04 **91/91**.
- `mutation-check.mjs`: `killed=6/6`.
- `verify-candidate-scope.mjs`: `AUDIT=PASS … productPaths=26 amendmentPaths=1 changedOrAdded=27 checkoutByteMismatches=0 negatives=5`.
- `git diff --name-only f53fc13 21cb241` = **27** paths (counted). They are all under `packages/ui-04-projects-home/`, `packages/wp-03-guarded-r1-writes/` (9) and `docs/handoffs/UI-4/`, plus the one Q4-12 file.
- The Q4-12 diff changes exactly **9** values. Each equals `git rev-parse 21cb241:<path>` for the 9 WP-03 paths.
- Headless Chrome at 1280 and 390 px: page title `项目`, search, card/list switch, `最近更新` + `降序`, archive view `进行中`, `新建项目`; cards show description, 未读/在读/已读 counts and progress (0 % for Alpha, 50 % for Gamma). Sent to the user as a preview.
- **P2 wording note for UX-R4:** the total reads `篇文献 2`; natural Chinese would be `共 2 篇文献`. This is not blocking. The user decides at UX-R4.

## 3. Ruling
**UI-4 G2 ACCEPTED** at exact `21cb241` (DEC-107=A).

**Targeted independent G3 (QA, DESKTOP-M70S9LP, WSL).** QA must:
- use the first and only `ls-remote refs/pull/20/head`;
- work on a local branch of the same name, everything inside `run-offline.sh`;
- run the UI-4 suite plus WP-01…04 (WP-04 91/91), WP-SYNC-1…7, UI-1 and UI-2;
- write **QA's own semantic file**, importing only `packages/ui-04-projects-home/src/`, `web/page-strings.mjs` and the WP-03 public server/model exports, with its own seeds and one assertion per row U4-01…U4-07: new fields and global counts, `SET_DETAILS` with `If-Match`/412, `updatedAt` events, search/sort/progress, gateway guards, string parity, confirmed-only UI;
- check the Q4-12 amendment independently: exactly 9 values, each equal to the head blob;
- run the audit and its negatives;
- run mutants 6/6 plus ≥ 3 QA mutants;
- deliver a DEC-27 report.

After G3 PASS: UX-R4 by the user (UI-4 DESIGN §4). G4 needs G3 PASS and UX-R4.

Bounds unchanged: loopback only; no live request; only P1 authorized; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
