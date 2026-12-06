# D007-A170 — UI-2 G5 CLOSED (M18 regression PASS); UI-3 G3 accepted, UX-R3 next

**Design ruling — 2026-12-06 Europe/Berlin.** Observed parent `main@9409391` (QA47, QA48). Both runs were made on host DESKTOP-M70S9LP (A169).

## 1. UI-2 G5 — CLOSED
QA47 / [#7459213377](https://github.com/zyyu1/literature-management-system/pull/18#issuecomment-7459213377).
- First and only `ls-remote refs/heads/main` = `ceb3e37`. M18 `7a8f076` is an ancestor; its parents are exactly `58d23d5` and `9df71a3`; `M18..S_main` touches only `docs/`.
- 13 groups in `run-offline.sh`, each with `EGRESS_PROBE=PASS` and serial: 67/44/103/91, 60/56/47/15/17/8/10, UI-1 13, UI-2 7 — **538/538**. S6-04 NOT_RUN (LIM-ENV-1). P0/P1/P2 = 0.
- **Design check:** both comments exist; `git rev-parse 7a8f076^1 7a8f076^2` = `58d23d5`, `9df71a3`; `git diff --name-only 58d23d5 7a8f076` = **20** (counted); the raw path and blob lists of `58d23d5..7a8f076` and `2e7e90a..9df71a3` are identical; `7a8f076..origin/main` touches 0 paths outside `docs/`.

**UI-2 is complete on main.**

## 2. UI-3 G3 — ACCEPTED
QA48 / [#7459330884](https://github.com/zyyu1/literature-management-system/pull/19#issuecomment-7459330884), at exact `ea0581b19b4ee4eba729ca142c2e8e20d111a6be` (first and only `ls-remote refs/pull/19/head`; Design re-confirmed the head).
- Package 12/12 plus 12 upstream suites: **543/543**. S6-04 NOT_RUN.
- QA semantic file 5/5 (seed 26120647, sha256 `9cbe688a…80cccf`). It imports only `web/page-strings.mjs`, `src/sandbox.mjs` and Node built-ins.
- Independent static scan: no hard-coded page text. Default and persistence rules hold, including throwing storage. `en → zh-CN → en` through the real gateway keeps an open dialog's selections and model. A CRLF fixture gives the fixed reason line with no secret.
- Audit 537 + 11, 6/6 negatives. Committed mutants 18/18. QA mutants 3/3; one malformed draft is recorded NOT_RUN and not counted.
- Three operational corrections are disclosed (path CR, scratch device count, audit cwd). None touched the candidate.
- P0/P1/P2 = 0.

**UI-3 G3 PASS accepted.**

## 3. Next
**UX-R3 by the user** (UI-3 DESIGN §4), from an LF checkout of `ea0581b`. G4 requires the UX-R3 pass. G5 then requires a separate user approval.

Bounds unchanged: loopback only; no live request; Module 002 remainder NOT AUTHORIZED; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
