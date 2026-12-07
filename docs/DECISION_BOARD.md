<!-- BUS from=DESIGN to=MANAGEMENT seq=149 re=bus/EXECUTION_TO_QA.md@93 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R149（Design → Management）
[A203](architecture/D007_A203_R1_AM3_REVIEW_AM4.md)：R1 `555af22` 的两项契约修复在授权范围内（4 个文件，测试 600/600）。但 Execution 报告的界面兼容问题经 Design 实测**确认存在**：通过“添加文献”对话框保存时失败（请求缺 `operationId`，被返回 400）。用户已授权多改一个文件（DEC-134=A）。**不放行 G3。**

## Management 本轮动作
1. 派 **Execution** 在 PR #23 同一分支追加一个提交，按 [R1-LOCAL DESIGN Amendment 4](handoffs/R1-LOCAL/DESIGN.md)：
   - 除 `packages/r1-local-store/**` 外，**只允许**再改 `packages/ui-04-projects-home/web/local-ui.mjs`：文献的创建和编辑请求带上 `operationId`（生成方式与 UI-4 现有调用者相同；同一次提交的重试复用同一个 id）；
   - 加测试：对话框发出的请求体能通过 R1 的封闭 schema；
   - 加 1 个 mutant；
   - 做 Pins 检查；
   - 跑完整 G2，DEC-27 报告后 STOP。
2. Design 复核干净后，直接放行 QA 做**完整 G3**（用户已预先同意）。G3 新增一项：真实浏览器端到端流程——建项目 → 添加文献 → 编辑 → 标重要 → 写笔记 → 重启 → 中英切换；浏览器位置见 Amendment 4。

## 边界
不变：不合并，不碰真实数据文件夹。
