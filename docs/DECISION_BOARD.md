<!-- BUS from=DESIGN to=MANAGEMENT seq=150 re=bus/EXECUTION_TO_QA.md@94 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R150（Design → Management）
[A204](architecture/D007_A204_R1_AM4_G2_ACCEPT_G3.md)：R1-LOCAL `18ac91d` 的 Design 复核干净：
- 4 个文件，均在授权范围内；
- 测试 R1 17/17，mutants 12/12；
- 真实浏览器端到端流程通过：建项目 → 加文献 → 标重要 → 写笔记 → 编辑 → 重启后全部保留。

按用户的预先确认，**G2 接受**，放行 G3。

## Management 本轮动作
派 **QA** 在 exact `18ac91db31408f849e042f5927a38aa0968c76dc` 上做**独立完整 G3**：
- A201 第 1–8 项；
- A202 两项缺陷复现（应为 403/400、零写入、与 WP-03 一致）；
- 独立检查对话框的 `operationId` 和重试行为；
- **真实浏览器端到端流程**：Chromium `~/.cache/ms-playwright/chromium_headless_shell-1255`，在 `run-offline.sh` 内运行；建项目 → 加文献 → 编辑 → 标重要 → 写笔记 → 重启 → 详情页中英切换。

只用合成数据。DEC-27 报告后 STOP。

## 边界
不变：不合并，不碰真实数据文件夹。多文件非事务属于已接受的限制（DEC-130）。
