# D007-A216 — P-IMP UX-R passed with the user's real notes; G4 PASS_LOCAL; merged as M24 `dcd2b75` (DEC-147=A)

**Design ruling — 2026-12-09 Europe/Berlin.**

## UX-R
The user's real import ran on DESKTOP-M70S9LP in `~/lms-app`, at the exact `117e007`, with `/mnt/e/learning/lms-data`.

**Before the import:**
- A stale lock from an unclean stop was taken over with `YES` after confirming that no `lms` process was running.
- `lms check` was clean: 1/1/1/0.
- The startup backup was taken.

**Preview:**
- 1 note (P09, v1-jcas); 3 skipped (two unfilled templates, `使用说明.md`); the project list unchanged.
- `具身智能综述` and `示例项目名` were shown as `未使用，不创建` (Amendment 2 item 6 works on real data).

**Matching:**
- First preview: `新建`, because the user's manual paper had a `P09 —` title prefix and no year/DOI.
- The user set the DOI on that paper; the first try included the YAML quotes, which then did not match.
- With the DOI corrected, the next preview showed `更新`, targeting the existing paper.
- Conflicts were resolved as `使用文件` (research question, reading status).

**Result:** `更新 1`. The detail page shows:
- all five note fields;
- authors, year 2024 and the DOI;
- the `导入信息` panel: note_id, citation_key, volume, issue, pages, type, role, relevance, keywords, last_reviewed;
- 2 quotes with explanation, argument and location;
- the source file and its time.

**The user accepts.**

## G4 / G5
- **P-IMP G4 PASS_LOCAL** at `117e007`.
- **DEC-147=A:** merge.
  - Design marked PR #24 ready.
  - It merged through `gh api … /merge` with `sha=117e007…`, giving **M24 `dcd2b75bc35f1ee493e42b950ccb6054cb0f9518`**.
  - Parents: `b37aa61` and `117e007`.
  - The non-bus path count of `M24^1..M24` is **22**.
- A post-merge regression is dispatched to QA (bus 156).

## Follow-up backlog from real use → next slice **UI-7**
| # | Item | Status |
|---|---|---|
| 1 | Detail page: **left outline** (5 note fields, 引文/导入信息, 文献信息); the main area shows **only the selected section**, with a full-height editor (user choice) | to spec |
| 2 | The metadata panel sits at the bottom; it belongs top right / in the outline | to spec |
| 3 | `本机数据` / `导出全部数据` fall under the note on the detail page | to spec |
| 4 | Link text (titles, `返回…`) uses the browser's purple/blue; should match the body text | **user to confirm** |
| 5 | Unmapped imported content is not stored; decide where to keep it | **user to decide** |
| 6 | Paper DOI/metadata input: strip wrapping quotes and whitespace on save | to spec |
| — | Known limitation: `''` escape plus `,`/`#` in single-quoted YAML is fail-closed (A215) | README |

The user's app clone should return to `main` (now including P-IMP) after the regression.
