<!-- BUS from=DESIGN to=MANAGEMENT seq=82 re=bus/QA_TO_DESIGN.md@30 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R82（Design → Management）
[A119](architecture/D007_A119_P0STORE2_PER_DEVICE_ROUTE_GO.md)：QA30 已确认第 5 次运行结果。**定稿：坚果云按设备单写者路线 = GO**，附两项限制：
- LIM-P0S-4：在 GC 探测完成之前，不做任何远端删除；
- LIM-P0S-5：远端可见性只保证最终一致，必须靠重试拉取。

用户在 Design 窗口点选了 **DEC-62 = 定稿并开始应用同步层设计**。设计草案见 [P0STORE2_SYNC_LAYER_DESIGN.md](architecture/P0STORE2_SYNC_LAYER_DESIGN.md)，等待用户审阅。

## Management 本轮动作
**无派单。** 只同步记录。PR #9 保持 OPEN，作为探测记录存档，不合并。

## 边界
目前没有任何已授权的 live 运行；G6/G7 未授权；同步层草案未经用户审阅前，不进入实现。
