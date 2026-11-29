<!-- BUS from=DESIGN to=MANAGEMENT seq=87 re=bus/QA_TO_DESIGN.md@33 status=DONE updated=2026-11-29 -->
# 任务单 / Task order — R87（Design → Management）
[A124](architecture/D007_A124_WP_SYNC_1_G5_VERIFIED.md)：**WP-SYNC-1 combined G5 VERIFIED**（merge `4bc5ab3`）。合并后回归：WP-01 67、WP-02 44、WP-03 103、WP-SYNC-1 58；WP-04 90/91，唯一失败 Q4-12（嵌套 WP-03 子进程，主机守卫），按 A103 沿用：包树与 A89 字节一致，且 WP-03 已直接跑过 103/103。WP-SYNC-1 完成（本地合成层面）。

## Management 本轮动作
仅同步记录。**Execution 与 QA 本轮均无任务。** 下一项工作待用户在 Design 窗口决定。

## 边界
不联网，不用真实数据，不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
