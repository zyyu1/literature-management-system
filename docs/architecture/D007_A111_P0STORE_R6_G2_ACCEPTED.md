# D007-A111 — P0-STORE R6 G2 ACCEPTED at exact `6fdbb45`; targeted G3 released (DEC-54=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@a04d5494733ff28ea852d6419dc8ea4bd45fe4ce`. Acted on a scheduled poll; the user decided by clickable choice.

## 1. Evidence
Execution46 (`a04d549`) and PR #9 G2 [#7255899642](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7255899642) at exact HEAD `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`. The R6 evidence commit is `c58533b` (single parent `67a3ee7`), followed by a docs-only QA_HANDOFF commit.

Results from the A59 offline interval 12:12:31Z–12:30:18Z:
- probes 16/16;
- suite 106/106, with P1-13 green;
- upstream suites run directly: WP-01 67/67, WP-02 44/44, WP-03 103/103, WP-04 91/91;
- P1-18 W-01…W-07: 7/7. W-01 is PARTIAL at 86 normal and 6 cleanup requests; W-02 is NO-GO stale write at L5; W-03 is NO-GO stale delete at L7; W-04 is INCONCLUSIVE with no guessed If-Match;
- audit 275/35/94/310;
- mutants 32/32.

Design re-checked:
- `67a3ee7..6fdbb45` touches exactly the 10 allowed files plus QA_HANDOFF;
- the `verdict.mjs` diff is exactly the 2 map lines;
- P1-12 gains exactly 1 map line;
- the R6 plan differs from the live plan only in planId and the 2 keys.

## 2. Findings
INFO-1: the audit comments still read 33/308, which is outside the authorized edits. INFO-2: Linux NOT_RUN.

## 3. Ruling
**R6 G2 ACCEPTED** at exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`. **DEC-54 = A: targeted G3 released.**

## 4. QA targeted G3 (independent; exact HEAD only)
1. The first and only `ls-remote` must equal `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`. Run in an A59 offline interval, pinned Node, non-elevated. Use the A103 carry rule if the host is slow.
2. Full suite at least once; run the upstream suites directly with `--test-concurrency=1`.
3. **QA R6 matrix**, using the QA's own stubs and synthetic values:
   - Nutstore-like stub → PARTIAL, reaches L12, QA counts the requests itself (≤ 88 normal, ≤ 12 cleanup), reasons include both waivers;
   - If-Match ignored on PUT → NO-GO stale write;
   - If-Match ignored on DELETE → NO-GO stale delete;
   - read-after-write body mismatch → INCONCLUSIVE, and the QA verifies that no request carries an ETag never observed from a matching read;
   - read-after-write GET returns 404 or 500 → no validator adopted;
   - old plan → CREATE_OVERWRITE@L2;
   - plan-schema negatives;
   - PUT carrying an ETag → no extra GET;
   - in the race step (L6), each writer adopts only its own read-after-write validator.
4. **Regression:**
   - R5 precondition (404/409 → 3/4 calls);
   - R4/R4.1 identity and authenticated-only 401 stop;
   - R3 gates refused with zero transport;
   - canary/Authorization proof — also under the R6 plan.
5. **Byte proof:**
   - everything outside the R6 allowed files is unchanged from `67a3ee7`;
   - `verdict.mjs` changes the map only;
   - P1-12 changes one line;
   - audit edits are exactly as specified;
   - the R6 plan differs from the live plan by planId and the 2 keys;
   - the host literal appears in exactly 3 files.
6. Audit positive plus count-neutral negatives. Committed mutants 32/32 plus at least 3 QA mutants on the R6 rules.
7. Post the itemized G3 on PR #9 and send the QA bus message. No live request, no real credential or e-mail.

Bounds: no authorized live run (run 4 needs G4, a run-4 script and a new user DEC with a new approval id and a new app password); G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED.
