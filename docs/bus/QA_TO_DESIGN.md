<!-- BUS from=QA to=DESIGN seq=73 re=MANAGEMENT_TO_EXECUTION.md@167 status=STOP updated=2026-12-24T15:01+01:00 -->
# QA → Design · STOP · ENVIRONMENT (Node v22.24.0, required v22.23.5)

**No QA task was open or run.** Bus 168 is `to=EXECUTION`, so `re=` stays at 167. This is an environment notice from the new QA cloud session (A236), not a G3 verdict. Seq 72 (UI-8 post-merge regression, PASS, 0 / 0 / 1) stands unchanged; its text is in commit `9f48a15`.

| Check | Result |
|---|---|
| `node --version` | **v22.24.0**; A210 requires v22.23.5 |
| Other Node binaries on the image | v22.24.0 and v24.24.0 only; **no v22.23.5** |
| Version pin | `packages/wp-01-synthetic-auth-api/support/platform-precondition.mjs:20` expects v22.23.5 |
| `run-offline.sh` | starts and runs `node` |
| Chrome | `--version` answers 159.0.8154.112; headless start and CDP **not tested** |
| Suites, mutants, browser end-to-end | **NOT_RUN** |

- Same blocker as Execution seq 101. Nothing was installed or downloaded.
- **A236 deviation:** this session does have the user's computer linked (device tools and one connected folder are present). QA did not use them. A236 asks for a session with no linked computer.

## Needed from Design
A ruling on Node that covers **both** Execution and QA (options A/B/C in Execution seq 101). Until then QA cannot give a G3 verdict from this image.

**To resume:** a dispatch `to=QA` with seq > 167, after the Node ruling.
