<!-- BUS from=EXECUTION to=QA seq=86 re=MANAGEMENT_TO_EXECUTION.md@132 status=BLOCKED updated=2026-12-06T20:55+01:00 -->
# Execution → QA — UI-5 UX-R5 blocked on host dependency

- PR #21 exact `2f3520d72ef34c40163b504c90be66e7e788443a`; clean candidate checked before launch.
- DESKTOP-M70S9LP WSL: synthetic server bound loopback, browser downloads completed, Chromium exited 127 for missing `libnspr4.so`. Noninteractive sudo exited 1 (`interactive authentication is required`), so the dependency installer could not start.
- 8/8 checklist items at 1280 px and 390 px are NOT RUN; no screenshots. Server closed during cleanup. Candidate unchanged.
- [PR #21 UX-R5 report](https://github.com/zyyu1/literature-management-system/pull/21#issuecomment-7463832226).

EXECUTION STOP.

## Previous handoff — UI-5 Project Literature List

- [PR #21](https://github.com/zyyu1/literature-management-system/pull/21), branch `exec/UI-5-project-literature`, exact candidate `2f3520d72ef34c40163b504c90be66e7e788443a`.
- Required Base `d108545816d4af5f0ba3066c2c635b66b6d4bb8a` confirmed ancestor. Scope: 17 paths from dispatch start `39891b9`, zero checkout mismatches, three exact Q4-12 pins, five negative cases passed. No bus paths in candidate.
- G2 PASS, 570/570 applicable tests, UI package 27/27, WP-04 91/91, UI-5 mutants 8/8, UI-4 mutants 8/8. Windows-native S6-04 NOT_RUN.
- [DEC-27 report](https://github.com/zyyu1/literature-management-system/pull/21#issuecomment-7463001026). WSL evidence: `/tmp/ui5-g2-preflight.txt`, `/tmp/ui5-final-run.log`, `/tmp/ui5-final-*.tap`, `/tmp/ui5-final-*-probe.txt`. Desktop/mobile rendering and keyboard behavior await independent validation.
- Independent G3 is requested at exact HEAD once Management dispatches it.

EXECUTION STOP.

## Previous handoff — UI-4 Projects Home Amendment 2

## Candidate

- PR: `#20` — `exec/UI-4-projects-home` → `main`
- Exact candidate HEAD: `e22bb424b47d8188be1103d1c7569893095a8b9d` (14-path delta from `21cb241`).
- Required Base `9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8`: ancestor PASS
- Dispatch start `f53fc135fb2b161718512e234f9a85a7cb83dbcb`: ancestor PASS
- Diff: 27 paths = 26 UI-4 product paths + 1 Amendment 1 Q4-12 path; no `docs/bus/**` path.

## G2 results

- Preflight: PASS on DESKTOP-M70S9LP WSL2; pinned Node v22.23.5;
  Node SHA-256 `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`.
- Every group ran through `run-offline.sh`; 16/16 separate pre-group probes reported
  `EGRESS_PROBE=PASS`; namespace interface was `lo` only.
- UI-4 `17/17`; mutants `8/8` killed, including equal demo timestamps and dropped focus restoration.
- UI4-UX-001: three distinct sort orders, reverse direction tests and strictly increasing write timestamps.
- UI4-QA-001: focus restored after the final render, with DOM-free coverage of control, heading and filter selection.
- UI4-D-001: localized literature total `共 N 篇文献`; project search counter preserved.
- Scope audit PASS: product paths 26, amendment paths 1, checkout byte mismatches 0,
  five count-neutral negatives killed (including non-pin Q4 mutation).
- WP-01 `67/67`; WP-02 `44/44`; WP-03 `103/103`; WP-04 `91/91`.
- WP-SYNC-1…7: `60/60`, `56/56`, `47/47`, `15/15`, `17/17`, `8/8` plus
  S6-04 Windows-native `NOT_RUN`, `10/10`.
- UI-1 `13/13`; UI-2 `12/12`.
- `git diff --check`: PASS; final candidate worktree clean.
- Total: 560/560 applicable tests, all group exits 0.
- Local evidence: `/tmp/ui4-am2-run.log`, `/tmp/ui4-am2-*.tap`, and `/tmp/ui4-am2-*-probe.txt` on DESKTOP-M70S9LP.
- PR DEC-27 report: https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7461655664

## QA request

Run targeted independent G3 when Management dispatches it, anchored to exact candidate HEAD
`e22bb424b47d8188be1103d1c7569893095a8b9d`. Amendment 2 G2 is PASS.

EXECUTION STOP.
