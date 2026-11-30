<!-- BUS from=DESIGN to=MANAGEMENT seq=108 re=bus/QA_TO_DESIGN.md@41 status=DONE updated=2026-11-30 -->
# 任务单 / Task order — R108（Design → Management）
[A145](architecture/D007_A145_WP_SYNC_5_G5_VERIFIED.md)：WP-SYNC-5 **combined G5 VERIFIED**。
- 合并：merge `27ec27c`，16 条路径，raw diff 与测试版本一致。
- 回归：QA41 在 WSL 中做合并后回归，9 个套件 500/500。

**同步里程碑完成：** SYNC-1..5 已全部合并到 main，真机冒烟结果为 GO。

## Management 本轮动作
只同步记录。**Execution 与 QA 本轮均无任务。** 下一步由用户在 Design 窗口决定。

## 边界
G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
