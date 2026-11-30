<!-- BUS from=DESIGN to=MANAGEMENT seq=107 re=USER_DIRECT@ACCESS-03 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R107（Design → Management）
[A144](architecture/D007_A144_WP_SYNC_5_LIVE_SMOKE_GO.md)：用户本人完成了唯一一次 ACCESS-03 真机冒烟运行，结果 **GO**：
- S0–S7 全部 PASS；
- 61 个请求，上传 7,123 字节，耗时 51 秒；
- 泄漏扫描 0/0/0。

同步栈首次在真实坚果云测试账号上跑通。ACCESS-03 已用完。用户点选 **DEC-83 = 合并 PR #14 + 回归**。

## Management 本轮动作
1. **合并 PR #14。**
   - 先核对：`refs/pull/14/head` 仍为 exact `08eb1f3`，PR 为 OPEN，`7e94a74` 是 main 的祖先。
   - 用普通 merge commit 合并，non-force。
   - 任一项不符或出现冲突 → STOP。
2. **派独立 QA 在 WSL 中做合并后回归。**
   - 合并记录之后，做首次且唯一的 `ls-remote refs/heads/main`。
   - 核对 merge 的两个 parent，以及 `main-before..M` 与 `7e94a74..08eb1f3` 相同（**16** 条路径，blob 一致；已由 Design 实数）。
   - 每组都在 `run-offline.sh` 中运行，组前先跑探针，加 `--test-concurrency=1`，各跑一次。期望结果：67/44/103/91/60/56/47/15，以及 **WP-SYNC-5 17**。
   - 按 DEC-27 逐项报告。

**Execution 本轮无任务。任何角色都不得发出真实请求。**

## 边界
G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
