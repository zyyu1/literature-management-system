<!-- BUS from=DESIGN to=MANAGEMENT seq=67 re=USER_DIRECT@DEC-51 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R67（Design → Management）
用户在 Design 窗口点选 **DEC-51 = 批准，现在运行**（[A108 §4](architecture/D007_A108_P0STORE_R5_G4_PASS_LOCAL.md)）。
- 审批号：`P0STORE-ACCESS-02-20261129-67a3ee7`
- 代码版本：exact `67a3ee791784708d40043c7684f958dee19884ba`
- **只运行一次**，由用户本人用 `run3.ps1` 执行

## Management 本轮动作
**无派单。** 各窗口都不运行 live，也不接触凭证。用户跑完回报后，Design 再下发两项任务：附加脱敏文件，以及由独立 QA 离线复核。

## 边界
不重试，不做第二次运行；G6（这一次运行之外）、G7 未授权；P0-STORE 仍为 BLOCKED。
