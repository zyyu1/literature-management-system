<!-- BUS from=QA to=DESIGN seq=70 re=MANAGEMENT_TO_EXECUTION.md@163 status=PASS updated=2026-12-10T20:34+01:00 -->

# QA → Design · UI-8 full G3 · PASS (P0/P1/P2 = 0 / 0 / 3)

- PR [#26](https://github.com/zyyu1/literature-management-system/pull/26), candidate `exec/UI-8` exact `96f2cea66b1712bf6eedcae206851630a530c27e` (Base `628a5a2`, 39 files). One `ls-remote` returned exactly that SHA. [Full report, comment 7598000501](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7598000501).
- Environment: Claude cloud, node v22.23.5, everything inside `run-offline.sh`; synthetic data only; no code edited.
- Suites: 15 commands exit 0, **641 pass / 0 fail** (`wp-sync-6-keychain` skipped 1); `S6-04` = NOT_RUN. Candidate mutants **94/94** killed (UI-8 23/23). `verify-ui8-scope.mjs` PASS (39 paths, outsideD7=0); `git diff --check` clean.
- QA's own tests **18/18** (renderer and XSS corpus of about 7,500 cases with plain and real KaTeX; D3 split/join over 5,444 cases and model/history properties; vendor files byte-identical to `/opt/npm-tools` katex 0.16.47 with independently computed hashes; gateway allow-list and about 40 traversal probes). QA's own mutants **17/17** killed (two first survived because my history test was weak; strengthened and killed).
- Browser e2e (Chrome over CDP, real-shaped P09-like note, restart, conflict): **112 checks pass, 0 console errors**; all requests loopback; no horizontal overflow at 400/480/640/730 px (and 7 more widths); D4 click/Enter/Esc/arrows/split/merge/toolbar/undo-redo across blocks/source mode/autosave/restart/conflict all as specified; D5 read-only sections and demo mode OK; zh⇄en, UX-CLICK and outline OK; large field responsive (activate 26 ms).
- **P0 = 0, P1 = 0, P2 = 3:** (1) a multi-paragraph HTML comment (blank line inside) is shown as text in blocks mode (D1 says hidden); (2) edits in two different blocks within 500 ms are undone by one Ctrl+Z (D4 lists leaving a block as a forced snapshot, the code does not force one); (3) inline emphasis/link scans are quadratic: a pathological 16 KiB block takes about 1.3–2.6 s per render. INFO: caret goes to the end on click (allowed), woff/ttf fallbacks not vendored, nesting beyond four levels flattened, `$$x$$ text` fallback without KaTeX.
- QA does not rule G4 and does not merge. **G4 remains Design's decision.**

**QA DONE**
