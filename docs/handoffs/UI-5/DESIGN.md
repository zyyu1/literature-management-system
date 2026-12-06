# UI-5 — Project Literature List (P2) — spec (G1; DEC-112)

**Status:** APPROVED by the user on 2026-12-06 (DEC-112=A, A182); dispatched in Board134.
**Inputs:**
- DESIGN_APPROVED: UI-D004, D004.1 (search/filter/sort only), D004.2, D004.3, D004.3a, D004.3-R1 … R1j, D004.3h, D004.3i.
- UI-AMEND-02.
- BUILD_PLAN P2.
- DEC-111 (2026-12-06): Q1 single-paper reading-status change in the Actions menu with an "all Projects" notice; Q2 loose search; Q3 missing year always last; Q4 search and filter shared across tabs, sort per tab.

## 1. Scope
**Base:** `main` after the UI-4 G5 closes (M20); exact Base in Board134. Branch `exec/UI-5-project-literature`.

**Part A — backend (WP-03-R1c, synthetic contract double, in `packages/wp-03-guarded-r1-writes/`).**
- `GET /projects/{id}/papers` rows add `addedAt` (the Project–paper association time) and `importantMarkedAt` (null when not Important).
- `SET_IMPORTANT true` sets `importantMarkedAt` from the monotonic synthetic clock (UI-4). Re-marking refreshes it; unmarking clears it. **Neither change touches `addedAt`.**
- Distinct synthetic `addedAt`/`importantMarkedAt` values come from a new overlay `docs/handoffs/UI-5/fixtures/ui05.v1.json`, sha256-pinned. Frozen fixtures stay byte-identical. The overlay adds enough synthetic papers that the four sorts, missing years, diacritics and CJK authors are reviewable. **Synthetic data only.**
- Additive only. All WP-01…04, WP-SYNC, UI-1/2/4 tests keep passing unchanged in meaning.
- **Lesson from A175:** before editing, grep every package for pins of WP-03 blobs. The allowed paths include `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs`, under the same rule as UI-4 Amendment 1: only the values of changed WP-03 paths, each equal to the head blob.

**Part B — page, inside `packages/ui-04-projects-home/`** (one app, one gateway).
- A second page `/projects/{id}` with a `返回项目首页` link.
- Each Projects Home card/row gets `打开` (open).
- Page strings join the existing modules (zh-CN default, English switch, UI-AMEND-02 glossary).

**Must not change:** UI-1, UI-2 packages, WP-01/02/04 (except the Q4-12 pin values above), WP-SYNC, `tools/**`, frozen fixtures.

## 2. Behaviour
1. **Layout (UI-D004, D004.2).**
   - Desktop table: 标题, 作者, 年份, 阅读状态, a right-side ☆/★ star, and a `···` Actions menu.
   - Phone (< 720 px): compact cards with title, author summary, year and status; the star at top-right.
   - No horizontal scroll for normal reading.
   - The paper title is plain text in this slice. The detail page arrives in P3; until then, no dead link.
   - Missing year shows `年份未知`. Authors show `A、B 等` beyond two.
2. **Tabs (R1a, R1e, R1f, R1i).**
   - `全部文献 [n]` and `重要文献 [n]`, each with a neutral grey pill.
   - The totals are the unfiltered Project totals. A loading or unknown total shows `…`/`—`, never a guessed 0.
   - The accessible name is, e.g., `重要文献，共 8 篇`.
3. **Search (D004.3a, D004.3h, DEC-111 Q2).**
   - Fields: title, authors, year, DOI of the current Project's papers only.
   - Matching:
     - NFC normalization, case folding and diacritics folding (NFD and removal of combining marks), so `muller` matches `Müller`;
     - whitespace-separated terms must **all** match (AND), each anywhere in any field;
     - year and DOI match as substrings; CJK works by substring.
   - Matched fragments are subtly highlighted. Highlight ranges come from the same matcher and map back to the original text. Original text is never changed.
4. **Filter.** `全部 / 未读 / 在读 / 已读` on the global status, combined with search (AND).
   - The result line shows `显示 N 篇（共 M 篇）` when search or filter is active.
   - Two empty states are distinct: `本项目暂无文献` and `没有符合条件的文献` with `清除搜索和筛选`.
   - Empty Important tab: `还没有重要文献，可在“全部文献”中点击星标标记`.
   - **Search and filter are shared by both tabs** (DEC-111 Q4).
