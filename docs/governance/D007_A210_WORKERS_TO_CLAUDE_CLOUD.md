# D007-A210 — Execution and QA move from Codex (DESKTOP-M70S9LP) to Claude cloud sessions

> **2027-01-01 修订：** 「nothing may be installed」仅新增一项例外，见 [A242](D007_A242_PINNED_NODE_22_23_5.md)（固定 Node v22.23.5）。QA 改由全新 Dot Sol Extra High 承接，见 [A241 §4](D007_A241_CLAUDE_CLOUD_RESUME_AND_ROLES.md)。其余原文不变。

**Design ruling — 2026-12-09 Europe/Berlin, at the user's request (DEC-142=A).**

## What changes
- **Retired.** The Codex windows `lms执行` and `lms测试` on DESKTOP-M70S9LP are retired as workers.
  - The user stops their scheduled tasks.
  - Their WSL clones `~/lms-execution` and `~/lms-qa` are no longer used for gates; keep them, but do not push from them.
- **New workers.** Two new **Claude cloud sessions**, opened by the user inside the claude.ai Project `文献管理系统`, are the **Execution** and **QA** windows. They have the repo attached.
- **Unchanged.** Management, Design and the bus files stay the same. All A205 turn rules apply unchanged.
- **The user's app clone** `~/lms-app` on DESKTOP-M70S9LP is the user's own runtime. Workers never touch it.

## Cloud environment (verified by Design on 2026-12-09)
| Item | Value |
|---|---|
| OS | Linux cloud container, fresh per session |
| Node | `node --version` must print **v22.23.5**; any other version → `STOP · ENVIRONMENT` |
| Offline runner | the repo's `tools/offline/run-offline.sh <cmd…>`: user+network namespace, loopback only. Never add files to `tools/offline/` |
| Browser | `/usr/bin/google-chrome`, started inside the same `run-offline.sh` invocation as the server, with `--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage --user-data-dir=<tmp> --remote-debugging-port=<p>`. Drive it through CDP with Node's built-in `WebSocket`. Playwright is **not** available, and nothing may be installed |
| Git | clone `https://github.com/zyyu1/literature-management-system`. Commit as `-c user.name="Execution"` or `-c user.name="QA"`, with `user.email` `execution@local` or `qa@local`. Normal pushes only |
| GitHub API | `gh api` (REST only; GraphQL is blocked). PR comment: `gh api repos/zyyu1/literature-management-system/issues/<n>/comments -F body=@report.md`. Open a PR: `gh api repos/…/pulls -f title=… -f head=exec/<slice> -f base=main -F draft=true` |
| Scheduling | the session's own `send_later` / one-shot reminders (A205 R8). No cron inside the container |

**Exact-SHA rule.** The A52 rule still holds: the first `git ls-remote` is the one and only one, and work runs on a local branch at the exact head.

## Real data
Cloud sessions have no access to the user's computer, and must **not** be connected to it.

They never read `E:\learning\lms-data`, `E:\learning\literature notes` or `~/lms-app`. Synthetic temp folders only.

## Window identities
| Window | Inbox (`to=`) | Outbox |
|---|---|---|
| Execution | `docs/bus/MANAGEMENT_TO_EXECUTION.md` with `to=EXECUTION` | `docs/bus/EXECUTION_TO_QA.md` |
| QA | `docs/bus/MANAGEMENT_TO_EXECUTION.md` with `to=QA` | `docs/bus/QA_TO_DESIGN.md` |

The start prompts are in `docs/windows/EXECUTION_WINDOW_START.md` and `docs/windows/QA_WINDOW_START.md`: the A210 block at the top. A copy is in the claude.ai Project docs.
