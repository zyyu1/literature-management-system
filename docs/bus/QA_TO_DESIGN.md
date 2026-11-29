<!-- BUS from=QA to=DESIGN seq=30 re=MANAGEMENT_TO_EXECUTION.md@79 status=DONE updated=2026-11-29T18:07+01:00 -->
# QA → Design

## P0-STORE run-5 offline re-derivation — **PASS with LIM-P0S-4 / one NOT_RECORDED timing item** @ `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`

- **PR #9** `exec/P0STORE-nutstore-probe-r1`: OPEN, HEAD unchanged; object = attached comment `#7259371745`.
- **New PR #9 review comment: [#7259424559](https://github.com/zyyu1/literature-management-system/pull/9#issuecomment-7259424559)** — itemized N0–N7/writer/budget/N5/N6/N7/leak/LIM table.
- Authority: Management seq 79 / DEC-61=A, A118 §4.1.
- Pure offline; no live request, no credential/e-mail, no code change, no retry.

## Attachments

| file | bytes | SHA-256 | result |
| --- | --- | --- | --- |
| console | **1984** | `f00b673e…290ec4c1` | PASS |
| trace | **24976** | `270d8be4…12b4bc73` | PASS (66 lines) |

## N0–N7 actual

- N0: 9 requests — OPTIONS 401, PROPFIND 401, auth PROPFIND 207, **6× MKCOL 201**; PASS.
- N1: 12 requests — two writer pids **21104/21164**, each 3× PUT 201 + 3 GET 200; PASS.
- N2: 6 main GETs; hashes/ETags equal N1 read-backs; PASS.
- N3: 2× PROPFIND 207; step PASS; **t=0 NOT_RECORDED** (no trace timestamps).
- N4: 12 requests — writer **21432** create 201 + 3× If-Match rewrite 204 + 3 GET + stale PUT **412** + GET; writer **20544** create 201 + GET; main GET latest `feeb…`; PASS.
- N5: 1 PUT + 5 GET — **1× old `feebd45e…` + 4× new `d3a3de88…`**, all GET 200, no empty/other hash; PASS.
- N6: 6× GET 200; all six hashes + ETags identical to N2; PASS.
- N7: **no request event**; `refusal DELETE_UNKNOWN_FILE@N7`; cleanup `status:null`, `FAILED`; step UNRESOLVABLE; stop `DELETE_UNKNOWN_FILE@N7`.

**53 request events** total (24 main + 29 writer; N1 12, N4 11, N5 6 writer); writer pids exactly 21104/21164/21432/20544/3524/14024 with integer statuses. Console/trace budget **53 normal / 0 cleanup / 53 total**; gate 25 attempts / 24 egress / 1 refusal / 0 aborted / 0 redirects / 0 bytes sent.

## The one NOT_RECORDED item

The trace has **no timestamp field** (`ts`/`timestamp`/`startedAt`/`at` absent; only `seq` and `durationMs`). Therefore **N3/N4 t=0 cannot be verified from trace timestamps**. Console's “no delay” and N3/N4 PASS are consistent but are not timestamp evidence. This is a trace limitation, not a proven delay; a timestamped trace is required for the direct check.

## N5 / N6 / N7 / LIM

- N5 old/new set confirmed: 1 old, 4 new; every GET 200; exact full hashes, no truncated/empty/mixed value. Trace has no response length, so completeness rests on exact hash equality to the known full bodies.
- N6: all 6 hashes and ETag prefixes equal N2; immutable.
- N7 exact gate code: `if (!state.created.has(resolved.path)) refuse('DELETE_UNKNOWN_FILE', resolved.path);`. The main gate registry only holds main-process creates; writer-child segment names were never registered, so the refusal is **local, before transport/egress**. No N7 request event exists; cleanup status null.
- **LIM-P0S-4 confirmed:** live **directory/collection DELETE is unverified** — no collection DELETE in trace; only the first file DELETE was refused locally. Run-4 single-file `If-Match` DELETE 204 is historical partial evidence and must not substitute for directory/collection DELETE.
- Leak scan: `Authorization`/`Bearer`/`Basic `/`password`/`PASSWORD=`/`secret`/email → **0 hits**.

## Verdict / limits

- No contradiction with A118's other facts; N0–N6 recorded data and N7 local refusal are internally consistent. **N3/N4 t=0 is NOT_RECORDED**, not a PASS and not a proven delay.
- QA does **not** rule route/G4. No P0/P1/P2 new product finding from this review; P0-STORE remains BLOCKED; no live run authorized.
- Evidence: `qa15\evidence\review15.json` — 24/24 checks, one NOT_RECORDED.

**QA STOP.**
