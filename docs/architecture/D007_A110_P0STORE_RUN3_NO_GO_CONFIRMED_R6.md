# D007-A110 — P0-STORE run 3 NO-GO confirmed (create exclusivity); R6 update-CAS probe (DEC-53=A)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@db7c6004aae915da89847d78f2ae79b441249f14`. Acted on a scheduled poll; the user decided by clickable choice.

## 1. Evidence
- Execution43 attached the run-3 redacted files in [#7255109067](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7255109067) after a re-scan.
- QA26 (`8ac2bf2`) did an independent offline re-derivation, [#7255203939](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7255203939). All of the following passed:
  - attachment hashes;
  - trace itemization T-01…T-10;
  - synthetic body hashes: GET equals the second body;
  - exact-code oracle and verdict re-evaluation → **NO-GO / NO_GO_EVIDENCE / CREATE_OVERWRITE@L2**;
  - console consistency C-01…C-05;
  - leak scan, 0 hits.
- L3–L6 NOT_RUN. No deviation from A109 was found.

## 2. Ruling (final for run 3)
**Nutstore WebDAV does not enforce `If-None-Match: *`.** The A90 route, which requires exclusive create, is **NO-GO**.

Recorded provider facts:
- AUTH_OK (e-mail + app password);
- TLS_OK;
- NO_REDIRECT;
- unauthenticated requests get 401;
- the unauthenticated OPTIONS returns no DAV header;
- MKCOL 201 in an existing parent and 409 without one;
- PUT responses carry no ETag, while GET does.

One synthetic file, `/LMS-P0STORE/f4eb033e…/a-XFA`, stays quarantined. The user may delete it, or the whole `f4eb033e…` folder, at any time; it holds synthetic data only.

## 3. DEC-53 = A (user): R6 update-CAS probe
The route may continue only in a modified form:
- note files use random-ID names, and the app never relies on an exclusive create;
- correctness rests on `If-Match` for update and delete, plus read-after-write validators.

R6 measures this, as specified in [R6_UPDATE_CAS_PROBE](../handoffs/P0-STORE/R6_UPDATE_CAS_PROBE.md):
- a new R6 plan with explicit waivers;
- L2 without the second create, and an anomaly so that GO is impossible;
- validators adopted only from a GET whose body hash matches what was written;
- the same budget;
- W-01…W-07 and mutants M29–M32.

The gates are G2 → G3 → G4, then a run-4 script, then a new user DEC with a new approval id and a new app password.

**Best possible route outcome:** PARTIAL (`CREATE_EXCLUSIVITY_WAIVED`, `VALIDATOR_FROM_READ`). That would mean the route is usable only with an app-level design that tolerates those limits. Any NO-GO from R6 ends the Nutstore route.

Boundaries: no authorized live run; G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED.

## 4. R6 spec amendment 1 (Design fault)
Execution45 (`d89cfa9`) stopped correctly. The new R6 plan has to contain the pinned host literal, but the frozen P1-12 test accepts that literal in only two places. The R6 spec did not list P1-12 as a file that may change; this is the same kind of omission as the R5 audit file.
**Amendment:** P1-12 may change by exactly one line, a new map entry for the R6 plan ([R6 §2 amendment 1](../handoffs/P0-STORE/R6_UPDATE_CAS_PROBE.md)). This only corrects how DEC-53=A is carried out, so no new user decision is needed.
Execution's stub results before the stop were consistent with the spec:
- W-01: PARTIAL, normal 86 requests and cleanup 6, both within budget;
- W-02: NO-GO stale write;
- W-03: NO-GO stale delete at L7;
- W-04: INCONCLUSIVE, with no guessed If-Match;
- W-05: CREATE_OVERWRITE on the old plan;
- W-06 and W-07: PASS.
