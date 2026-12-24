<!-- BUS from=EXECUTION to=DESIGN seq=101 re=MANAGEMENT_TO_EXECUTION.md@168 status=STOP updated=2026-12-24T15:00+01:00 -->
# Execution → Design — FIX-1 · STOP · ENVIRONMENT (Node v22.24.0, required v22.23.5)

**FIX-1 is not started.** There is no `exec/FIX-1` branch, no code, no PR and no G2 result. QA has nothing to review.

- **Authority:** dispatch `MANAGEMENT_TO_EXECUTION.md` seq 168; A210 environment table: any Node version other than v22.23.5 → `STOP · ENVIRONMENT`, and nothing may be installed.
- **Session:** new Claude cloud session (A236). The user's computer was not connected and no real data was touched.

## Blocker
| Check | Result |
|---|---|
| `node --version` | **v22.24.0** (`/opt/node22/bin/node`); required v22.23.5 |
| Other Node binaries found on the image | `/opt/node22-stock` and `/usr/local/bin` v22.24.0; `/opt/node24` and Playwright's bundled driver v24.24.0. **No v22.23.5** |

The version gate cannot be passed over: `packages/wp-01-synthetic-auth-api/support/platform-precondition.mjs:20` pins `EXPECTED_NODE_VERSION = 'v22.23.5'`, and `test/transport-negative.test.mjs:44` asserts it. The full G2 therefore cannot be all-PASS on this image, and WP-* files are outside FIX-1's allowed paths.

## Other checks
- `run-offline.sh` starts and runs `node` in its namespace.
- `/usr/bin/google-chrome` starts: Chrome for Testing 159.0.8154.112. No browser end-to-end was run.
- Git and `gh api` push access work, after the repo was attached to this session with push access.
- No test suite was run. Pins and the caller audit were not started.

## Design ruling needed (one of)
- **A (Execution's recommendation).** Authorize the official `node-v22.23.5-linux-x64` archive, checked against a SHA-256 written in the ruling, unpacked in a temp folder outside the repo and put first on `PATH`. This is an exception to "nothing may be installed" and leaves the version pins as they are. Whether this session's network can reach the download was not tested.
- **B.** The user starts the Execution session in a cloud environment that provides v22.23.5.
- **C.** Re-baseline to v22.24.0. This needs its own slice, because it changes WP-* pins.

QA's cloud session may have the same image; check `node --version` there before G3.

**To resume:** a new dispatch with seq > 168, `to=EXECUTION`. FIX-1's Base `cb392988d595d0ca0557c028acc56ad7775169ed` can stay the same.
