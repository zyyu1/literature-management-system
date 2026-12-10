# D007-A228 — UI-8 G2 accepted at `96f2cea` (DEC-152=A); full G3 released

**Design ruling — 2026-12-10 Europe/Berlin.**

## Execution99
- PR [#26](https://github.com/zyyu1/literature-management-system/pull/26), exact `96f2cea66b1712bf6eedcae206851630a530c27e`, Base `628a5a2`.
- DEC-27 report [#7596937902](https://github.com/zyyu1/literature-management-system/pull/26#issuecomment-7596937902).
- 641/641; mutants 94/94; browser end-to-end 63/63 with no request leaving loopback.

## Design re-check
Cloud, `run-offline.sh`, at the exact head.

**Diff:** `628a5a2..96f2cea` is **15** non-vendor paths (7 added, 8 modified) plus **24** vendored KaTeX files. All are within D7. `note-model.mjs` is untouched. `git diff --check` is clean.

**Vendor:** the SHA-256 of `katex.min.js`, `katex.min.css` and all `fonts/*.woff2` is **identical** to `/opt/npm-tools/node_modules/katex/dist` (0.16.47), and the `LICENSE` is byte-identical.

**Tests and audit:**
- R1 **57/57**, UI **38/38**, WP-03 **103/103**, WP-04 **94/94**.
- `UI8_MUTATION_SUMMARY killed=23/23`.
- `UI8_SCOPE=PASS outsideD7=0 basePinsFound=0`.
- `UI8_BROWSER_E2E=PASS checks=63`.

**Visual:** a heading, display math (`\log_2`, `\sum`), and a GFM table with inline math and bold, all rendered. The screenshot was sent to the user.

**Execution's points for Design** are accepted, none blocking:
- entering a field focuses its first block rather than auto-opening it;
- undoing Enter-Enter takes two steps;
- render on leave;
- KaTeX inline styles are set through the CSSOM rather than by loosening the CSP;
- read-only task checkboxes.

## Ruling
**DEC-152=A:** G2 accepted. Full **G3** is dispatched (bus 163, `to=QA`).
