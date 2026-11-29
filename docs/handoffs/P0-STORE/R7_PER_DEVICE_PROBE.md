# P0-STORE R7 — per-device single-writer probe (spec; DEC-58)

Authority: A115, [P0STORE2_PER_DEVICE_MODEL](../../architecture/P0STORE2_PER_DEVICE_MODEL.md) §4. Base: PR #9 exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef` on `exec/P0STORE-nutstore-probe-r1`. Normal (non-force) commits only. **No live request, no real credential or e-mail.** Synthetic values only.

## 0. Principle
**No file is ever written by two processes.** R7 measures only what the per-device model needs:
- unique-name creates;
- listing;
- single-owner HEAD rewrites;
- torn reads;
- immutability;
- cleanup.

Every request made by every process is traced, which closes LIM-P0S-3 for R7.

## 1. Run layout (under `/dav/LMS-P0STORE/<runId>/`)
```
devices/
  A/HEAD.json   A/ops/seg-<n>-<rand>.json   (owned by writer process A)
  B/HEAD.json   B/ops/seg-<n>-<rand>.json   (owned by writer process B)
```

## 2. Steps (new step ids N0–N7; the existing L0–L12 code paths stay intact for the old plans)
| Step | Who | What | Pass criterion |
| --- | --- | --- | --- |
| N0 | main | the R3–R5 preflight and preconditions. L0-equivalent: the unauthenticated 401s plus the authenticated parent PROPFIND 207. MKCOL of the run dir, `devices/`, `A/`, `A/ops/`, `B/`, `B/ops/` | each MKCOL returns 201; otherwise PRECONDITION STOP |
| N1 | A and B concurrently, behind a file barrier | each creates **3** segments of about 2 KiB with **unique random names** in **its own** `ops/` (no `If-None-Match`). Each 2xx is followed by one owner read-back | every PUT is 2xx; each read-back body hash equals the written hash |
| N2 | main | GET all 6 segments | every hash matches what was acknowledged |
| N3 | main | PROPFIND Depth 1 on `A/ops/` and `B/ops/` at t = 0, 2 s, 10 s, stopping early once complete | all 3 + 3 names are listed; record the first time they are complete |
| N4 | A, then main | A creates `HEAD.json` and adopts a validator from a read-back (VALIDATOR_FROM_READ is **expected**, not limiting). A then makes 3 sequential If-Match rewrites, each with a read-back. Next, A sends one deliberately stale If-Match rewrite. Main reads A's HEAD | the rewrites return 2xx; **the stale write gets 412**; main sees the latest HEAD within 10 s (record the delay) |
| N5 | A and B concurrently | A rewrites its HEAD with a body of about 64 KiB (If-Match) while B GETs A's HEAD 5 times in a loop | every one of B's bodies equals exactly the old or the new hash; none is empty or partial |
| N6 | main | GET all 6 segments again | hashes are unchanged (immutability) |
| N7 | main, cleanup budget | DELETE the 6 segments and 2 HEADs with If-Match from validators already observed, then the directories (DELETE on a collection is allowed **only** for directories this run created, deepest first) | every DELETE returns 2xx or 404; a final PROPFIND shows the run directory empty or gone |

## 3. Verdicts (new oracle and verdict modules for R7; old modules untouched)
- **NO-GO:** an acknowledged segment is missing after 10 s, or its bytes changed; a torn or partial read in N5; a stale HEAD write accepted in N4; a segment or HEAD of one writer changed by the other.
- **INCONCLUSIVE:** a STOP before N5 completes; read-back mismatches that make validators unusable.
- **PARTIAL:** everything correct, but listing or HEAD visibility needed > 0 s and ≤ 10 s, or cleanup could not be verified.
- **GO:** everything correct with immediate visibility.

VALIDATOR_FROM_READ and the missing PUT ETag are expected provider facts. They are **not** limiting for R7.

## 4. Budget and plan
- New plan `plans/live-nutstore-plan-r7.json` with `probeKind:"per-device"`, the same host, port and prefix rules, and `credentialUserEnvVar`.
- Budget: **maxRequests 100, reservedCleanup 16**, so the normal ceiling is 84.
- Execution reports the exact worst-case count with the stub. It must be ≤ 84 normal and ≤ 16 cleanup; if not, STOP and report to Design.
- Writer processes get delegated tokens exactly as in L6. **Each writer writes its own trace file**, and the main process merges these into the main trace with `writer`, `pid`, `seq`, `method`, path template, status, body hash and validator prefix.

