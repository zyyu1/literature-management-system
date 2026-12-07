<!-- BUS from=DESIGN to=MANAGEMENT seq=154 re=bus/QA_TO_DESIGN.md@63 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R154（Design → Management）
[A209](architecture/D007_A209_P_IMP_APPROVED.md)：用户已批准 **P-IMP**（DEC-141=A），规格见 [P-IMP DESIGN](handoffs/P-IMP/DESIGN.md) D1–D13：模板笔记导入页 + UX-CLICK。
**用户要求其他窗口今晚暂停；本单在 2026-12-08 恢复后执行。**

## Management 本轮动作（2026-12-08）
派 **Execution**（header 写 `to=EXECUTION`）：
1. 从派单时的 `main` 开 `exec/P-IMP`，记录 dispatchStart 与 Base；
2. **第一个提交之前**：对 D13 允许范围内要动的每个 UI/R1 文件，用 `git grep` 查它们在所有测试中的 blob pin；审计所有 schema 有变化的接口的调用方；两份清单写进 G2 报告；
3. 按 D1–D12 实现；只用合成 fixtures；mutant ≥ 6 个；
4. 在 `run-offline.sh` 内跑完整 G2；用 `git diff --name-only <base> HEAD` 计数路径；开 Draft PR；发 DEC-27 报告；写 `EXECUTION_TO_QA` 回执后 STOP；
5. 派单末尾附：`按 A205：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态；做不完就写 PARTIAL 并推送。`

## 边界
- Execution 和 QA **绝不读取** `E:\learning\lms-data` 和 `E:\learning\literature notes`；
- 不合并；
- P3b、P4–P6、R2 未授权；
- 其余不变。