5. **Sort (D004.2, D004.3, R1c, D004.3i, DEC-111 Q3).**
   - Keys: `加入本项目时间`, `出版年份`, `标题` (`Intl.Collator('zh-CN')`), `阅读状态` (未读 < 在读 < 已读), each with ascending/descending.
   - Defaults: All = 加入本项目时间 descending; Important = `标记重要时间` descending. The Important tab additionally offers that key.
   - Each tab remembers its own key and direction for the session only.
   - Missing year sorts **last in both directions**.
   - Ties break on the identity tuple, stable. The order never depends on the UI language.
6. **Important star (R1d, R1g, R1h, R1j).**
   - The star and the Actions menu `标记为重要 / 取消重要` are one operation with a shared pending state.
   - While the write is pending: `保存中…` beside the star; duplicate requests for that association are disabled.
   - On success, the confirmed state and the Important total update, followed by a brief `已保存`.
   - On failure, the previous state stays, with an inline reason and `重试` in that row/card.
   - On `412` or unknown/timeout, re-read the association before offering a retry; never blind-retry.
   - Accessible label: `标记为重要（仅本项目）` / `取消重要（仅本项目）`. Color is never the only signal.
7. **Reading status (DEC-111 Q1).**
   - The Actions menu offers `设为未读 / 在读 / 已读`, with the notice `阅读状态在所有项目中同步`.
   - It uses `If-Match` and the same confirmed-only, pending, failure/Retry and 412/unknown rules as the star.
   - After success, the row, filter results and Project Home counts reflect the new global status.
8. **Not in the Actions menu in this slice:** unlink (P4), Add Papers / Zotero import (P6), Select mode and batches (P4). No disabled placeholders for them.
9. **Accessibility.** Keyboard access to tabs, the table, star and menu; `aria-live` for Saving/success/failure and for result counts; focus is kept on the star/menu trigger after updates (the UI-4 focus rule); 200 % zoom.

## 3. Required tests (Node, WSL `run-offline.sh`)
| ID | Requirement |
|---|---|
| U5-01 backend | `addedAt`/`importantMarkedAt` per association; mark/unmark/re-mark semantics; `addedAt` never changes; per-Project independence; overlay pinned; frozen fixtures byte-identical. |
| U5-02 compatibility | All upstream suites unchanged in meaning; Q4-12 differs only in changed WP-03 pin values, each equal to the head blob. |
| U5-03 search | Normalization, diacritics, AND terms, year/DOI substring, CJK, highlight ranges equal to the matcher's ranges on the original text. |
| U5-04 filter/tabs/counts | Shared search and filter across tabs; unfiltered tab totals; the result line; both empty states; unknown totals never 0. |
| U5-05 sort | 4 (+1) keys × 2 directions; reversal with distinct keys; missing year last in both directions; stable ties; collator independent of UI language; per-tab session memory. |
| U5-06 star and status writes | Confirmed-only; one pending per association across star and menu; failure keeps state + Retry; 412/unknown re-read first; Important total changes, All total does not. |
| U5-07 gateway/strings/navigation | UI-4 guard set on the new route; zh-CN/en parity, glossary, no hard-coded text; Home `打开` → list → back. |
| U5-08 regressions | Every suite incl. UI-4. |

**Mutants (≥ 8, all killed):**
- diacritics folding removed;
- OR instead of AND;
- missing year first in descending;
- search not shared across tabs;
- optimistic star;
- duplicate request while pending;
- re-mark not refreshing `importantMarkedAt`;
- `addedAt` changed by mark.

**Audit:** allowed paths only; count-neutral negatives (including a non-pin Q4-12 line).

## 4. UX-R5 (user, after G3)
Open a Project from Home and check:
- table and phone cards;
- both tabs with counts;
- search: `muller`, a Chinese author, two words, part of a DOI;
- filter, and its empty state;
- the four sorts and both directions, and the missing-year position;
- star mark/unmark, including the Important order after re-marking;
- a reading-status change, then go back to Home and see the counts change;
- the English switch.

## 5. Not in this slice
Detail page and notes (P3); Select mode, batches, unlink, delete (P4); Zotero (P5/P6); persistent preferences.
