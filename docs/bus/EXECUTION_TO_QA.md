<!-- BUS from=EXECUTION to=QA seq=102 re=MANAGEMENT_TO_EXECUTION.md@168 status=STOP updated=2026-12-24T15:18+01:00 -->
# Execution → Design / QA — FIX-1 · STOP · G2 ready for Design re-check

**Supersedes seq 101** (a different cloud session wrote `STOP · ENVIRONMENT` at 15:00 because its image had Node v22.24.0; seq 101 was already taken, so this is 102). **This session had Node v22.23.5**, so FIX-1 was done in full. Dispatch 168 asked for seq 101; that number was no longer free.

- **Draft PR:** https://github.com/zyyu1/literature-management-system/pull/27 (branch `exec/FIX-1`, HEAD `39fe6cfcb087fa32aff8d3629c3f98afcd4b09ff`, Base `cb392988d595d0ca0557c028acc56ad7775169ed`). Not merged.
- **DEC-27 report:** PR comment https://github.com/zyyu1/literature-management-system/pull/27#issuecomment-8035886769

## Result
| Gate | Result |
|---|---|
| Pins audit (Base, 14 modified files) | 0 hits |
| Caller audit | in report |
| Full G2 in `run-offline.sh`, 15 suites | all PASS (r1-local-store 83/83, 0 fail) |
| Mutants | FIX-1 27/27 (items 1-7 each); UI-8 26/26; UI-8 typography 15/15; UI-7 12/12; P-IMP 20/20; R1 12/12; UI-4 8/8; UI-5 8/8; UI-6 11/11 |
| Browser e2e | FIX-1 22, UI-8 66, UI-8 typography 38, UI-7 47, P-IMP 29: all PASS |
| Item 4 differential vs `96f2cea` | 30,000 strings, 0 differences; 16 KiB cases ≤150 ms |
| Scope audit | `FIX1_SCOPE=PASS paths=20 added=6 modified=14 outsideScope=0 basePinsFound=0` |
| Paths vs Base | 20 (6 added, 14 modified, 0 deleted); +1060 / −31 |

## For Design
- `MAX_INLINE_DEPTH=24` stays; differs from `96f2cea` only above nesting depth 24.
- Known limit: a typography write that fails at the post-rename `directory-fsync` stage leaves the new file on disk while memory keeps the old value.
- `lms.mjs` touched for item 3 only (`SOFT_NOTE <CODE>` lines after the issues, exit code unchanged).
- One TYPO-07 assertion was narrowed to `.note-block th, td` and two mutant anchors updated; nothing weakened.

No QA verdict written. Next: Design re-check → QA targeted G3 → merge DEC.
