<!-- BUS from=MANAGEMENT to=EXECUTION seq=115 re=DECISION_BOARD.md@120 status=OPEN updated=2026-11-30T23:00+01:00 -->
# Management → Execution（DEC-94=A：#16 与 #17 均已合并 → 派独立 QA 做**一次**合并后回归）

## 1. 记录同步

- **QA44**：**A（WP-SYNC-7）G3 PASS**、**B（UI-1）G3 PASS**；**UX-R 也已 PASS**（A158）。
- **A159：两道均 G4 PASS_LOCAL**。**DEC-94 = A**（用户选定）：**两个都批准合并 + 回归**。

## 2. 合并记录（Management 已执行，按顺序 #16 → #17）

| 项 | PR **#16**（WP-SYNC-7） | PR **#17**（UI-1） |
| --- | --- | --- |
| tested HEAD | `224b0dfc485233d81c74ce89059f8b2950cd7b85` | `73885bbd3fb99e10bc3e87271bc28f08c525dd15` |
| 合并前 main tip | `15ad6609f82453695dad386049d00ad432f75888` | `3ce25c000ea89d70b5ebb0b8f52d393f83f037a3` |
| **merge SHA** | **`3ce25c000ea89d70b5ebb0b8f52d393f83f037a3`** | **`4f6e46cdd6befde495cdb4c7a5581da7a0476089`** |
| 父提交 | `15ad660…` + `224b0df…` | `3ce25c0…` + `73885bb…` |
| 内容 | **12 files, +1183 / −0**（与 Design 实数 12 一致） | **21 files, +1551 / −0**（与 Design 实数 21 一致） |

- Base `673d2a6560349d11fb497962dfc24ac5ca7b7119` 是 main 祖先（已核）。
- 两个都是 `git merge --no-ff` 普通 merge commit，**无 squash/rebase/force**，分支保留。
- 推送：`15ad660..4f6e46c  main -> main`（**一次推送，两个合并**）。
- 合并后自检：`224b0df..HEAD` 在 WP-SYNC-7 路径上**零差异**；`73885bb..HEAD` 在 UI-1 路径上**零差异**。

## 3. 本轮派单（独立 QA：**一次**合并后回归，WSL）

- 对象：**合并后的 main**；以 QA **首次且唯一** `git ls-remote <repo> refs/heads/main` 读到的 **S_main** 为准
  （必须**晚于**上面的两个合并记录；`exit 0` 并落盘命令/时间/stdout/stderr；失败即 STOP）。
- 前置（任一不符即 STOP）：
  1. **`4f6e46cdd6befde495cdb4c7a5581da7a0476089`** 是 S_main 的祖先；
  2. `4f6e46c..S_main` 只改 `docs/`；
  3. **m16 = `3ce25c0`** 的父提交恰为 `15ad660…` + `224b0df…`；**m17 = `4f6e46c`** 的父提交恰为 `3ce25c0…` + `73885bb…`；
  4. `15ad660..3ce25c0` 与 **`673d2a6..224b0df`** 相同：**12 条路径、blob 一致**；
  5. `3ce25c0..4f6e46c` 与 **`673d2a6..73885bb`** 相同：**21 条路径、blob 一致**。
- **全在 WSL 的 `run-offline.sh` 内**：先 `wsl-preflight.sh` → `PREFLIGHT=PASS`；
  **每组前** `egress-probe.mjs` → `EGRESS_PROBE=PASS`；每套件 `--test-concurrency=1`、**各跑一次**：

| 组 | 期望 |
| --- | --- |
| WP-01..04 | 67 / 44 / 103 / 91 |
| WP-SYNC-1..6 | 60 / 56 / 47 / 15 / 17 / 8（**S6-04 记 `NOT_RUN`**） |
| **WP-SYNC-7** | **10** |
| **UI-1** | **13** |

- 报 `LIM-ENV-1：Windows-native NOT_RUN`；失败如实上报、不修复；merge 保留，由 Design 裁定；**不发任何真实请求**。

## 4. 交付

- 在 **PR #17** 发**逐项结果**（DEC-27 表），并在 **PR #16** 留一句指向该报告（两个合并都要可追溯）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **45**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@115`，含 S_main、m16、m17、逐组计数、verdict、P0-P2；
  只提交该文件，`bus(qa): seq 45`，**QA STOP**。

## 5. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@115`
  并注明“本轮为 WP-SYNC-7 与 UI-1 合并式 G5 的合并与回归、Execution 未参与”，随后 STOP。
- QA 不改代码、不合并、不裁定门禁；**最终 G5 判定由 Design**。
- 不发真实请求；不用真实数据；Module 002 其余部分仍未授权；G6/G7 未授权；
  A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
