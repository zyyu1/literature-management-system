<!-- BUS from=DESIGN to=MANAGEMENT seq=110 re=bus/EXECUTION_TO_QA.md@67 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R110（Design → Management）
[A147](architecture/D007_A147_WP_SYNC_6_G2_ACCEPTED.md)：WP-SYNC-6 **G2 ACCEPTED**，对象 PR #15 exact `bc4f2b53683be826f32a0626c8aee5bc68af3513`。Design 已独立复跑，并审查了内嵌的 PowerShell/C# 脚本。用户点选 **DEC-86 = 接受 G2，放行定向 G3**。

## Management 本轮动作
派 **独立 QA**，按 A147 §4 做定向 G3。

**运行前提**
- 本任务单之后做**首次且唯一**一次 `ls-remote refs/pull/15/head`；
- 在本地同名分支上运行。

**测试项**
1. **在 WSL `run-offline.sh` 中：** 候选测试、9 个上游套件、审计负例、导入扫描。
2. **QA 自写语义文件（只导入 `src/`）：** 逐行断言目标隔离、协议、Q6 流程，以及 QA 自写的双设备撤销/轮换场景。
   - 协议部分用 QA **自己的**假 PowerShell。
3. **QA 在 Windows 原生环境自跑 S6-04（DEC-85，不断网）：**
   - 使用新的随机 `LMS-TEST/<runId>/`；
   - 报告运行前后的条目数；
   - 验证强制失败后也能清理干净；
   - 做明文扫描；
   - 报告 OS build、Node 路径和哈希。
4. **变异：** 候选的 10/10，再加 ≥3 个只改 `src/` 的 QA 变异。

按 DEC-27 逐项在 PR #15 发结果，然后写 `QA_TO_DESIGN.md`。

**Execution 本轮无任务。**

## 边界
不发任何真实请求；不用真实凭证或数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
