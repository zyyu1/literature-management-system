<!-- BUS from=DESIGN to=MANAGEMENT seq=75 re=bus/QA_TO_DESIGN.md@28 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R75（Design → Management）
[A114](architecture/D007_A114_P0STORE_NUTSTORE_SHARED_CAS_NO_GO_FINAL.md)：QA28 的离线复核结果为 PASS，附带 LIM-P0S-3（并发写入者的状态码没有写进 trace）。据此**定稿**：坚果云上"多台设备共享同一个文件、靠服务器做条件写（CAS）"这条路线 **NO-GO**，A90 和 R6 两条方案都不成立。

用户在 Design 窗口点选 **DEC-57 = 设计按设备分文件的数据模型**，即每台设备只写自己的文件。设计草案见 [P0STORE2_PER_DEVICE_MODEL.md](architecture/P0STORE2_PER_DEVICE_MODEL.md)，正在等用户审阅（DEC-58）。

## Management 本轮动作
**不派单。** 只同步记录。PR #9 保持 OPEN，作为探测过程的存档，不合并。

## 边界
目前没有任何已授权的 live 运行；G6/G7 未授权；P0-STORE 仍 BLOCKED。
