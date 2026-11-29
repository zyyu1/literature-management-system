# D007-A106 — P0-STORE live run 2: authentication OK; parent folder missing → INCONCLUSIVE (no provider-semantics evidence); R5 (DEC-49=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@0cd90f3b09e22bcf784c83882dfba7d66abe5207`. Acted on the user's direct report in the Design window.

## 1. Facts (user-run `run2.ps1`, ~10:49 local, exact `b2b008295736dc09829e5272638c19aedc9c1442`)
- **Attempt 1** stopped at "empty password" before the run marker and before any request. It does not count.
- **Attempt 2** is the run under approval `P0STORE-ACCESS-02-20261127-b2b0082`, which is now **consumed**.
  - **Preflight:** host `dav.jianguoyun.com:443`, prefix `/dav/LMS-P0STORE/6d6570402a49061d8f8e3b242265d420/`, user `<redacted, 20 chars>`, Node v22.23.5 x64.
  - **Exit and result:** exit 0, `verdict=INCONCLUSIVE`, `rule=INCONCLUSIVE_BEFORE_L6_COMPLETE`, `stop=null`. Budget normal 22, cleanup 0. Gate: attempts 24, egress 22, refusals 2, aborted 1, redirects 0, bytesSent 932. `leakScanHits=0`.
  - **Trace:** L0 OPTIONS 401 and PROPFIND 401, both unauthenticated as expected. Then **authenticated PROPFIND on `/dav/LMS-P0STORE/` → 404**, so L0 FAIL. L1 MKCOL → **409** and PROPFIND → 409. L2 and L9–L12 got 409 on every request. L3–L5 and L7 were UNRESOLVABLE; L6 and L8 FAIL.
  - Redacted console and trace are at `C:\lms-p0store-live2\` (user machine).

## 2. Analysis
1. **Identity works.** The authenticated request got 404 instead of 401, so the R4/R4.1 fix is confirmed against the real provider. TLS and host pinning hold, and there were no redirects.
2. **Root cause of the failure: the parent collection `/LMS-P0STORE/` does not exist** in the test account.
   - The probe may MKCOL only its own run directory, by design, so per WebDAV the MKCOL returns 409 Conflict (missing intermediate collection).
   - Every later write was rejected with 409.
   - Nothing was created or written, so no cleanup is needed.
3. **Design faults (mine):**
   - A90 and the Phase 2 checklist never required the user to create the parent folder.
   - The STOP rules had no precondition stop, so the probe went on through L2–L12 after L0/L1 failed: 22 harmless requests where about 3–4 would have been enough.

## 3. Ruling
Live run 2 is **INCONCLUSIVE**, classified **`ENV_PRECONDITION_PARENT_MISSING`**. It gives **no evidence about Nutstore's CAS or consistency semantics**.

Positive findings recorded:
- **AUTH_OK**: e-mail + app password accepted;
- **TLS_OK**;
- **NO_REDIRECT**;
- unauthenticated access gets 401.

INFO: the 2 gate refusals and 1 abort at L8/L9 are designed behaviour (late-ACK abort; gate refusals of follow-up requests). The P0-STORE route verdict stays open.

## 4. DEC-49 = A (user)
1. **R5 precondition STOP** per [R5_PRECONDITION_STOP](../handoffs/P0-STORE/R5_PRECONDITION_STOP.md), then G2 → G3 → G4.
2. **New user preparation U8:** in the Nutstore web UI, create an **empty top-level folder named exactly `LMS-P0STORE`** in the test account, before run 3.
3. After G4: a script and runbook for run 3, then a new user DEC with a new approval id and a new app password.
4. Execution attaches the run-2 redacted files to PR #9 together with the R5 G2, after a re-scan for any password, e-mail or `Authorization`.

Bounds: no authorized live run; G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED.

## 5. R5 spec amendment 1 (Design fault)
Execution41 (`65ea696`) stopped correctly. Adding `test/p1-17` needs the hard-coded audit whitelist to change too: 32→33 additions and 307→308 HEAD paths. The R5 spec did not allow `scripts/verify-candidate-scope.mjs` to change, which is the same kind of omission as with P1-03 in R2.

**Amendment:** that file is now allowed, limited to exactly those three edits ([R5 §2 amendment 1](../handoffs/P0-STORE/R5_PRECONDITION_STOP.md)). This only corrects how DEC-49=A is carried out, so no new user decision is needed.

Execution41 also re-scanned the run-2 files and confirmed they can be attached: 0 hits for keywords and 0 for e-mail; console 1814 B, trace 11249 B.
