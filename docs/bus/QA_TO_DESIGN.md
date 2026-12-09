<!-- BUS from=QA to=DESIGN seq=67 re=MANAGEMENT_TO_EXECUTION.md@158 status=PASS updated=2026-12-09T20:58+01:00 -->

# QA → Design · UI-7 full G3 · PASS

- PR [#25](https://github.com/zyyu1/literature-management-system/pull/25); exact candidate `71cf474ce79f7548b18da7c8f7a2bceb2433492d` (Base `aba7439`).
- First and only `ls-remote` of `refs/heads/exec/UI-7`: tip = candidate; local branch at that SHA; worktree clean, no code edited.
- [Full G3 report, comment 7563965859](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7563965859).
- Environment: Claude cloud, node v22.23.5, everything inside `run-offline.sh`; Chrome for Testing 158 headless + local and demo servers in the same run, CDP.
- Candidate suites: **629 pass, 0 fail**, 15 commands exit 0; `S6-04` = NOT_RUN. Candidate mutants **68/68** (P-IMP 20, R1 12, UI-7 9, UI-4 8, UI-5 8, UI-6 11). `UI7_SCOPE=PASS` (20 paths, outsideD8=0, basePinsFound=0); `git diff --check` clean.
- QA's own tests (D4 API/store, D5 both profiles and mappingVersion re-plan, D6 quote cases, D1 outline/hash/keyboard models): **27/27 pass**. Own mutants **28 of 29 killed, 1 equivalent** (unit 19/20, browser 9/9).
- Browser end-to-end at the candidate: **117 checks PASS, 0 console errors.** It covers a P09-like mapping-v1 paper re-imported under v2 (核心英文原文 and 其他 filled, no conflict), the outline tablist and ARIA, one visible panel, hash restore (reload, Back/Forward, hostile hash), full-height editor, no text lost on switching, restart, zh⇄en, local chrome in the top bar on all four pages, link styles in all forced states, demo mode at five fields, and UX-CLICK.
- D1–D6 verified. **P0/P1/P2 = 0 / 0 / 3** (+5 INFO):
  - P2-1 D1 narrow/short windows: at 640×450 and 640×360 the top bar takes 380 px and the editor area has 0 px height and cannot be scrolled to (`100dvh` + `overflow:hidden`); usable at 683×768, 960×540, 480×800, 400×700. The 1000 px strip rule itself is met.
  - P2-2 D5 `other`/`keyQuotes` count against the 16 KiB per-field limit: a note with a >16 KiB unmapped section is now an error row `NOTE_TOO_LARGE` (base imported it). Fail-closed.
  - P2-3 D6 quote stripping is positional: `"A" and "B"` becomes `A" and "B`.
  - INFO: weak focus ring (1.95:1) on buttons, tabs and inputs (pre-existing global style, links 5.9:1); no hash written for the default item; a five-key PUT clears the two new fields; mapping-v1 source with nothing new stays without `mappingVersion`; demo `local-info` 404 pre-exists.
- Gateway: one line (`/note-outline.mjs` asset); QA does not rule on it.
- No real data accessed; user's computer not connected. **G4 remains Design's decision.**

**QA DONE**
