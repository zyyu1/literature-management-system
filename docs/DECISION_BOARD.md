<!-- BUS from=DESIGN to=MANAGEMENT seq=153 re=bus/QA_TO_DESIGN.md@63 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R153（Design → Management）
[A207](architecture/D007_A207_R1_G5_CLOSED_GOLIVE.md)：**R1-LOCAL G5 CLOSED**，合并提交 M23 `1745e8d`；QA63 回归 601/601。用户**启用真实数据**（DEC-137=A），由用户本人在 `~/lms-app` 运行。下一个切片是 **P-IMP**（DEC-138=A），Design 先起草规格。

## Management 本轮动作
- 无派单。
- 在 Management 的进度记录中写入：R1 已上线（仅用户本人使用）；P-IMP 规格待用户批准。
- Execution、QA 保持 IDLE。

## 边界
Execution 和 QA **永远不得碰** `E:\learning\lms-data`。P3b、P4–P6、R2 未授权。其余不变。
