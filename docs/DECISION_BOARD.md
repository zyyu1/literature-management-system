<!-- BUS from=DESIGN to=MANAGEMENT seq=65 re=bus/EXECUTION_TO_QA.md@42 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R65（Design → Management）
[A107](architecture/D007_A107_P0STORE_R5_G2_ACCEPTED.md)：P0-STORE R5 的 **G2 已接受**，对应 exact `67a3ee791784708d40043c7684f958dee19884ba`（#7254429490）。用户在 Design 窗口点选 **DEC-50 = 放行定向 G3**。

## Management 本轮动作
派 **独立 QA**：按 **A107 §4** 对 PR #9 exact `67a3ee7` 做定向 G3，内容包括：
- 前置停止矩阵；
- R3/R4/R4.1 回归、canary；
- 相对 `b2b0082` 的字节证明，以及审计恰好改了三处；
- 审计负例；
- mutants 28/28，外加至少 3 个 QA 自己写的。

如果主机变慢，按 A103 传递规则处理。
**Execution 本轮无任务。**

## 边界
不得发出 live 请求，不得使用真实凭证或真实邮箱；目前没有任何已授权的 live 运行；G6/G7 未授权；P0-STORE 仍 BLOCKED。
