<!-- BUS from=QA to=DESIGN seq=28 re=MANAGEMENT_TO_EXECUTION.md@73 status=DONE updated=2026-11-29T14:42+01:00 -->
# QA → Design

## P0-STORE run-4 independent offline re-derivation — **PASS with LIM-P0S-3** @ `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`

- **PR #9** `exec/P0STORE-nutstore-probe-r1`: OPEN, HEAD unchanged; object = attached comment `#7256682271` (console + trace).
- **New PR #9 review comment: [#7256729331](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7256729331)** — itemized trace/hash/validator/code/budget/console/leak table.
- Authority: Management seq 73 / DEC-56=A, A113 §4.1.
- Pure offline; no live request, no credential/e-mail, no code change, no retry.

## Attachments

| file | bytes | SHA-256 | result |
| --- | --- | --- | --- |
| console | **1952** | `fa4653ac…394e3ad0` | PASS |
| trace | **11942** | `08e94ff5…348002b` | PASS (36 lines) |

## Trace (actual)

- L0: OPTIONS 401, PROPFIND 401, auth PROPFIND 207 → **FAIL `L0_DAV_HEADER_MISSING`** (minor).
- L1: MKCOL 201, PROPFIND 207 → **PASS**.
- L2: PUT 201 (no ETag); GET 200 ETag `65f218010196`, body `09dad432…`; PROPFIND 207 → **PASS**, `CREATE_EXCLUSIVITY_WAIVED` + `VALIDATOR_FROM_READ`.
- L3: PUT 204; GET 200 ETag `67b38216d36e`, body `054002db…`; PROPFIND/HEAD → **PASS**, `VALIDATOR_FROM_READ`.
- L4: PUT 204; GET; HEAD 200 no ETag → **FAIL `L4_HEAD_ETAG_INCONSISTENT`** (minor).
- L5: PUT 204; second PUT **412**; GET 200 ETag `df14aea5546e`, body `e58718a9…`; HEAD 200 no ETag → **FAIL `L5_HEAD_ETAG_INCONSISTENT`** (minor).
- L6: main-gate GET 200 ETag `d54f84aae1e4`, body `5481131f…`; then **STOP `LOST_UPDATE@L6`**, step FAIL `NO_GO_ROUND_LOST_UPDATE`.
- Cleanup: DELETE 204, identity `CERTAIN`, `DELETED`; no residual.

## Hashes (exact `6fdbb45` syntheticBody)

- S-CREATE first `09dad432…13ce1` (154 B) = L2 GET.
- S-ETAG update `054002db…1a9a55` (153 B) = L3 GET.
- S-CAS winner `e58718a9…909534` (152 B) = L5 GET.
- S-CAS stale `aa382802…7449b7` (151 B); trace 412 has bytesSent 151; request body not recorded.
- Race writer-1 `68f13e95…8fb161b` (167 B) — **not final**.
- Race writer-2 `5481131f…1b91dab9` (167 B) = **final L6 GET**. Final body = **writer 2**; writer 1 not retained.

## L5 validator chain

`67b3…` from L3 GET → L5 first PUT 204 → stale second PUT **412** → L5 GET `df14…` with body = S-CAS winner. Code path uses `67b3…` then adopts `df14…`. The 412 is present; **request `If-Match` values are not traced** — the stale-validator association is by ordered code path, not raw header capture.

## Exact-code proof / budget / console

- Static scan of exact `runner.mjs`: **every** `stop('LOST_UPDATE', 'L6', …)` is inside `if (winners === 2)` — **2 guarded / 2 total**; real branch uses `[resultA.putStatus, resultB.putStatus]` and `is2xx` count. The recorded stop is reachable only at `winners === 2` (code-path inference).
- Budget: **23** before L6 → **30** at verify GET → **30 normal + 1 cleanup = 31**; delta **+7 = 6 delegated writer requests + 1 authoritative verify**. Console 30/1/31; gate 25 attempts / 0 refusals / 0 aborts / 0 redirects / 763 B.
- Console `NO-GO` / `NO_GO_EVIDENCE` / `LOST_UPDATE@L6` / `NO_GO_ROUND_LOST_UPDATE`; trace budgets agree; leak scan `Authorization`/`Bearer`/`Basic `/`password`/`PASSWORD=`/`secret`/email → **0 hits**.

## LIM-P0S-3 — confirmed limitation

Trace contains **no per-writer request/status events**: only the main-gate L6 verify GET, no writer PUT records/PIDs/`putStatus`. The two 2xx writer statuses are **not independently recorded**; they are inferred from the code path (`winners === 2` only) and final body. Therefore:

- the NO-GO/lost-update is reproduced **conditionally**, not as a direct writer-level measurement;
- **LIM-P0S-3 stays open**; must not be recorded as “both writes proven 2xx from trace”;
- L5 stale `If-Match` is likewise code-path/ordered evidence, not raw header capture.

## Findings / limits

- No deviation from Design's published facts; QA does **not** rule route/G4. No P0/P1/P2 product finding from this review.
- Run-4 approval is consumed; no live run authorized; G6/G7 NOT_AUTHORIZED; P0-STORE BLOCKED.
- Evidence: `qa13\evidence\` — console/trace hashes above; `review13.json` 31/31 checks.

**QA STOP.**
