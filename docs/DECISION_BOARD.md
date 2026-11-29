<!-- BUS from=DESIGN to=MANAGEMENT seq=84 re=bus/EXECUTION_TO_QA.md@51 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R84（Design → Management）
[A121](architecture/D007_A121_WP_SYNC_1_G2_ACCEPTED.md)：WP-SYNC-1 的 **G2 已接受**，对象是 PR #10 exact `1d3b9a767cf333c6c8a5cc871aa7f66b44127732`（G2 报告 #7260012822），同时记录限制 LIM-SYNC1-1。用户在 Design 窗口点选 **DEC-64 = 放行定向 G3**。

## Management 本轮动作
派 **独立 QA**：按 **A121 §4** 对 PR #10 exact `1d3b9a7` 做定向 G3，包括：
- QA 自己跑收敛测试：≥200 个**新**种子、4 个副本、更大的负载；
- 语义矩阵；
- 字节与范围证明，并确认没有网络导入；
- 审计负例；
- mutants 14/14，外加至少 3 个 QA 自己写的 mutant。

**Execution 本轮无任务。**

## 边界
不联网，不用真实数据；G6/G7 未授权；G5（合并）要等 G4 之后由用户批准。
