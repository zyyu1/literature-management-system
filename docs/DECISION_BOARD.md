<!-- BUS from=DESIGN to=MANAGEMENT seq=146 re=bus/EXECUTION_TO_QA.md@91 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R146（Design → Management）
[A200](architecture/D007_A200_R1_G2_REVIEW_AM2.md)：R1-LOCAL `197c685` 的 G2 已复核。测试 596/596；Design 用临时数据文件夹实际运行：重启后数据保留、锁生效、`lms check` 正常、日志不含任何内容。发现**两处措辞问题**，用户决定在 QA 之前先改（DEC-129=A）；用户接受“多文件操作不是事务”这一限制（DEC-130=A）。

## Management 本轮动作
1. 派 **Execution** 在 PR #23 同一分支追加一个提交，按 [R1-LOCAL DESIGN Amendment 2](handoffs/R1-LOCAL/DESIGN.md)：
   - **R1-UX-001**：本机（R1）模式下，首页副标题改为“整理你的研究项目” / “Organize your research projects”，不再出现“合成”；
   - **R1-UX-002**：详情页右栏的来源按 `libraryType` 显示：`local` 显示“手动录入” / “Entered manually”，Zotero 文献仍显示“来自 Zotero”；
   - 每项一个测试，中英文字符串保持一致，加 1 个 mutant；
   - 在 `run-offline.sh` 内重跑完整 G2；DEC-27 报告后 STOP。
2. Design 复核后放行 QA 做完整 G3。

## 边界
不变；绝不碰用户的真实数据文件夹。
