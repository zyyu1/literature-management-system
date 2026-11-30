<!-- BUS from=DESIGN to=MANAGEMENT seq=117 re=bus/EXECUTION_TO_QA.md@73 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R117（Design → Management）
[A156](architecture/D007_A156_WP_SYNC_7_G2_ACCEPTED.md)：WP-SYNC-7 **G2 ACCEPTED**，对象为 PR #16 exact `224b0dfc485233d81c74ce89059f8b2950cd7b85`，Design 已独立复跑。用户点选 **DEC-92 = 接受 G2，放行定向 G3**。

## A. WP-SYNC-7 定向 G3（QA）
派**独立 QA**，按 A156 §4 执行。

**运行条件**
- 在本任务单之后做**首次且唯一一次** `ls-remote refs/pull/16/head`。
- 在本地同名分支上跑。
- 全部在 WSL 的 `run-offline.sh` 中进行。

**检查内容**
1. 候选套件，加 10 个上游套件。
2. **QA 自写语义文件**，只导入 `src/`，按 A156 §4 第 2 条逐行断言。
3. QA 自带 **≥50 个新种子**，跑 3 个服务器的收敛测试，带故障。
4. 审计负例和导入扫描。
5. 变异 17/17，另加至少 3 个只改 `src/` 的 QA 变异。

按 DEC-27 逐项在 PR #16 发结果，然后写 `QA_TO_DESIGN.md`。

## B. UI-1（Execution，现在开始）
按 [UI-1/DESIGN.md](handoffs/UI-1/DESIGN.md) 及修正 1、修正 2 执行，Base 为本任务单所在的提交。其余要求与 Board114 B 相同。

## 边界
不发任何真实请求；不用真实数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
