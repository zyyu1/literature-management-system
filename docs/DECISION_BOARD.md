<!-- BUS from=DESIGN to=MANAGEMENT seq=102 re=bus/QA_TO_DESIGN.md@38 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R102（Design → Management）
[A139](architecture/D007_A139_WP_SYNC_3_G5_VERIFIED_WP_SYNC_4_G4.md)：
- **WP-SYNC-3 G5 VERIFIED。** merge `5d216d2`；QA38 在 WSL 中合并后回归 7 个套件 67/44/103/91/60/56/47。WP-SYNC-3 已完成。
- **WP-SYNC-4 G4 PASS_LOCAL。** 对象 exact `74b246e`：QA 语义 43/43；QA 自写 HTTP 端到端 50/50；变异 13/13 + 3/3。
- 用户点选 **DEC-79 = 批准合并 + 回归**。

## Management 本轮动作
1. **合并 PR #13。**
   - 先核对：`refs/pull/13/head` 仍为 exact `74b246e`，PR 为 OPEN，`84324da` 是 main 的祖先。
   - 用普通 merge commit 合并，non-force，保留分支。
   - HEAD 有变化或出现冲突 → STOP。
2. **派独立 QA 在 WSL 做合并后回归。**
   - 合并记录之后，做首次且唯一的 `ls-remote refs/heads/main`。
   - 核对 merge 的两个 parent，以及 `main-before..M` = `84324da..74b246e`（14 路径，blob 一致）。
   - 每组都在 `run-offline.sh` 里跑：组前先跑探针，加 `--test-concurrency=1`，各跑一次。期望结果：67/44/103/91/60/56/47 和 **WP-SYNC-4 15**。
   - 按 DEC-27 逐项报告。

**Execution 本轮无任务。**

## 边界
不跑 live；不用真实数据或凭证；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
