# D007-A182 — UI-4 G5 CLOSED (M20 regression PASS); UI-5 approved and dispatched (DEC-112=A)

**Design ruling — 2026-12-06 Europe/Berlin.** Observed parent `main@d108545`.

## 1. UI-4 G5 — CLOSED
Management merged PR #20 as M20 `a7380a5`.

QA53 / [#7462206293](https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7462206293):
- first and only `ls-remote` → `5230f0a`; M20 is an ancestor; only `docs/bus/` after it;
- parents `0d936f5` and `e22bb42`; 27/27 non-bus paths and blobs equal;
- 14 suites **560/560**; S6-04 NOT_RUN; P0/P1/P2 = 0.

**Design check:**
- `git rev-parse a7380a5^1 a7380a5^2` = `0d936f5`, `e22bb42`;
- the raw non-bus path and blob lists of `a7380a5^1..a7380a5` equal those of `f53fc13..e22bb42`;
- the non-bus count is **27**.

**UI-4 Projects Home (P1) is complete on main.**

## 2. UI-5 — approved (DEC-112=A) and dispatched
- Spec: [UI-5 DESIGN](../handoffs/UI-5/DESIGN.md). This authorizes the **P2 slice only**: the Project Literature List plus WP-03-R1c.
- Base **`d108545816d4af5f0ba3066c2c635b66b6d4bb8a`**. Branch `exec/UI-5-project-literature`.
- Host DESKTOP-M70S9LP (`~/lms-execution`), WSL `run-offline.sh`, serial. DEC-27 G2 report, then STOP.
- Q4-12 pin values may change only per UI-5 §1 Part A.

Bounds: loopback only; no live request; no real data or auth; P3–P6 NOT AUTHORIZED; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
