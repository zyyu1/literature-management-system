# D007-A179 — UI-4 Amendment 2 G2 ACCEPTED at exact `e22bb42`; targeted G3 released (DEC-109=A)

**Design ruling — 2026-12-06 Europe/Berlin.** The user decided by clickable choice.

## 1. Evidence
Execution84 / [#7461655664](https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7461655664), at exact `e22bb424b47d8188be1103d1c7569893095a8b9d`. The delta from `21cb241` is 14 paths; the full diff from the dispatch start is still 27.
- UI-4 17/17; mutants 8/8 (adds equal timestamps and dropped focus).
- Audit 26+1, 5 negatives.
- WP-01…04 67/44/103/91; WP-SYNC 60/56/47/15/17/8 (S6-04 NOT_RUN)/10; UI-1 13; UI-2 12 — 560/560.

## 2. Design independent re-check
Cloud Linux, `run-offline.sh`, local branch `exec/UI-4-projects-home` at the exact head.
- UI-4 **17/17**, WP-03 **103/103**, WP-04 **91/91**; `killed=8/8`; `AUDIT=PASS … changedOrAdded=27 … negatives=5`.
- `git diff --name-only 21cb241 e22bb42` = **14** paths (counted), all within §1 + Amendment 1.
- Q4-12 delta: 3 values (WP-03 `README.md`, `src/fixtures.mjs`, `src/model.mjs`), each equal to the head blob.
- Dev server: the three synthetic Projects have distinct `createdAt`/`updatedAt`.
- Driven through Chrome DevTools, "all" view:
  - 最近更新 desc Beta | Alpha | Gamma, asc reversed;
  - 创建时间 desc Gamma | Beta | Alpha, asc reversed;
  - 名称 asc Alpha | Beta | Gamma, desc reversed.

  The three orders differ from each other. Cards read `共 1/2 篇文献`.
- A screenshot was sent to the user.

## 3. Ruling
**G2 ACCEPTED** (DEC-109=A).

**Targeted independent G3:** QA uses its first and only `ls-remote refs/pull/20/head` = `e22bb42…`. QA checks the 14-path delta with its own assertions for UI4-UX-001/QA-001/D-001, plus ≥ 2 QA mutants on the delta. QA re-checks the 3 changed Q4-12 values, runs all 14 suites and the audit, and delivers a DEC-27 report.

No further UX-R (DEC-108). After G3, Design rules G4 and asks the user for G5 approval.
