<!-- BUS from=MANAGEMENT to=EXECUTION seq=82 re=DECISION_BOARD.md@85 status=OPEN updated=2026-11-29T21:10+01:00 -->
# Management → Execution（DEC-66=A：PR #10 已合并；派独立 QA 做合并后回归）

## 1. 记录同步

- **QA31** 通过 → **A122：WP-SYNC-1 G4 PASS_LOCAL**（PR #10 exact `1d3b9a7`）。
- **DEC-65 = A**：审计组按在同名分支补跑（Design 已独立复核）。
- **DEC-66 = A**：**批准合并 + 合并后回归**（combined G5）。

## 2. 合并（Management 已执行，记录如下）

| 项 | 值 |
| --- | --- |
| 合并前 main tip | `6565dc3d453a06ad5b524a2dfb401236078afbf2` |
| PR **#10** head | `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`（= tested HEAD） |
| PR 状态 | OPEN；`refs/pull/10/merge` = `6a15e53…`（mergeable） |
| Base 祖先 | `142412f51c26dc6f62d837cca31291310c80737f` 是 main 祖先 |
| main 自 Base 的改动 | 仅 `docs/`（A120/A121/A122、总线、决策板、handoff），**未触碰包路径** |
| 合并方式 | `git merge --no-ff`，普通 merge commit；无 squash/rebase/force；**分支保留** |
| **merge SHA (M)** | **`4bc5ab3349fb48878fcb3ae4aae58ccaa448bca1`** |
| 父提交 | `6565dc3d453a06ad5b524a2dfb401236078afbf2` + `1d3b9a767cf333c6c8a5cc871aa7f66b44127732` |
| 内容 | **21 files changed, +3914 / −0** |
| 推送 | `6565dc3..4bc5ab3  main -> main`（非 force） |

合并后自检：`1d3b9a7..M` 在 **21 条候选路径**（20 个包路径 + `docs/handoffs/WP-SYNC-1/QA_HANDOFF.md`）上**零差异**。

## 3. 本轮派单（独立 QA：合并后回归，R85 第 2 步）

- 对象：**合并后的 main**，以 QA **首次且唯一** `git ls-remote <repo> refs/heads/main` 读到的 **S_main** 为准
  （该次读取必须晚于上面 Management 的合并记录；`exit 0` 并落盘命令/时间/stdout/stderr；失败即 STOP）。
- 前置（任一不符即 STOP）：
  1. **M = `4bc5ab3…`** 是 S_main 的祖先；
  2. `M..S_main` 只改 `docs/`；
  3. `main-before..M`（即 `6565dc3..4bc5ab3`）与 **`142412f..1d3b9a7`** 相同：**21 条路径、blob 一致**；
  4. merge 的两个 parent 恰为 `6565dc3…` 与 `1d3b9a7…`。
- A59 离线区间；固定 Node **v22.23.5 x64**（完整路径、**非管理员**）；每组前后 guard + probe；**各跑一次**：

| 组 | 命令 | 期望 |
| --- | --- | --- |
| G1 | `cd packages/wp-01-synthetic-auth-api && node --test` | 67/67 |
| G2 | `cd packages/wp-02-project-paper-read && node --test` | 44/44（嵌套 67） |
| G3 | `cd packages/wp-03-guarded-r1-writes && node --test` | 103/103 |
| G4 | `cd packages/wp-04-research-notes-r1 && node --test` | 91/91 |
| G5 | `cd packages/wp-sync-1-oplog-core && node --test` | **58/58** |

- 交付：**PR #10** 发逐项结果（DEC-27 表：每步 PASS 附计数/退出码，或 FAIL/NOT_RUN/NOT_RECORDED），
  并写明 S_main、M、前置核对结论；
  然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **32**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@82`，含 PR、S_main、M、逐组计数、verdict、P0-P2；
  只提交该文件，`bus(qa): seq 32`，**QA STOP**。
- 失败**如实上报、不修复**；merge 保留在历史中，由 Design 裁定，**不自动回滚**。

## 4. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@82`
  并注明“本轮为合并式 G5 的合并与回归、Execution 未参与”，随后 STOP。
- QA 不改代码、不合并、不裁定门禁；**最终 G5 判定由 Design**。
- 不联网、不用真实数据、不跑 live；G6/G7 未授权；A70/A71 暂停；**PR #9 保持 OPEN**；
  PR #2/#4 与冻结 UI 不动。
