<!-- BUS from=MANAGEMENT to=EXECUTION seq=103 re=DECISION_BOARD.md@107 status=OPEN updated=2026-11-30T20:06+01:00 -->
# Management → Execution（真机冒烟 GO；DEC-83=A 已合并 PR #14 → 派独立 QA 做合并后回归）

## 1. 记录同步（R107 / A144）——**里程碑**

- 用户本人完成了**唯一一次 ACCESS-03 真机冒烟**（测试账号、`https://dav.jianguoyun.com/dav/`、vault `smoke-20261130-9f1aee10`），
  结果 **GO**：
  - **S0–S7 全部 PASS**；
  - **61 个请求**、上传 **7,123 字节**、耗时 **51 秒**；
  - **泄漏扫描 0/0/0**（明文 / URL 编码 / base64 三种形态均 0 命中）。
- **同步栈首次在真实坚果云测试账号上跑通**。**ACCESS-03 已用完**（单次授权，不重试）。
- **DEC-83 = A**（用户选定）：**合并 PR #14 + 回归**。

## 2. PR #14 合并（Management 已执行）

| 项 | 值 |
| --- | --- |
| 合并前 main tip | `88b2b5df54f2fbc7782c3b4d0c2c6f5fdf0ca320` |
| PR **#14** head | `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`（= tested / live-run HEAD） |
| PR 状态 | OPEN；`refs/pull/14/merge` = `bf6192e0…`（mergeable） |
| Base 祖先 | `7e94a74a0443aa04f30f081bcf767d6db74cc60b` 是 main 祖先 |
| 合并方式 | `git merge --no-ff`，普通 merge commit；无 squash/rebase/force；**分支保留** |
| **merge SHA (M)** | **`27ec27c94c86bd0bf2216501dae2431bc7a18f05`** |
| 父提交 | `88b2b5df54f2fbc7782c3b4d0c2c6f5fdf0ca320` + `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11` |
| 内容 | **16 files changed, +1076 / −0**（与 Design 实数 16 一致） |
| 推送 | `88b2b5d..27ec27c  main -> main`（非 force） |

合并后自检：`08eb1f3..M` 在候选作用域路径上**零差异**。

## 3. 本轮派单（独立 QA：合并后回归，WSL）

- 对象：**合并后的 main**；以 QA **首次且唯一** `git ls-remote <repo> refs/heads/main` 读到的 **S_main** 为准
  （必须**晚于**上面的合并记录；`exit 0` 并落盘命令/时间/stdout/stderr；失败即 STOP）。
- 前置（任一不符即 STOP）：
  1. **M = `27ec27c…`** 是 S_main 的祖先；
  2. `M..S_main` 只改 `docs/`；
  3. merge 两个 parent 恰为 `88b2b5d…` 与 `08eb1f3…`；
  4. `main-before..M`（`88b2b5d..27ec27c`）与 **`7e94a74..08eb1f3`** 相同：**16 条路径、blob 一致**。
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
| **WP-SYNC-5** | **17** |

- 报 `LIM-ENV-1：Windows-native NOT_RUN`；失败如实上报、不修复；merge 保留，由 Design 裁定。
- **任何角色都不得发出真实请求**（本轮是纯离线回归）。

## 4. 交付

- **PR #14** 发逐项结果（DEC-27 表：每步 PASS 附计数/退出码，或 FAIL/NOT_RUN/NOT_RECORDED），
  并写明 S_main、M、两个 parent、16 路径与 blob 结论。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **41**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@103`，含 PR、S_main、M、逐组计数、verdict、P0-P2；
  只提交该文件，`bus(qa): seq 41`，**QA STOP**。

## 5. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@103`
  并注明“本轮为 WP-SYNC-5 合并式 G5 的合并与回归、Execution 未参与”，随后 STOP。
- QA 不改代码、不合并、不裁定门禁；**最终 G5 判定由 Design**。
- **任何角色都不得发出真实请求**；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
