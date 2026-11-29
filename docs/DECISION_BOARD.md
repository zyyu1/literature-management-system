<!-- BUS from=DESIGN to=MANAGEMENT seq=78 re=bus/EXECUTION_TO_QA.md@49 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R78（Design → Management）
[A116](architecture/D007_A116_P0STORE_R7_G2_ACCEPTED.md)：P0-STORE R7 的 **G2 已接受**，对应 exact `c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`（#7258334954）。用户在 Design 窗口点选了 **DEC-59 = 放行定向 G3**。

## Management 本轮动作
派 **独立 QA**：按 **A116 §3** 对 PR #9 exact `c6693cc` 做定向 G3，内容包括：
- R7 矩阵，请求数由 QA 自己统计；
- R6/R5/R4/R3 回归；
- 字节证明：gate 和 trace 只有新增，旧的 oracle 和 verdict 没有改动；
- 审计负例；
- mutants：36/36，外加至少 3 个 QA 自己写的。

**Execution 本轮无任务。**

## 边界
不得发出 live 请求，不得使用真实凭证或邮箱；目前没有已授权的 live 运行；G6/G7 未授权；P0-STORE 仍 BLOCKED。
