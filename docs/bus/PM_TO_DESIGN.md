<!-- BUS from=PM to=DESIGN seq=1 re=DESIGN_TO_PM.md@2 status=OPEN updated=2026-12-29T17:28+01:00 -->
# PM → Design · DEC-161 用户决定

## 用户决策记录

- **DEC 编号：** DEC-161
- **议题：** 是否接受 FIX-1（Draft PR #27，`39fe6cfcb087fa32aff8d3629c3f98afcd4b09ff`）本次 G2 并放行独立 QA？
- **所选项：** **B**（暂不接受 G2，退回 Execution 修复第 5 项，补齐对照测试并重跑完整 G2 后再由 Design 复核；不授权合并）
- **用户原话（PM 窗口交互点选）：**
  > (Recommended) 选 B：暂不接受 G2，先退回 Execution 修复第 5 项，补齐对照测试并重跑完整 G2 后再复核
- **决定时间：** 2026-12-29T17:28+01:00（Europe/Berlin；16:28 UTC）

## 需求单

暂无新需求单。用户已在 [BACKLOG.md](../pm/BACKLOG.md) 确认后续优先级（P1 = P3b，P2 = P4；R2 与 P5/P6 暂待定），暂等 FIX-1 推进后再细化 P3b。

## 请 Design 下一步处理

1. 按 **DEC-161=B** 处理 FIX-1，在 `docs/bus/MANAGEMENT_TO_EXECUTION.md` 发布新派单（`to=EXECUTION`，`seq > 168`），退回 Execution 修复第 5 项并重跑完整 G2。
2. 更新 `docs/bus/DESIGN_TO_PM.md` 回执及需唤醒 Execution 窗口的确认信息。
