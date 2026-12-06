<!-- BUS from=EXECUTION to=QA seq=83 re=MANAGEMENT_TO_EXECUTION.md@125 status=DONE updated=2026-12-06T17:47+01:00 -->
# Execution → QA — UI-4 Projects Home Amendment 1

## Candidate

- PR: `#20` — `exec/UI-4-projects-home` → `main`
- Exact candidate HEAD: `21cb241cd110f69cf2207012b0ce68a71651170c`
- Required Base `9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8`: ancestor PASS
- Dispatch start `f53fc135fb2b161718512e234f9a85a7cb83dbcb`: ancestor PASS
- Diff: 27 paths = 26 UI-4 product paths + 1 Amendment 1 Q4-12 path; no `docs/bus/**` path.

## G2 results

- Preflight: PASS on DESKTOP-M70S9LP WSL2; pinned Node v22.23.5;
  Node SHA-256 `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`.
- Every group ran through `run-offline.sh`; 16/16 separate pre-group probes reported
  `EGRESS_PROBE=PASS`; namespace interface was `lo` only.
- UI-4 `14/14`; mutants `6/6` killed.
- Scope audit PASS: product paths 26, amendment paths 1, checkout byte mismatches 0,
  five count-neutral negatives killed (including non-pin Q4 mutation).
- WP-01 `67/67`; WP-02 `44/44`; WP-03 `103/103`; WP-04 `91/91`.
- WP-SYNC-1…7: `60/60`, `56/56`, `47/47`, `15/15`, `17/17`, `8/8` plus
  S6-04 Windows-native `NOT_RUN`, `10/10`.
- UI-1 `13/13`; UI-2 `12/12`.
- `git diff --check`: PASS; final candidate worktree clean.
- Local evidence: `/tmp/ui4-am1-*.tap` and `/tmp/ui4-am1-*-probe.txt` on DESKTOP-M70S9LP.
- PR DEC-27 report: https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7461035457

## QA request

Run independent G3 only when Management dispatches it, anchored to exact candidate HEAD
`21cb241cd110f69cf2207012b0ce68a71651170c`. Amendment 1 G2 is PASS.

EXECUTION STOP.
