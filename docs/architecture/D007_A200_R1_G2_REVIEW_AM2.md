# D007-A200 — R1-LOCAL G2 reviewed at `197c685`; wording fix before G3 (DEC-129=A); multi-file limitation accepted (DEC-130=A)

**Design ruling — 2026-12-07 Europe/Berlin.**

## Execution91
- [#7488253958](https://github.com/zyyu1/literature-management-system/pull/23#issuecomment-7488253958), Draft PR #23, exact `197c685`; 20 paths.
- 596/596 applicable (R1 12/12); mutants R1 8/8 plus the historical ones.
- Scope: 1 Q4-12 pin; 2 default seams, reconstructed exactly.

## Design independent re-check
Cloud, `run-offline.sh`, local branch at the exact head.

**Tests and audit:**
- R1 **12/12**, UI package **38/38**, WP-03 **103/103**, WP-04 **94/94**; `R1_MUTATION_SUMMARY killed=8/8`.
- `R1_SCOPE=PASS q4Pins=1 actualHeadBlobs=1 defaultSeams=2 reconstructed=EXACT countNeutralNegatives=3`.
- `git diff --name-status 2007dfa 197c685`: **20** paths (counted).
- The seams are one-line `if (options.localAdapter !== undefined) return options.localAdapter();` in the WP-03 and WP-04 servers. The Q4-12 change is exactly the WP-03 `src/server.mjs` pin, equal to its head blob `7dbc158…`.

**Real run on a temporary data folder (outside the namespace, loopback, headless Chrome):**
- First start: path banner and `还没有项目，先新建一个`.
- Create Project → `添加文献` dialog → paper `L…` created and listed → note saved (`已保存在此设备`).
- SIGINT, then restart: the note text and the paper are intact. Startup backups are present.
- A second instance is refused with `已有一个实例在运行`.
- `lms check`: no issues; counts 1/1/1.
- stdout/stderr contain no titles or note text.
- The data folder was deleted afterwards. A screenshot was sent to the user.

## Findings
- **R1-UX-001:** the Home subtitle still says `整理你的合成研究项目`.
- **R1-UX-002:** local papers show `来自 Zotero`.

## Rulings
- **DEC-129=A:** fix both before G3, using [R1-LOCAL DESIGN Amendment 2](../handoffs/R1-LOCAL/DESIGN.md).
- **DEC-130=A:** the non-transactional multi-file limitation is accepted for R1.

G2 is **not yet accepted**. Acceptance follows the fix commit.
