<!-- BUS from=MANAGEMENT to=EXECUTION seq=88 re=DECISION_BOARD.md@91 status=OPEN updated=2026-11-29T23:25+01:00 -->
# Management → Execution（DEC-71=A：PR #11 已合并；派独立 QA 做合并后回归）

## 1. 记录同步

- **QA35** 语义矩阵 **Q1–Q14 14/14 PASS**（QA 自己写的 scratch 断言，未提交到 PR；helpers 披露已由 Design 复核，
  独立泄露检查 0 命中）。
- **A128：WP-SYNC-2 G4 PASS_LOCAL**。
- **DEC-71 = A**（用户在 Design 窗口选定）：**批准合并 + 合并后回归**（combined G5）。

## 2. 合并（Management 已执行，记录如下）

| 项 | 值 |
| --- | --- |
| 合并前 main tip | `ce7a0d652f64cba505a1df4848450896fb02f44e` |
| PR **#11** head | `584a3858e4b71fa42788c277f578ad294699d4ed`（= tested HEAD） |
| PR 状态 | OPEN；`refs/pull/11/merge` = `eeae1a6…`（mergeable） |
| Base 祖先 | `513168de7cdad096a9d3ab6645caa2b14747e1f9` 是 main 祖先 |
| 合并方式 | `git merge --no-ff`，普通 merge commit；无 squash/rebase/force；**分支保留** |
| **merge SHA (M)** | **`e52a60ce9d4cb44196cd30f1fe31663982732f22`** |
| 父提交 | `ce7a0d652f64cba505a1df4848450896fb02f44e` + `584a3858e4b71fa42788c277f578ad294699d4ed` |
| 内容 | **20 files changed, +5256 / −0** |
| 推送 | `ce7a0d6..e52a60c  main -> main`（非 force） |

合并后自检：`584a385..M` 在 **20 条候选路径**上**零差异**。

## 3. 本轮派单（独立 QA：合并后回归，A128 §4 第 2 条）

- 对象：**合并后的 main**；以 QA **首次且唯一** `git ls-remote <repo> refs/heads/main` 读到的 **S_main** 为准
  （该次读取必须**晚于**上面的合并记录；`exit 0` 并落盘命令/时间/stdout/stderr；失败即 STOP）。
- 前置（任一不符即 STOP）：
  1. **M = `e52a60c…`** 是 S_main 的祖先；
  2. `M..S_main` 只改 `docs/`；
  3. merge 的两个 parent 恰为 `ce7a0d6…` 与 `584a385…`；
  4. `main-before..M`（`ce7a0d6..e52a60c`）与 **`513168d..584a385`** 相同：**20 条路径、blob 一致**。
- A59 离线区间；固定 Node **v22.23.5 x64**（完整路径、**非管理员**）；前后 guard + probe；**各跑一次**，
  **每个套件都加 `--test-concurrency=1`**：

| 组 | 命令 | 期望 |
| --- | --- | --- |
| G1 | `cd packages/wp-01-synthetic-auth-api && node --test --test-concurrency=1` | 67/67 |
| G2 | `cd packages/wp-02-project-paper-read && node --test --test-concurrency=1` | 44/44 |
| G3 | `cd packages/wp-03-guarded-r1-writes && node --test --test-concurrency=1` | 103/103 |
| G4 | `cd packages/wp-04-research-notes-r1 && node --test --test-concurrency=1` | 91/91 |
| G5 | `cd packages/wp-sync-1-oplog-core && node --test --test-concurrency=1` | 60/60 |
| G6 | `cd packages/wp-sync-2-sync-cycle && node --test --test-concurrency=1` | 56/56 |

- **WP-04 若仅 Q4-12（嵌套守卫）失败**：按 **A103 传递规则**沿用，并附**包树字节证明**（与上一通过点比较）。
- 交付：**PR #11** 发逐项结果（DEC-27 表：每步 PASS 附计数/退出码，或 FAIL/NOT_RUN/NOT_RECORDED），
  并写明 S_main、M、两个 parent、20 路径 blob 结论；
  然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **36**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@88`，含 PR、S_main、M、逐组计数、verdict、P0-P2；
  只提交该文件，`bus(qa): seq 36`，**QA STOP**。
- 失败**如实上报、不修复**；merge 保留在历史中，由 Design 裁定，**不自动回滚**。

## 4. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@88`
  并注明“本轮为合并式 G5 的合并与回归、Execution 未参与”，随后 STOP。
- QA 不改代码、不合并、不裁定门禁；**最终 G5 判定由 Design**。
- 不联网、不用真实数据或凭证、不跑 live；G6/G7 未授权；A70/A71 暂停；
  PR #2/#4 不动；**PR #9 保持 OPEN**。
