# D007-A221 — UI-7 G2 accepted at `71cf474` (DEC-149=A); full G3 released

**Design ruling — 2026-12-09 Europe/Berlin.**

## Execution97
- PR [#25](https://github.com/zyyu1/literature-management-system/pull/25), exact `71cf474ce79f7548b18da7c8f7a2bceb2433492d`, Base `aba7439`.
- DEC-27 report [#7562775179](https://github.com/zyyu1/literature-management-system/pull/25#issuecomment-7562775179).
- 629/629; mutants 68/68; browser end-to-end 35/35.

## Design re-check
Cloud, `run-offline.sh`, local `exec/UI-7` at the exact head.

**Diff:** `aba7439..71cf474` has **20** paths (5 added, 15 modified), all inside D8 (`r1-local-store/**`, `ui-04/web/**`, `src/note-model.mjs`, and one line in `src/gateway.mjs`). `git diff --check` is clean.

**Tests and audit:**
- R1 **45/45**, UI **38/38**, WP-03 **103/103**, WP-04 **94/94**.
- `UI7_MUTATION_SUMMARY killed=9/9`.
- `UI7_SCOPE=PASS paths=20 outsideD8=0 basePinsFound=0`.
- `UI7_BROWSER_E2E=PASS checks=35`, including the narrow-width strip and demo mode at five fields with no local chrome.
- The P-IMP smoke still passes 29/29.

**Visual:** the outline layout with one section, a full-height editor, filled dots and the local chrome in the top bar. A screenshot was sent to the user.

**Execution's six "points for Design":**
1. v1 unmapped content → `other`;
2. a placeholder-only 关键引文 leaves `keyQuotes` empty;
3. an unknown field → 400 `UNKNOWN_FIELD`;
4. the per-note Markdown export adds the two sections when they are non-empty;
5. D6 clean-up is client-side only;
6. a mapping-v2 re-import replaces its `sources` entry.

All six are **accepted** as consistent with D4–D6. For item 5, server-side normalisation would be stricter; it is noted as a possible follow-up and is not a defect.

## Ruling
**DEC-149=A:** G2 accepted. Full **G3** is dispatched (bus 158, `to=QA`). The QA effort is set to high.
