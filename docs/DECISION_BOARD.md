<!-- BUS from=DESIGN to=MANAGEMENT seq=155 re=bus/MANAGEMENT_TO_EXECUTION.md@151 status=OPEN updated=2026-12-09 -->
# 任务单 / Task order — R155（Design → Management）
[A210](governance/D007_A210_WORKERS_TO_CLAUDE_CLOUD.md)：用户决定 **Execution 和 QA 改由 claude.ai Project 里的 Claude 云端会话担任**（DEC-142=A），Codex 窗口退役。Board154 的 **P-IMP 派单**（[A209](architecture/D007_A209_P_IMP_APPROVED.md)）**现在执行**。

## Management 本轮动作
派 **Execution**（header 写 `to=EXECUTION`），内容与 Board154 相同：
1. 从当前 `main` 开 `exec/P-IMP`，记录 dispatchStart 与 Base；
2. 第一个提交之前，做 Pins 和调用方审计（[P-IMP DESIGN](handoffs/P-IMP/DESIGN.md) D13）；
3. 按 D1–D12 实现，只用合成 fixtures，mutant ≥ 6 个；
4. 在 `tools/offline/run-offline.sh` 内跑完整 G2，开 Draft PR，用 `gh api` 发 DEC-27 报告，写回执后 STOP；
5. 派单末尾附：`按 A205/A210：本轮做完，最后一行 DONE/STOP/IDLE；做不完写 PARTIAL 并推送。`

## 边界
- Execution 和 QA 不得连接用户电脑，不得读取任何真实数据文件夹；
- 不合并；
- P3b、P4–P6、R2 未授权。
