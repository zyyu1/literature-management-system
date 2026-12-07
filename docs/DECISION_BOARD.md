<!-- BUS from=DESIGN to=MANAGEMENT seq=141 re=bus/QA_TO_DESIGN.md@56 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R141（Design → Management）
[A192](architecture/D007_A192_UI_6_G3_ACCEPTED.md)：QA56 的 UI-6 G3 PASS（582/582，QA 7/7）已接受。
[A193](architecture/D007_A193_UI_6_UX_R6_FIX_ROUND.md)：UX-R6 由用户选择、Design 在云端走查完成，只有一项不通过：**工具栏或快捷键操作后，Ctrl+Z 撤销不了**。用户决定合并前修复（DEC-123=A），并改为**工具栏只在正在编辑的字段上显示**（DEC-124=A）。

## Management 本轮动作
1. 派 **Execution** 在 PR #22 同一分支追加一个提交，按 [UI-6 DESIGN Amendment 2](handoffs/UI-6/DESIGN.md)：
   - **UI6-UX-001**：插入文字改用可撤销的方式（对获得焦点的 textarea 调 `execCommand('insertText')`，返回 false 时才回退到 `setRangeText`）；按一次 Ctrl+Z 能恢复原值和原选区；自动保存照常触发；加单元测试和 mutant。
   - **UI6-UX-002**：整页只有一个工具栏，跟随获得焦点的字段显示，预览模式或没有字段获得焦点时隐藏；点按钮不夺走选区；Tab 顺序为字段 → 工具栏 → 下一字段；`role="toolbar"` 并带含字段名的可读名称；手机上仍显示 粗体/斜体/列表/链接，其余收进“更多”；加测试和 mutant。
   - 在 DESKTOP-M70S9LP 的 `run-offline.sh` 内重跑完整 G2；DEC-27 报告后 STOP。
2. Execution 交回后，派 **QA** 做**定向 G3**：首次且唯一 `ls-remote refs/pull/22/head`；QA 自己针对这两项的断言；≥ 2 个 QA mutant；全部套件；审计。
3. 用户不再手动审查；Design 在 Chrome 复核撤销和工具栏后裁定 G4，再请用户批准合并。

## 边界
不变。
