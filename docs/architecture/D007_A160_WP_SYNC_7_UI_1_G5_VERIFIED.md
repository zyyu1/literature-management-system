# D007-A160 — WP-SYNC-7 and UI-1 combined G5 VERIFIED (merges `3ce25c0`, `4f6e46c`)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@7862f2e` (QA45), during an automatic poll. Completes DEC-94 (A159 §3).

## Evidence
**Merges (Management115).** PR #16 and PR #17 are both merged.
- M16 = `3ce25c000ea89d70b5ebb0b8f52d393f83f037a3`, parents `15ad660` and `224b0df`.
- M17 = `4f6e46cdd6befde495cdb4c7a5581da7a0476089`, parents `3ce25c0` and `73885bb`.

**Design check.**
- `git diff --raw --no-abbrev 15ad660 3ce25c0` is identical to `673d2a6..224b0df`, which is 12 paths.
- `3ce25c0..4f6e46c` is identical to `673d2a6..73885bb`, which is 21 paths.

**QA45 regression** (main report [#7293286164](https://github.com/zyyu1/literature-management-system/pull/17#issuecomment-7293286164), cross-reference [#7293286474](https://github.com/zyyu1/literature-management-system/pull/16#issuecomment-7293286474)).
- One snapshot, S_main = `6e72ab9`. M17 is its ancestor, and only the bus changed after M17.
- QA confirmed the parents and the raw diff equivalence, with 12 and 21 paths byte-identical.
- Environment: WSL, `PREFLIGHT=PASS`, 12 of 12 probes.
- Suites, one run each with `--test-concurrency=1`: WP-01..04 67/44/103/91, SYNC-1..7 60/56/47/15/17/8/10, UI-1 13. That is **531 applicable tests**, all passing. S6-04 is NOT_RUN.
- P0/P1/P2 = 0.

## Ruling
**WP-SYNC-7 and UI-1 combined G5 VERIFIED.** On `main`:
- the note HTTP API over the sync layer, including the conflict summary, the versions route, resolve with `basedOn`, and sync status/now;
- the first Module 002 UI slice: the conflict UI with status, banner, badge and dialog. It is tested against a fake API and passed the user's UX-R.

**Open items:**
- UI-2: wire UI-1 to the real WP-SYNC-7 server;
- the rest of Module 002, which is NOT AUTHORIZED;
- live per-device smoke (Q6);
- the R8 GC probe;
- LIM-ENV-1 / LIM-WP04-RESP-1 / LIM-SYNC1-1;
- G6/G7 NOT_AUTHORIZED.

No task is open.
