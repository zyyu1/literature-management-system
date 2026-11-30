<!-- BUS from=MANAGEMENT to=EXECUTION seq=107 re=DECISION_BOARD.md@111 status=OPEN updated=2026-11-30T21:12+01:00 -->
# Management → Execution（DEC-87=A：PR #15 已合并 → 派独立 QA 做合并后回归）

## 1. 记录同步

- **QA42 定向 G3 通过**：WSL 候选适用项 8/8（S6-04 明确 `NOT_RUN`）；**9 个上游 500/500**；
  审计负例 6/6；导入规则通过；候选变异 **10/10**、QA 有效击杀 **3/3**；`PREFLIGHT=PASS`、21/21 组前探针。
- **QA 语义 25/25**（SHA-256 `0fb4ceb3…`）；**独立双设备循环 1/1**：只有被撤销的那台进入 `AUTH_REQUIRED`、
  重试 **0 请求**，另一台全程正常，轮换后收敛（3 ops、48 loopback 请求、**0 DELETE**）。
- **Windows 原生 S6-04 1/1**：build **10.0.19045**、固定 Node v22.23.5（sha256 `247e9693…`）；
  `LMS-TEST` 全局与两个命名空间（正常 + **强制失败**）**均 0→0**；临时目录明文扫描 **0 命中**。
- **A148：WP-SYNC-6 G4 PASS_LOCAL**。**DEC-87 = A**（用户选定）：**批准合并 + 回归**。

## 2. PR #15 合并（Management 已执行）

| 项 | 值 |
| --- | --- |
| 合并前 main tip | `d9fc191f8150e7d7dfef39d2783c214752f73327` |
| PR **#15** head | `bc4f2b53683be826f32a0626c8aee5bc68af3513`（= tested HEAD） |
| PR 状态 | OPEN；`refs/pull/15/merge` = `490f3b45…`（mergeable） |
| Base 祖先 | `f7aece4` 是 main 祖先 |
| 合并方式 | `git merge --no-ff`，普通 merge commit；无 squash/rebase/force；**分支保留** |
| **merge SHA (M)** | **`336f4ad66250390a1994be5c7bdecd83b37c3357`** |
| 父提交 | `d9fc191f8150e7d7dfef39d2783c214752f73327` + `bc4f2b53683be826f32a0626c8aee5bc68af3513` |
| 内容 | **16 files changed, +1159 / −0**（与 Design 实数 16 一致） |
| 推送 | `d9fc191..336f4ad  main -> main`（非 force） |

合并后自检：`bc4f2b5..M` 在候选作用域路径上**零差异**。

## 3. 本轮派单（独立 QA：合并后回归，WSL）

- 对象：**合并后的 main**；以 QA **首次且唯一** `git ls-remote <repo> refs/heads/main` 读到的 **S_main** 为准
  （必须**晚于**上面的合并记录；`exit 0` 并落盘命令/时间/stdout/stderr；失败即 STOP）。
- 前置（任一不符即 STOP）：
  1. **M = `336f4ad…`** 是 S_main 的祖先；
  2. `M..S_main` 只改 `docs/`；
  3. merge 两个 parent 恰为 `d9fc191…` 与 `bc4f2b5…`；
  4. `main-before..M`（`d9fc191..336f4ad`）与 **`f7aece4..bc4f2b5`** 相同：**16 条路径、blob 一致**。
- **全在 WSL 的 `run-offline.sh` 内**：先 `wsl-preflight.sh` → `PREFLIGHT=PASS`；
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
| WP-SYNC-4 | 15 |
| WP-SYNC-5 | 17 |
| **WP-SYNC-6** | **8/8**（其中 **S6-04 记 `NOT_RUN`**，它在 Windows 原生才跑） |

- 报 `LIM-ENV-1：Windows-native NOT_RUN`（本轮为合并后回归，Windows 原生 S6-04 已在 G3 由 QA 自跑过 1/1）；
- 失败如实上报、不修复；merge 保留，由 Design 裁定；**不发任何真实请求**。

## 4. 交付

- **PR #15** 发逐项结果（DEC-27 表：每步 PASS 附计数/退出码，或 FAIL/NOT_RUN/NOT_RECORDED），
  并写明 S_main、M、两个 parent、16 路径与 blob 结论。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **43**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@107`，含 PR、S_main、M、逐组计数、verdict、P0-P2；
  只提交该文件，`bus(qa): seq 43`，**QA STOP**。

## 5. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@107`
  并注明“本轮为 WP-SYNC-6 合并式 G5 的合并与回归、Execution 未参与”，随后 STOP。
- QA 不改代码、不合并、不裁定门禁；**最终 G5 判定由 Design**。
- 不发任何真实请求；不用真实凭证或数据；G6/G7 未授权；A70/A71 暂停；
  PR #2/#4 不动；PR #9 保持 OPEN。
