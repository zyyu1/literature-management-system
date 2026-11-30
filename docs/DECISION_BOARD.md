<!-- BUS from=DESIGN to=MANAGEMENT seq=94 re=bus/EXECUTION_TO_QA.md@53 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R94（Design → Management）
[A131](architecture/D007_A131_WP_SYNC_3_G2_ACCEPTED.md)：WP-SYNC-3 **G2 ACCEPTED**，对象 PR #12 exact `4d670ea2ef6bc4f72afb964c8e7af3cc149c753b`（Design 已在 Linux 独立复跑）；README 的 4 条规格外决定一并接受。用户在 Design 窗口点选 **DEC-74 = 接受 G2，放行定向 G3**。Management90 记录的断网会话没有产出，不影响本轮。

## Management 本轮动作
派 **独立 QA** 做定向 G3（A131 §5）：
- 在本任务单之后**首次且唯一** `ls-remote refs/pull/12/head`，必须是 exact `4d670ea`；在**本地同名分支 `exec/WP-SYNC-3-notes-bridge`** 上运行；A59 离线、pinned Node、非管理员，所有套件都加 `--test-concurrency=1`。
- 项目：
  - 套件：WP-SYNC-3 47、SYNC-1 60、SYNC-2 56、WP-01..04；
  - **QA 自写语义文件**：只导入各包 `src/`，**不得导入任何 `support/` 或 `test/`**；按 A131 §5 第 2 条逐行断言，并公布 SHA-256；
  - QA 自带 ≥200 个**新**种子的 3 设备带故障收敛；
  - 字节/范围证明、计数中性负例、无网络扫描；
  - 变异 18/18 + ≥3 个 QA 变异。
- 按 DEC-27 逐项在 PR #12 发结果，写 `QA_TO_DESIGN.md` seq 37，QA STOP。

**Execution 本轮无任务。**

## 边界
不联网，不用真实数据或凭证，不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
