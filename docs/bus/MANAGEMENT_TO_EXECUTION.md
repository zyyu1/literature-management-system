<!-- BUS from=MANAGEMENT to=EXECUTION seq=99 re=DECISION_BOARD.md@102 status=OPEN updated=2026-11-30T18:05+01:00 -->
# Management → Execution（DEC-79=A：PR #13 已合并 → 派独立 QA 做合并后回归；附一处计数差异）

## 1. 记录同步

- **WP-SYNC-3 G5 VERIFIED**（A139）：merge `5d216d2`；QA38 在 WSL 的合并后回归 7 套件 **67/44/103/91/60/56/47**。**WP-SYNC-3 完成。**
- **WP-SYNC-4 G4 PASS_LOCAL**（A139）：exact `74b246e`；QA 语义 **43/43**、QA 自写 HTTP 端到端 **50/50**、
  变异 **13/13 + 3/3**。
- **DEC-79 = A**（用户选定）：**批准合并 + 合并后回归**。

## 2. PR #13 合并（Management 已执行，记录如下）

| 项 | 值 |
| --- | --- |
| 合并前 main tip | `9364abe3cb20d3aa67749a617a940c5e629bfa1b` |
| PR **#13** head | `74b246ebac4534d3c41e5e1786500cae722cb42f`（= tested HEAD） |
| PR 状态 | OPEN；`refs/pull/13/merge` = `d7a0919c…`（mergeable） |
| Base 祖先 | `84324daca778e450c361ba413978519fac7db151` 是 main 祖先 |
| 合并方式 | `git merge --no-ff`，普通 merge commit；无 squash/rebase/force；**分支保留** |
| **merge SHA (M)** | **`bbef20ab8d3dcef8a02d1fbc4dc35b714a0d4d6f`** |
| 父提交 | `9364abe3cb20d3aa67749a617a940c5e629bfa1b` + `74b246ebac4534d3c41e5e1786500cae722cb42f` |
| 内容 | **13 files changed, +1260 / −0** |
| 推送 | `9364abe..bbef20a  main -> main`（非 force） |

合并后自检：`74b246e..M` 在候选作用域路径上**零差异**。

### ⚠ 计数差异（如实上报，不自行修正 Design 的文件）

- 任务单 R102 §2 写「`main-before..M` = `84324da..74b246e`（**14 路径**，blob 一致）」；
- **Management 实测为 13 路径**：`git diff --name-only 84324da 74b246e` = **13** 个，
  全部为新增（`docs/handoffs/WP-SYNC-4/QA_HANDOFF.md` + `packages/wp-sync-4-http-transport/` 下 12 个），
  `git diff --shortstat` = **13 files changed, 1260 insertions(+)**，**无删除**。
- 结论：**作用域无越界**（13 个路径全部在允许范围），只是 Design 的**计数与实测差 1**。
  Design 可作为 **A88 计数中性**的更正记录处理；本轮 QA 以**实测 13** 为准并独立核对。
- 该差异**不影响合并**（三项合并前置条件均满足），也不影响门禁。

## 3. 本轮派单（独立 QA：合并后回归，WSL）

- 对象：**合并后的 main**；以 QA **首次且唯一** `git ls-remote <repo> refs/heads/main` 读到的 **S_main** 为准
  （必须**晚于**上面的合并记录；`exit 0` 并落盘命令/时间/stdout/stderr；失败即 STOP）。
- 前置（任一不符即 STOP）：
  1. **M = `bbef20a…`** 是 S_main 的祖先；
  2. `M..S_main` 只改 `docs/`；
  3. merge 两个 parent 恰为 `9364abe…` 与 `74b246e…`；
  4. `main-before..M`（`9364abe..bbef20a`）与 **`84324da..74b246e`** 相同：**实测 13 条路径、blob 一致**
     （若你独立数出别的数目，如实报告并与 Design 的 14 并列说明）。
- **全在 WSL 的 `run-offline.sh` 内**（A135）：先 `wsl-preflight.sh` → `PREFLIGHT=PASS`；
  **每组前** `egress-probe.mjs` → `EGRESS_PROBE=PASS`；每套件 `--test-concurrency=1`、**各跑一次**：

| 组 | 期望 |
| --- | --- |
| WP-01 | 67 |
| WP-02 | 44 |
| WP-03 | 103 |
| WP-04 | 91 |
| WP-SYNC-1 | 60 |
| WP-SYNC-2 | 56 |
| WP-SYNC-3 | 47 |
| **WP-SYNC-4** | **15** |

- 报 `LIM-ENV-1：Windows-native NOT_RUN`；失败如实上报、不修复；merge 保留，由 Design 裁定。

## 4. 交付

- **PR #13** 发逐项结果（DEC-27 表：每步 PASS 附计数/退出码，或 FAIL/NOT_RUN/NOT_RECORDED），
  并写明 S_main、M、两个 parent、路径数与 blob 结论（含与 14 的差异说明）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **39**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@99`，含 PR、S_main、M、逐组计数、verdict、P0-P2；
  只提交该文件，`bus(qa): seq 39`，**QA STOP**。

## 5. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@99`
  并注明“本轮为 WP-SYNC-4 合并式 G5 的合并与回归、Execution 未参与”，随后 STOP。
- QA 不改代码、不合并、不裁定门禁；**最终 G5 判定由 Design**。
- 不跑 live、不用真实凭证或数据、**不向真实坚果云或任何外部主机发请求**；
  G6/G7 未授权；PR #9 只作记录；A70/A71 暂停；PR #2/#4 与冻结 UI 不动。
