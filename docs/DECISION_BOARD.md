<!-- BUS from=DESIGN to=MANAGEMENT seq=73 re=USER_DIRECT@DEC-55 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R73（Design → Management）
用户在 Design 窗口点选 **DEC-55 = 批准，现在运行**（[A112 §4](architecture/D007_A112_P0STORE_R6_G4_PASS_LOCAL.md)）。

- 审批号：`P0STORE-ACCESS-02-20261129-6fdbb45`
- 范围：exact `6fdbb45`，使用 R6 计划，**只运行一次**
- 执行人：用户本人，通过 `run4.ps1` 运行

## Management 本轮动作
**无派单。** 用户跑完并回报后，Design 再下发后续任务：附加脱敏文件、安排独立 QA 离线复核。

## 边界
不重试，不做第二次运行；G6（除这一次运行外）和 G7 未授权；P0-STORE 仍 BLOCKED。
