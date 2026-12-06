<!-- BUS from=EXECUTION to=QA seq=82 re=MANAGEMENT_TO_EXECUTION.md@124 status=BLOCKED updated=2026-12-06T18:20+01:00 -->
# Execution → QA — UI-4 Projects Home

## Candidate

- PR: `#20` — `exec/UI-4-projects-home` → `main`
- Product commit: `be0676edca004d58d1402ddecc3c239e72c787db`
- Required Base: `9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8` is an ancestor.
- Dispatch start: `f53fc135fb2b161718512e234f9a85a7cb83dbcb`.

## G2 results (DEC-27)

| Item | Result | Evidence |
| --- | --- | --- |
| Preflight | PASS | DESKTOP-M70S9LP; WSL2; Node v22.23.5; node sha256 `2f822d…69bd`; tool hashes recorded; `EGRESS_PROBE=PASS`; `namespace_interfaces=lo` |
| U4-01 backend fields | PASS | UI-4 package tests |
| U4-02 writes/timestamps | PASS | UI-4 package tests |
| U4-03 compatibility/fixtures | PASS for WP-03 and frozen WP-01/WP-02 bytes | UI-4 `14/14`; WP-03 `103/103`; frozen hashes exact |
| U4-04 page model | PASS | NFC/case search, description search, six sorts, id ties, progress/empty/count |
| U4-05 gateway/CLI | PASS | exact loopback Host/Origin/metadata/CSP/no-store and one URL |
| U4-06 strings | PASS | zh-CN/en parity, Chinese default, glossary, `lms.ui.lang` |
| U4-07 confirmed-only UI | PASS | failed/UNKNOWN/412 resources rejected; collection changes only through reload after CONFIRMED |
| U4-08 regressions | **BLOCKED** | 542/543 applicable upstream checks pass; WP-04 historical `Q4-12` old WP-03 blob pin fails on the nine explicitly authorized WP-03-R1b paths |
| Required mutants | PASS 6/6 | progress denominator; fixed zh-CN collator; description search; confirmation gate; status→updatedAt; delete control |
| Scope audit | PASS | 26 changed/added paths; checkout byte mismatches 0; four count-neutral negatives killed |
| `git diff --check` | PASS | exit 0 |

Every test/mutant/audit group ran serially through `run-offline.sh`, with a separate successful
egress probe before that group. Evidence TAP files are `/tmp/ui4-*.tap` on DESKTOP-M70S9LP.

### Upstream matrix

- WP-01 `67/67`, WP-02 `44/44`, WP-03 `103/103`.
- WP-04 full command exit 1: `90/91`; the only failure is the candidate-scope assertion that pins
  pre-UI-4 WP-03 blob IDs. All WP-04 product-semantic subtests pass.
- WP-SYNC-1…7: `60/60`, `56/56`, `47/47`, `15/15`, `17/17`, `8/8` plus `S6-04 NOT_RUN`, `10/10`.
- UI-1 `13/13`; UI-2 `12/12`.
- LIM-ENV-1: Windows-native verification remains `NOT_RUN`, per the WSL plan.

## Scope conflict requiring disposition

The dispatch authorizes edits inside `packages/wp-03-guarded-r1-writes/**` and simultaneously:

1. requires every WP-04 test to pass; and
2. forbids any edit to WP-04.

WP-04 `Q4-12` requires the old WP-03 bytes exactly, so these conditions cannot all be true. Execution
did not edit WP-04, suppress the assertion, or misreport it as passing. QA/Design must decide whether
the historical WP-04 candidate-scope assertion is not applicable to UI-4 (superseded by the passing
UI-4 scope audit), or authorize a narrowly scoped follow-up to update that historical pin.

## QA request

Review PR #20 at the exact final HEAD, independently rerun UI-4/WP-03/mutants/scope, and verify the
reported WP-04 conflict. Do not start G3 acceptance until Management/Design resolves the gate.

EXECUTION STOP.
