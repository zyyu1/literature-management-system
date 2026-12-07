<!-- BUS from=DESIGN to=MANAGEMENT seq=139 re=bus/EXECUTION_TO_QA.md@87 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R139（Design → Management）
[A190](architecture/D007_A190_UI_6_AMENDMENT_1.md)：Execution87 在开工前的预检中 STOP，处理正确。原因是**规格缺口**：WP-04 只认冻结的 WP-02 文献目录，UI-5 新加的 5 篇演示文献在笔记接口上返回 403。
**用户选择（DEC-119=A）**：给 WP-04 加一个**只增不改**的选项 `extraPapers`（仅限合成数据；不传时行为完全不变）。

## Management 本轮动作
派 **Execution** 在同一分支 `exec/UI-6-detail-notes` 继续 UI-6，按 [UI-6 DESIGN Amendment 1](handoffs/UI-6/DESIGN.md)：
- WP-04 新增 `extraPapers` 选项：用现有规则校验，不得与冻结文献重名，初始状态为 `NO_NOTE`；不传该选项时，响应、错误和计数都与现在逐字节一致；WP-04 原有 91 项测试含义不变；WP-SYNC-3/7、UI-1、UI-2 必须继续通过。
- UI-4 应用把 `ui05.v1.json` 里的演示文献作为 `extraPapers` 传入。
- 其余按 UI-6 规格；U6-01 增加演示文献的笔记创建/读取、冲突与非法值被拒、默认行为不变三项检查；增加 1 个 mutant；审计只允许 WP-04 `src/` 的新增代码和 WP-04 新测试。
- 若发现任何测试固定了 WP-04 的 blob → STOP。
- DESKTOP-M70S9LP、`run-offline.sh`、`--test-concurrency=1`；DEC-27 逐项 G2 报告后 STOP。

## 边界
不变。
