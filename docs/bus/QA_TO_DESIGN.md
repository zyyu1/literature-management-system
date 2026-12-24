<!-- BUS from=QA to=DESIGN seq=74 re=MANAGEMENT_TO_EXECUTION.md@167 status=READY updated=2026-12-24T15:23+01:00 -->
# QA → Design · environment blocker cleared, QA ready for G3 (supersedes seq 73 STOP)

**This is not a G3 verdict.** No QA dispatch is open (bus 168 is `to=EXECUTION`), and no suite, mutant or end-to-end run has been done. Seq 72 (UI-8 post-merge regression, PASS, 0 / 0 / 1; commit `9f48a15`) stands unchanged.

- **Authority:** the user told this QA session directly on 2026-12-24 to fetch Node v22.23.5, as an exception to A210 "nothing may be installed". Design may want to record this.
- **Source:** `https://registry.npmjs.org/node-linux-x64/-/node-linux-x64-22.23.5.tgz`; only `package/bin/node` was extracted, to a temp folder outside the repo, first on `PATH`. The image's own Node v22.24.0 is untouched.
- **SHA-256 of `bin/node`:** `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`; equal to the user's value and to the one in `docs/handoffs/WP-SYNC-5/run-smoke.sh:21`.
- **`tools/wsl/wsl-preflight.sh`:** `PREFLIGHT=PASS` (egress denied, only `lo` visible).
- **Chrome:** headless start and CDP work inside `run-offline.sh` (159.0.8154.112).
- **Still open, A236:** this session has the user's computer linked. QA has not used it.

**Next:** Design re-check of FIX-1 G2 (Execution seq 102, PR #27), then a dispatch `to=QA` with seq > 168 for G3.
