# D007-A118 — P0-STORE live run 5 (R7 per-device): N0–N6 all PASS; PARTIAL only from a probe cleanup defect — provisional, pending offline QA (DEC-61)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@d75223c3b175dc723dfad5405b900d64be092321`. Acted on the user's direct report.

## 1. Facts (user-run `run5.ps1`, ~17:55 local, exact `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`, R7 plan)
- Approval `P0STORE-ACCESS-02-20261129-c6693cc` is **consumed**. Exit 0, `verdict=PARTIAL`, `rule=PARTIAL_LIMITING_CONDITION`, stop `DELETE_UNKNOWN_FILE@N7`, `leakScanHits=0`.
- The trace has 53 request events plus step and verdict events. Writer events carry real pids: N1 21104/21164, N4 21432/20544, N5 3524/14024.

| Step | Live evidence | Result |
| --- | --- | --- |
| N0 | Unauthenticated 401/401; authenticated parent PROPFIND 207; 6 × MKCOL 201 (run dir, devices, A, A/ops, B, B/ops) | PASS |
| N1 | Two writer processes, each 3 × PUT 201 under its own `ops/` with random names; each read-back GET 200 | PASS |
| N2 | Main GETs all 6 segments; body hashes and ETag prefixes equal the writers' read-backs | PASS |
| N3 | PROPFIND Depth 1 on both `ops/` complete at **t = 0** | PASS, no delay |
| N4 | A's HEAD: create 201, then 3 × If-Match rewrite 204, each followed by a read-back with a new ETag; **stale rewrite → 412**; B's HEAD create 201; main reads A's latest HEAD (`feeb…`) immediately | PASS, no delay |
| N5 | A rewrites a 64 KiB HEAD → 204. B's 5 concurrent GETs: 1 × old `feeb…` (complete), 4 × new `d3a3…` (complete) | PASS, no torn read |
| N6 | All 6 segments re-read with unchanged hashes and ETags | PASS, immutable |
| N7 | The first cleanup DELETE (SEGA1) was **refused locally by the probe's own gate** (`refusal` event, `status:null`, no egress) with `DELETE_UNKNOWN_FILE` | UNRESOLVABLE, STOP |

## 2. Analysis
- **Every storage property the per-device model needs was observed live and passed:** unique-name create, cross-device read, immediate listing, single-owner If-Match HEAD rewrite with a stale 412, no torn read, immutability.
- **The N7 failure is a probe defect, not provider behaviour.** The segment names are generated inside the writer child processes. The main process gate's file registry never learned them, so the gate refused to delete files the run itself had created. The stub path did not reveal this because there the writes are registered in-process. Recorded as **LIM-P0S-4**:
  - live directory/collection DELETE is unverified;
  - single-file `If-Match` DELETE was already shown in run 4 (204).
- **Leftovers:** synthetic data remains under `/LMS-P0STORE/<run5 runId>/` — 6 segments, 2 HEADs, 5 directories. The user may delete them by hand once the evidence is archived.

## 3. Ruling (provisional until offline QA)
The probe's mechanical verdict is PARTIAL (`STOP_DELETE_UNKNOWN_FILE@N7`). **Design classification: storage semantics for the per-device model = PASS.** The only open item is LIM-P0S-4, a probe cleanup limitation.

## 4. DEC-61 (user)
1. **A — confirm first.**
   - Execution attaches the run-5 redacted console and trace from `C:\lms-p0store-live5\` after a re-scan.
   - Independent QA re-derives N0–N7 offline. In particular, QA confirms from the trace and exact code that the N7 DELETE never left the gate, and that the writer events account for the budget.
2. **Recorded preference (not yet a decision):** accept the per-device route (GO with LIM-P0S-4) and move on to the app sync-layer design. Deletion and GC are to be tested later, as part of the GC design. The user will be asked again after the confirmation.

Boundaries: no authorized live run; G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED.