## 5. Allowed changes (exhaustive)
- `src/runner.mjs`: R7 dispatch, N0–N7, writer trace merge.
- New `src/oracle-r7.mjs` and `src/verdict-r7.mjs`.
- `src/plan.mjs`: accept `probeKind:"per-device"` only together with the R7 schema; directory and file templates for `devices/{A|B}/…`; the new budget values only for R7.
- `src/gate.mjs`, **limited to:**
  - MKCOL on the R7 plan's listed subdirectories under the run directory;
  - PROPFIND Depth 1 on those directories;
  - DELETE on those collections, deepest first, cleanup only.

  Every existing gate rule and test stays unchanged.
- New `plans/live-nutstore-plan-r7.json` and new `test/p1-19-per-device.test.mjs`.
- `scripts/mutation-check.mjs`.
- `scripts/verify-candidate-scope.mjs`: only the approved-additions list and its counts (4 new paths: oracle-r7, verdict-r7, R7 plan, P1-19; 35 → 39; HEAD 310 → 314).
- `test/p1-12-live-inert.test.mjs`: only one map line for the R7 plan.
- `README.md`, `docs/handoffs/P0-STORE/QA_HANDOFF.md`.

Everything else, including `support/*`, `secret.mjs`, `trace.mjs`, `oracle.mjs`, `verdict.mjs`, all existing plans and all other existing tests, stays **byte-identical to `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`**. If anything else needs to change, STOP and report to Design.

### §5 amendment 1 (2026-11-29; A115 §4: Design spec omissions reported by Execution48)
1. **PUT condition (gate unchanged for PUT).** The N1 segment creates and the first N4 `HEAD.json` create send **`If-None-Match: *`**. This satisfies the existing gate rule "exactly one condition". Unique random names make collisions impossible, and Nutstore is known to ignore the header (A110), so **the R7 oracle must not depend on any 412 for these creates**. A 2xx followed by a matching read-back is the pass criterion. The gate's PUT rules stay **unchanged**; no PUT exception is added.
2. **Trace schema.** `src/trace.mjs` may change **only** to accept two **optional** fields on `request` events:
   - `writer` (integer 1 or 2, or absent for the main process);
   - `pid` (positive integer).

   Every other field, every redaction rule and every existing event type stays unchanged. Existing tests must pass unchanged. Writer processes record their own request events through the same trace module, and the main process merges them into the single trace file, in `seq` order, after each round. `trace.mjs` is therefore added to §5, limited to this change.

## 6. Required tests (stub transport)
- **X-01:** an ideal per-device stub (no PUT ETag, GET ETag, If-Match enforced, immediate listing) gives **GO**. Report the exact request counts.
- **X-02:** listing delayed 2 s gives **PARTIAL** with the delay recorded.
- **X-03:** a segment missing after 10 s gives **NO-GO**.
- **X-04:** segment bytes altered at N6 give **NO-GO**.
- **X-05:** a torn or partial body at N5 gives **NO-GO**.
- **X-06:** a stale HEAD write accepted gives **NO-GO**.
- **X-07:** MKCOL of `devices/A/` returns 409, so the run stops at N0 with `PRECONDITION_RUN_DIR`, makes no PUT, and verdict is INCONCLUSIVE.
- **X-08:** the merged trace contains every writer request with writer, pid and status. A trace event carrying any other new field is still rejected.
- **X-09:** gate negatives:
  - MKCOL, PROPFIND or DELETE outside the R7-listed directories is refused;
  - DELETE on a collection outside cleanup is refused;
  - the old plans still refuse collection MKCOL beyond the run directory.
- **X-10:** cleanup leaves the run directory empty or gone.
- **Regression:** the old live plan and the R6 plan produce their existing results (CREATE_OVERWRITE and the R6 PARTIAL stub).
- **Mutants:**
  - **M33:** the other writer's path is accepted. Must be killed by X-09.
  - **M34:** a torn read is treated as PASS. Must be killed by X-05.
  - **M35:** a missing segment is treated as PARTIAL. Must be killed by X-03.
  - **M36:** writer trace events are dropped. Must be killed by X-08.

## 7. Evidence
First-pass G2 at the final exact HEAD, itemized per DEC-27:
- the diff limited to §5, with byte proof against `6fdbb452fda1623265a1c51b0bdbe971dddfdbef` and a gate diff that adds rules only;
- syntax, full suite, upstream (with the A103 carry rule), audit 39/314;
- P1-19 X-01…X-10 with the counts;
- mutants 36/36;
- the A59 offline interval.
