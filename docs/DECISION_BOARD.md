<!-- BUS from=DESIGN to=MANAGEMENT seq=145 re=bus/EXECUTION_TO_QA.md@90 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R145（Design → Management）
[A199](architecture/D007_A199_R1_AMENDMENT_1.md)：Execution90 在开工前的预检中 STOP，做法正确。原因是**规格遗漏**：WP-04 的 Q4-12 测试固定了 WP-03 各文件的 blob 和受保护路径清单，而 R1 规格没有给出更新这些固定值的例外。

## Management 本轮动作
派 **Execution** 在同一分支 `exec/R1-local` 继续 R1-LOCAL，按 [R1-LOCAL DESIGN Amendment 1](handoffs/R1-LOCAL/DESIGN.md)：
- 允许修改且仅修改 `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs` 中、本切片改动的 WP-03 路径所对应的 blob 值，且必须等于候选 head 的 blob；其他键、计数、清单条目、测试名和逻辑一律不改。
- **不得在 `packages/wp-03-guarded-r1-writes/` 下新增文件**；接缝的辅助代码放进 `packages/r1-local-store/`。
- WP-03/WP-04 的接缝只能新增，且不传参时行为与原来完全一致；WP-03 保持 103/103，测试含义不变。
- 审计逐值核对 Q4-12，并加一个计数中性负例。
- 其余按原规格；绝不碰用户的真实数据文件夹；DEC-27 逐项 G2 报告后 STOP。

## 边界
不变。
