# D007-A116 — P0-STORE R7 G2 ACCEPTED at exact `c6693cc`; targeted G3 released (DEC-59=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@e443df5b561165af5325c1682db5ef0bb8c8571c`. Acted on an explicit user poll; the user decided by clickable choice.

## 1. Evidence
Execution49 (`e443df5`) and PR #9 G2 [#7258334954](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7258334954) at exact HEAD `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`. The R7 evidence commit is `0cc980f` (single parent `6fdbb45`), followed by a docs-only QA_HANDOFF commit. The A59 offline interval ran 15:22:13Z–15:42:25Z.

Results reported in the G2:
- Probes 16/16.
- Full suite 118/118, with P1-13 green.
- Upstream suites run directly: WP-01 67/67, WP-02 44/44, WP-03 103/103, WP-04 91/91.
- P1-19 12/12:
  - X-01 GO at 54 normal + 13 cleanup requests (plan worst case 60/13);
  - X-02 PARTIAL;
  - X-03 to X-06 NO-GO;
  - X-07 INCONCLUSIVE;
  - X-08 to X-10 pass;
  - the regressions are unchanged.
- The writer trace is merged: 38 main + 29 writer events, each with a real pid and status. **This closes LIM-P0S-3 for R7.**
- Audit 275/39/94/314. Mutants 36/36.

Design re-checked:
- `6fdbb45..c6693cc` touches exactly the §5 + amendment files plus QA_HANDOFF.
- `gate.mjs` is additive only (+47/−0).
- `trace.mjs` is additive only (+7/−0).
- P1-12 gains +1 line.
- The old `oracle.mjs` and `verdict.mjs` are untouched.

## 2. Ruling
**R7 G2 ACCEPTED** at exact `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`. **DEC-59 = A: targeted G3 released.**

## 3. QA targeted G3 (independent; exact HEAD only)
1. The first and only `ls-remote` must equal `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`. Run in an A59 offline interval with the pinned Node, non-elevated. Use the A103 carry rule if the host is slow.
2. Full suite at least once; upstream suites run directly with `--test-concurrency=1`.
3. **QA R7 matrix**, using QA's own stubs:
   - ideal stub → GO, with QA counting the requests itself (≤ 84 normal / ≤ 16 cleanup);
   - listing delay of 2 s and of 9 s → PARTIAL, delays recorded;
   - a segment missing at 11 s → NO-GO;
   - a segment changed between N2 and N6 → NO-GO;
   - torn reads: a truncated body, an empty body, and a body mixing old and new → NO-GO;
   - a stale HEAD write accepted → NO-GO;
   - MKCOL 409 for `devices/B/` → `PRECONDITION_RUN_DIR`, no PUT;
   - a write by writer A to B's path is refused by the gate;
   - every request in the merged trace has writer, pid and status, and the trace event count equals the request count at the stub;
   - cleanup leaves the run directory empty;
   - the creates send `If-None-Match: *`, and the oracle passes even when the stub ignores that header.
4. **Regression:** the R6 matrix (PARTIAL 86/6; NO-GO when If-Match is ignored), R5 preconditions, R4 identity, R3 gates, and the canary.
5. **Byte proof:**
   - gate and trace changes are additive only;
   - the old oracle and verdict are unchanged;
   - P1-12 has one added line;
   - the audit changes are exactly 4 paths and the counts 39/314;
   - the R7 plan schema has `probeKind`, the R7 budget is 100/16, and the host literal appears in the expected number of files.
6. Audit positive plus count-neutral negatives. Mutants: 36/36 committed, plus at least 3 QA mutants on R7 rules.
7. Post an itemized G3 on PR #9 and send the QA bus message. No live request, no real credential or e-mail.

Bounds: no authorized live run; run 5 needs G4, a run-5 script, and a new user DEC with a new approval id and a new app password. G6/G7 NOT_AUTHORIZED. P0-STORE BLOCKED.
