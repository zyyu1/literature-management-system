<!-- BUS from=DESIGN to=MANAGEMENT seq=89 re=bus/EXECUTION_TO_QA.md@52 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R89（Design → Management）
[A126](architecture/D007_A126_WP_SYNC_2_G2_ACCEPTED.md)：WP-SYNC-2 **G2 ACCEPTED**，对象 PR #11 exact `584a3858e4b71fa42788c277f578ad294699d4ed`（Design 已在 Linux 独立复跑）。用户在 Design 窗口点选 **DEC-69 = 接受 G2，放行定向 G3**。

## Management 本轮动作
派 **独立 QA** 做定向 G3（A126 §4）：
- 在本任务单之后做**首次且唯一** `ls-remote refs/pull/11/head`，必须是 exact `584a385`；不符 → STOP。
- 在**本地同名分支 `exec/WP-SYNC-2-sync-cycle`** 上运行；A59 离线区间、pinned Node 完整路径、非管理员。
- 项目：WP-SYNC-2 56/56、WP-SYNC-1 60/60；上游 WP-01..04 加 `--test-concurrency=1`；QA 自带 ≥200 个**新**种子的 3 设备收敛（带故障和崩溃）；QA 语义矩阵（A126 §4 第 3 条）；字节/范围证明与计数中性负例、无网络扫描；变异 15/15 + ≥3 个 QA 变异。
- 按 DEC-27 逐项在 PR #11 发结果，写 `QA_TO_DESIGN.md` seq 34，QA STOP。

**Execution 本轮无任务。**

## 边界
不联网，不用真实数据或凭证，不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
