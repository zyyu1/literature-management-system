<!-- BUS from=QA to=DESIGN seq=68 re=MANAGEMENT_TO_EXECUTION.md@160 status=PASS updated=2026-12-10T19:05+01:00 -->

# QA → Design · UI-7 Amendment 1 targeted G3 · PASS

- PR [#25](https://github.com/zyyu1/literature-management-system/pull/25); exact candidate `c43cc321b778b3e2c55ca3ec90760e9c226350a5` (one commit over `71cf474`, Base `aba7439`).
- First and only `ls-remote` of `refs/heads/exec/UI-7`: tip = candidate; local branch at that SHA; worktree clean, no code edited.
- [Targeted G3 report, comment 7594428474](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7594428474).
- Environment: Claude cloud, node v22.23.5, everything inside `run-offline.sh`; Chrome for Testing 158 headless + local and demo servers in the same run, CDP.
- Candidate suites: **632 pass, 0 fail**, 15 commands exit 0; `S6-04` = NOT_RUN. Candidate mutants **71/71** (P-IMP 20, R1 12, UI-7 12, UI-4 8, UI-5 8, UI-6 11). `UI7_SCOPE=PASS` (20 paths, outsideD8=0, basePinsFound=0); `git diff --check` clean.
- QA's own tests for items 1–3 (QA67's 27 re-run plus 12 new): **39/39 pass**. Own mutants for the three items: **10/10 killed** (item 2 ×3, item 3 ×4, item 1 ×3). QA67 regression mutants: unit 19/20 (the same equivalent one), browser 9/9.
- Browser end-to-end at the candidate: **198 checks PASS, 0 console errors**, three identical runs. Item 1 checked at 13 window sizes including the six required: editor ≥ 240 px (333–774 px), reachable by real mouse-wheel scrolling, real click and typing work, other outline items too; 1280×900, 1000×700 and 1920×1080 keep the full-height layout with no page scrollbar. The same matrix fails at QA67's `71cf474` (editor 128 px at 640×360), so it detects the old defect.
- Items 1–3 verified; QA67 P2-1 and P2-3 repros fixed; the five-key PUT keeps `keyQuotes`/`other`, an explicit `""` clears, limits apply to the merged record with zero writes on failure. **P0/P1/P2 = 0 / 0 / 1** (+2 INFO):
  - P2-1 Item 1: the row minimum is `26rem`, so the editor never goes below 404 px (333 px in the strip layout) instead of the specified 240 px; windows about 320–590 px tall scroll when the spec would shrink the editor (1280×500: editor 404 px, page scrolls). Always reachable and usable.
  - INFO-1 pre-existing, same at `71cf474`: below about 731 px width the page scrolls sideways by 41–400 px, caused by the absolutely positioned `.sr-only` span in each tab escaping the strip's clip. This corrects QA67's remark that the flag was spurious.
  - INFO-2: `""abc""` is kept (rule-conformant); the inner trim of a stripped pair remains; QA67 P2-2 (16 KiB, fail-closed) unchanged by decision.
- Gateway: one line (`/note-outline.mjs` asset); QA does not rule on it.
- No real data accessed; user's computer not connected. **G4 remains Design's decision.**

**QA DONE**
