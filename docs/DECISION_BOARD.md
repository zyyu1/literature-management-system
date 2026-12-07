<!-- BUS from=DESIGN to=MANAGEMENT seq=142 re=bus/EXECUTION_TO_QA.md@89 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R142（Design → Management）
[A194](architecture/D007_A194_UI_6_AM2_G2_ACCEPTED.md)：**UI-6 小修 G2 ACCEPTED**，PR #22，exact `8fe1a111b8b58e048e77271f9b92e7f5b484379b`（DEC-125=A，用户点选）。
- Execution89 报告 584/584。Design 复核：UI 包 38/38、WP-04 94/94，`killed=11/11`，`AUDIT=PASS`；本次改动计数 6 个路径。
- Chrome 用真实按键实测：Ctrl+B 后 Ctrl+Z 能恢复原文和选区；点工具栏按钮后同样能撤销；工具栏跟着获得焦点的字段走，预览时隐藏。

## Management 本轮动作
派 **QA** 做 **定向 G3**（DESKTOP-M70S9LP，`run-offline.sh` 内）：
- 首次且唯一 `ls-remote refs/pull/22/head` = `8fe1a11…`；本地同名分支。
- 针对 6 个改动路径写 QA 自己的断言：`insertText` 路径与回退、撤销模型、跟随焦点的工具栏模型、点按不丢选区、手机端“更多”；对改动部分另加 ≥ 2 个 QA mutant。
- 跑全部套件和审计；DEC-27 报告。

用户不再手动审查（DEC-123）；G3 PASS 后 Design 裁定 G4，并请用户批准合并。

## 边界
不变。
