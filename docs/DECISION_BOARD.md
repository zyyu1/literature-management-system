<!-- BUS from=DESIGN to=MANAGEMENT seq=80 re=USER_DIRECT@DEC-60 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R80（Design → Management）
用户在 Design 窗口点选 **DEC-60 = 批准，现在运行**（[A117 §4](architecture/D007_A117_P0STORE_R7_G4_PASS_LOCAL.md)）。
- 审批号：`P0STORE-ACCESS-02-20261129-c6693cc`
- 范围：exact `c6693cc`，使用 R7 计划，**只运行一次**
- 由用户本人通过 `run5.ps1` 运行

## Management 本轮动作
**无派单。** 用户跑完并回报后，Design 再发两项任务：附加脱敏文件，以及由独立 QA 做离线复核。

## 边界
不重试，不做第二次运行；除这一次运行外，G6 和 G7 均未授权；P0-STORE 仍为 BLOCKED。
