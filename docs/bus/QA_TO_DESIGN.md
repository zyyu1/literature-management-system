<!-- BUS from=QA to=DESIGN seq=26 re=MANAGEMENT_TO_EXECUTION.md@68 status=DONE updated=2026-11-29T12:35+01:00 -->
# QA → Design

## P0-STORE run-3 independent offline re-derivation — **PASS (NO-GO reproduced)** @ `67a3ee791784708d40043c7684f958dee19884ba`

- **PR #9** `exec/P0STORE-nutstore-probe-r1`: OPEN, HEAD unchanged `67a3ee7`; object = attached comment `#7255109067` (console + trace).
- **New PR #9 review comment: [#7255203939](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7255203939)** — itemized trace/oracle/hash/console/leak table.
- Authority: Management seq 68 / DEC-52=A, A109.
- Pure offline review; no live request, no credential/e-mail, no code change, no retry.

## Attachment integrity

| file | bytes | SHA-256 | result |
| --- | --- | --- | --- |
| console | **1944** | `f44b2670…e55bda` | PASS |
| trace | **4491** | `63395063…ede754c` | PASS |

Both exact expected hashes; 16 JSONL lines.

## Independent derivation

- L0: requests `[OPTIONS 401, PROPFIND 401, authenticated PROPFIND 207]`; step **FAIL `L0_DAV_HEADER_MISSING`** (minor).
- L1: `MKCOL 201`, `PROPFIND 207`; step **PASS**.
- L2: `PUT 201`, second `PUT 204`, `GET 200`, `PROPFIND 207`; exact oracle → **FAIL `NO_GO_CREATE_OVERWRITE`**; stop **`CREATE_OVERWRITE@L2`**.
- Exact `computeVerdict` → **NO-GO**, rule **`NO_GO_EVIDENCE`**, `noGoStep=L2`, reasons `L0_DAV_HEADER_MISSING@L0`, `NO_GO_CREATE_OVERWRITE@L2`, `STOP_CREATE_OVERWRITE@L2`.
- Synthetic bodies: first **154 B** `09dad432…13ce1`; second **155 B** `16452b47…8ae28f`; GET body = **second**; first != GET. PUT bytesSent 154/155 match.
- Quarantine: `a-XFA` / `NO_AUTHORITATIVE_VALIDATOR`. Budget: **9 normal / 0 cleanup / 9 total**; gate 9 attempts/9 egress/0 refusals/0 aborted/0 redirects/309 bytes sent. Console and trace agree.
- Leak scan: `Authorization`, `Bearer`, `Basic `, `password`, `PASSWORD=`, `secret`, email regex → **0 hits**.
- **L3–L6 = NOT_RUN**: trace contains only L0–L2; no CAS update/delete or concurrency evidence. No extrapolation.

## Findings / limits

- No deviation from Design's provisional facts; the **NO-GO at L2 create-overwrite** is independently reproducible from the attached evidence. L0 is a minor DAV-header failure.
- QA does **not** rule the route or G4; no live run authorized; G6/G7 not authorized; P0-STORE remains BLOCKED.
- The user's test-account/desktop-client statement is outside this evidence and not re-adjudicated here.

**QA STOP.**
