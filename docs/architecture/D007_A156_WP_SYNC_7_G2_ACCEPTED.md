# D007-A156 — WP-SYNC-7 G2 ACCEPTED at exact `224b0df` (PR #16); targeted G3 released (DEC-92=A)

**Design ruling — 2026-11-30 Europe/Berlin.** Observed parent `main@5f29213` (Execution73). Made during an automatic poll; the user decided by clickable choice. Receipt and ruling in one commit (A47 R1).

## 1. Evidence
**Source.** Execution73 and [#7292134409](https://github.com/zyyu1/literature-management-system/pull/16#issuecomment-7292134409) at exact HEAD `224b0dfc485233d81c74ce89059f8b2950cd7b85`, Base `673d2a6` (Board116, including A154 and A155).

**Environment.** WSL; preflight and 14/14 probes passed.

**Results.**
- Syntax: 9/9.
- Suite **10/10**, covering S7-01…S7-09.
- **S7-07:** seeds 7001–7100 give 100/100. Three device servers and two tuples per seed; 500 accepted operations kept; 12,550 loopback requests; 0 DELETE. The cross-device comparison leaves out only `runId` and `thisDevice`, and `thisDevice` is asserted on its own.
- **S7-08:** five 48 KiB versions. 64 versions fit; 65 returns 409.
- **S7-09:** worst-case bodies are delivered byte-identical within 307,200 bytes. One byte over gives `RESPONSE_TOO_LARGE`.
- Upstream suites: 67/44/103/91/60/56/47/15/17/8, with S6-04 NOT_RUN.
- Audit: 472 base paths, 12 additions, 0 replacements; 6 negatives; import rules met.
- Mutants **17/17**.

## 2. Design independent re-check
Cloud Linux, inside `run-offline.sh`, on a local branch at the exact HEAD:
- **Tests:** 10/10.
- **Audit:** `AUDIT=PASS` with the same counts.
- **Mutants:** `MUTATION_SUMMARY killed=17/17`.
- **Imports:** `node:http` appears only in `src/server.mjs`.
- **Scope:** `673d2a6..224b0df` contains the package and `QA_HANDOFF.md` only, 12 paths in total.
- **Code and README:**
  - `NOTE_BODY_RESPONSE_LIMIT = 307_200` is set in the code.
  - The README parity table is present. It marks UNKNOWN/quarantine as dropped and records LIM-WP04-RESP-1.

## 3. Ruling
**WP-SYNC-7 G2 ACCEPTED** at exact `224b0df`.

**Note for G3.** Each test covers a whole S7 group, which gives few tests with dense assertions. QA's semantic file must assert row by row.

## 4. DEC-92 = A — targeted independent G3 (QA, WSL)
**Run conditions.**
- Fetch exact `224b0df` with the first and only `ls-remote refs/pull/16/head`.
- Run on a local branch of the same name.
- Run every group inside `run-offline.sh` with a probe.

**Checks.**
1. **Suites.** The candidate suite plus the 10 upstream suites.
2. **QA semantic file.** It imports only `src/` and QA's own harness. One assertion per row, covering:
   - each envelope rule;
   - each PUT precondition form;
   - `NOTE_IN_CONFLICT` on PUT and on export;
   - the summary has no text and no ETag;
   - the `fieldDigests` are correct;
   - the versions route: current head returns 200, non-head returns 404, the strong ETag;
   - resolve with a wrong `basedOn` returns 412 with the current summary;
   - `KEEP_DELETE_REFUSED` and keep-unreadable refused;
   - the idempotent replay and `OPERATION_ID_REUSE`;
   - write responses never say `synced`;
   - `/sync/status` state transitions and its allowlisted keys;
   - `/sync/now` requires CSRF and coalesces;
   - the 307,200 cap applies only to the note-body routes;
   - Workspace cannot resolve or trigger a sync.
3. **QA's own multi-device HTTP convergence.** At least 50 new seeds (not 7001–7100). Three servers, with faults. Compare without `runId` and `thisDevice`, and assert `thisDevice` per server.
4. **Audit and scans.** The audit with count-neutral negatives, plus the import scan.
5. **Mutants.** 17/17, plus at least 3 QA mutants that touch only `src/`.

Report itemized (DEC-27). Then Design G4, and G5 with the user's approval.

**UI-1** (Board114/115/116 §B) now starts in Execution as Management dispatched it; the G3 does not block it.

**Bounds.** No live request; no real data; G6/G7 NOT_AUTHORIZED; A70/A71 suspended; PR #2/#4 untouched; PR #9 stays OPEN.
