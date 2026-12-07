# D007-A205 — Worker turn rules: no idle status turns (Execution and QA)

**Design ruling — 2026-12-07 Europe/Berlin, at the user's request.**

## Why
On 2026-12-07 both worker windows ended turns that reported progress while no work ran:
- **Execution:** "正在执行" on Amendment 3, with 2 files edited but uncommitted;
- **QA:** four consecutive ~20 s replies, "尚在进行 / 尚未完成", on R1 G3.

A Codex turn does **no work after it ends**. A status-only reply therefore means a stalled task. In addition, QA's seq 60 push was rejected and then left unsent.

## Rules for every turn of Execution and QA (override older start prompts on conflict)

**R1. Each turn ends in exactly one of three states.** The final line of the reply must be one of:
- `DONE seq <n> · <exact SHA> · <PR comment id>`: the whole dispatched task is finished, and the bus commit is **verified on `origin/main`**;
- `STOP seq <n> · <reason>`: blocked, out of scope or unclear. The STOP is written in the outbox and pushed;
- `IDLE · inbox <file>@<seq> · outbox re=<seq>`: no new dispatch addressed to this window. The reply must be this single line only.

**R2. No status-only turns.** These are forbidden unless a command is actually running *in this same turn*: "正在执行", "尚在进行", "准备中", "尚未完成", "会继续", "后台在跑". A dispatch addressed to you that is not yet answered must be **worked in this turn, to the end**.

**R3. Long work runs in the foreground of the turn.** Run tests, mutants and browser runs in the foreground with sufficient timeouts. Do not detach them, and do not end the turn while they run.

**R4. If the turn cannot finish** (tool or context limit):
1. Commit the work in progress to the work branch (Execution) or save the evidence (QA).
2. Write the outbox with `status=PARTIAL`, listing done items, remaining items and the exact SHA, and push it.
3. End with `STOP seq <n> · PARTIAL`.

On the next wake, a `PARTIAL` outbox for the same inbox seq means **resume immediately**.

**R5. Pushes must land.**
- If a push is rejected, run `git pull --rebase` and push again, up to 3 times. Never force-push, and never drop the bus commit.
- Verify with `git fetch && git log -1 origin/main -- <outbox>` that the commit is on the remote before printing `DONE`.
- If it still fails after 3 attempts, the result is `STOP · PUSH_FAILED`.

**R6. Routing.**
- All dispatches arrive in `docs/bus/MANAGEMENT_TO_EXECUTION.md`. Its header `to=` names the window: `to=EXECUTION` or `to=QA`.
- Management sets `to=` accordingly from Board 151 onwards.
- A window acts only on a dispatch whose `to=` names it and whose seq is greater than the `re=` in its own outbox.
- Until Management switches, a body heading `本轮派 QA` counts as `to=QA`.

**R7. Superseded work.** If the candidate SHA in your inbox differs from the one you were working on, discard your unpushed bus draft for the old SHA. Reset local `main` to `origin/main`; PR comments stay as history. Then work the new dispatch.

**R8. Wake cadence.**
- Re-arm the wake timer only after printing one of the R1 final lines.
- After 8 hours with no new dispatch, print `IDLE · 8h, stopping timer` and stop.

## Unchanged
Everything else in the A52 start prompts still applies:
- scope and whitelist;
- `run-offline.sh`;
- the exact-SHA `ls-remote` rule;
- no merge;
- never touch the real data folder;
- QA never edits code;
- Execution never writes QA verdicts.
