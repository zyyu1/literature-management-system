# D007-A113 — P0-STORE live run 4 (R6): NO-GO `LOST_UPDATE@L6` — provisional, pending independent offline QA (DEC-56)

**Design ruling — 2026-11-29 Europe/Berlin.** Observed parent `main@902e27343fe0aaa1c772630c51308a8af2f5f06b`. Acted on the user's direct report.

## 1. Facts (user-run `run4.ps1`, ~14:25 local, exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`, R6 plan)
- Approval `P0STORE-ACCESS-02-20261129-6fdbb45` is **consumed**.
- Preflight: prefix `/dav/LMS-P0STORE/fb2d443cbd1c7cf3b0a1be3b40de0c3e/`, user `<redacted, 20 chars>`, Node v22.23.5 x64. Both the e-mail and the password prompts were hidden.
- Exit 1. `verdict=NO-GO`, `rule=NO_GO_EVIDENCE`, stop `LOST_UPDATE@L6` (`NO_GO_ROUND_LOST_UPDATE`).
- Budget: 30 normal requests (6 of them delegated to the two writer processes) and 1 cleanup. The main gate recorded 25 attempts, 0 refusals, 0 aborts, 0 redirects. `leakScanHits=0`.

**Trace summary**

| Step | Requests and responses | Step result |
| --- | --- | --- |
| L0 | unauthenticated 401, 401; authenticated 207 | FAIL `L0_DAV_HEADER_MISSING` (minor) |
| L1 | MKCOL 201, PROPFIND 207 | PASS |
| L2 | PUT 201 (no ETag); GET 200, body `09dad432…` (= first create body), ETag `65f2…` adopted | PASS, anomalies `CREATE_EXCLUSIVITY_WAIVED`, `VALIDATOR_FROM_READ` |
| L3 | PUT with `If-Match: 65f2…` → 204; reads return body `054002db…` (= S-ETAG update) with ETag `67b3…`; PROPFIND, HEAD | PASS |
| L4 | identical rewrite → 204; ETag unchanged; HEAD carries no ETag | FAIL `L4_HEAD_ETAG_INCONSISTENT` (minor) |
| L5 | update with `If-Match: 67b3…` → 204; **stale PUT with `If-Match: 67b3…` → 412**; GET body `e58718a9…` (= S-CAS winner), ETag `df14…` | FAIL `L5_HEAD_ETAG_INCONSISTENT` (HEAD has no ETag) |
| L6 round 1 | two OS writer processes, each `If-Match: df14…`; verify GET body `5481131f…` (= writer 2), ETag `d54f…` | STOP `LOST_UPDATE` |
| Cleanup | DELETE XFA → 204, identity CERTAIN | No synthetic file remains |

## 2. Design verification at exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`
- In the real (process) race path, `stop('LOST_UPDATE')` is reached **only when `winners === 2`**, that is, when both writers' conditional PUTs with the same `If-Match: <pre.etag>` returned 2xx.
- `pre.etag` is `df14…`, adopted from the L5 GET whose body is exactly the acknowledged S-CAS winner. That L5 sequence also showed the stale `If-Match` being rejected with 412, so the validator was current and valid.
- Design recomputed the synthetic bodies:
  - S-ETAG update = `054002db…`
  - S-CAS winner = `e58718a9…`
  - race writer 1 = `68f13e95…`
  - race writer 2 = `5481131f…`
- The final body is writer 2's. **Writer 1's acknowledged write was silently lost.**

## 3. Ruling (provisional until offline QA)
Nutstore WebDAV enforces `If-Match` for sequential writes. It does **not** enforce it atomically under concurrency: two conditional PUTs against the same validator can both succeed, and one acknowledged update is lost. Together with run 3 (no exclusive create), **Nutstore cannot serve as a CAS-based shared-file backend.** The R6 route is **NO-GO**.

**LIM-P0S-3:** the trace does not record the race writers' own request statuses; only the main gate's events and the budget are recorded. Both statuses being 2xx is inferred from the code path (§2) and the final body. A future probe should trace writer results.

## 4. DEC-56 (user)
1. **A — confirm first.** Execution attaches the run-4 redacted console and trace from `C:\lms-p0store-live4\` after a re-scan. Independent QA then re-derives offline:
   - the trace itemization and the synthetic-body hashes;
   - the L5 validator chain;
   - the exact-code proof that the L6 stop implies `winners === 2`;
   - the budget arithmetic (23 → 30 = 6 delegated + 1 verify);
   - console consistency;
   - a leak scan.
2. **Recorded preference (not yet a decision):** keep Nutstore but **change the data model** so that no two devices ever write the same file. For example, use per-device append-only journals or snapshots and merge on read, so the design no longer relies on server CAS. This needs a new design and its own probe. The user will be asked again after the confirmation.

Boundaries: no authorized live run; G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED.
