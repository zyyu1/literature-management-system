# D007-A183 — UI-5 G2 ACCEPTED at exact `2f3520d` (PR #21); G3 released (DEC-113=A)

**Design ruling — 2026-12-06 Europe/Berlin.** The user decided by clickable choice.

## 1. Evidence
Execution85 / [#7463001026](https://github.com/zyyu1/literature-management-system/pull/21#issuecomment-7463001026), at exact `2f3520d72ef34c40163b504c90be66e7e788443a`. Base `d108545` is an ancestor; the dispatch start is `39891b9`.
- 570/570 applicable: package 27/27, WP-04 91/91; S6-04 NOT_RUN.
- Mutants 8/8 (UI-5) + 8/8 (UI-4).
- Audit 17 paths, 0 mismatches, 3 Q4-12 pins, 5 negatives.

## 2. Design independent re-check
Cloud Linux, `run-offline.sh`, local branch `exec/UI-5-project-literature` at the exact head.
- Package **27/27**, WP-03 **103/103**, WP-04 **91/91**.
- `mutation-check.mjs` 8/8; `mutation-check-ui5.mjs` 8/8.
- `verify-ui5-scope.mjs`: `AUDIT=PASS … changedOrAdded=17 checkoutByteMismatches=0 q4Pins=3 negatives=5`.
- `git diff --name-only 39891b9 2f3520d` = **17** paths (counted), all within UI-5 §1:
  - the overlay;
  - 12 under `packages/ui-04-projects-home/`;
  - 3 WP-03 `src/` files;
  - the Q4-12 file.
- The Q4-12 diff changes exactly the 3 pins of those WP-03 files. Each equals `git rev-parse 2f3520d:<path>`.
- Chrome via DevTools, `/projects/project_synth_alpha`:
  - tabs `全部文献 7`, `重要文献 3`;
  - default order by `addedAt` desc;
  - 出版年份 desc/asc both end with the `年份未知` row;
  - `muller` → `显示 1 篇（共 7 篇）` with `Müller` highlighted in title and authors;
  - `zzzz` → `没有符合条件的文献` + `清除搜索和筛选`.
- A screenshot was sent to the user.
- **P2 note for UX-R5:** the Actions trigger renders as `▶ ···` (a native disclosure marker).

## 3. Ruling
**UI-5 G2 ACCEPTED** (DEC-113=A).

**Independent G3 (QA, DESKTOP-M70S9LP):**
- first and only `ls-remote refs/pull/21/head`; local branch of the same name;
- all suites;
- QA's own semantic file, importing only `packages/ui-04-projects-home/src/` (incl. `literature-model.mjs`), `web/page-strings.mjs` and the WP-03 public server/model, with one assertion per row U5-01…U5-07;
- the Q4-12 3-pin check;
- the audit via `verify-ui5-scope.mjs`;
- mutants 8/8 + 8/8 plus ≥ 3 QA mutants;
- a DEC-27 report.

After G3: UX-R5 by the user (UI-5 DESIGN §4).
