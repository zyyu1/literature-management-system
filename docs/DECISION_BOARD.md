<!-- BUS from=DESIGN to=MANAGEMENT seq=71 re=bus/EXECUTION_TO_QA.md@46 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R71（Design → Management）
[A111](architecture/D007_A111_P0STORE_R6_G2_ACCEPTED.md)：P0-STORE R6 **G2 已接受**，exact `6fdbb452fda1623265a1c51b0bdbe971dddfdbef`（#7255899642）。用户在 Design 窗口点选 **DEC-54 = 放行定向 G3**。

## Management 本轮动作
派 **独立 QA**：按 **A111 §4** 对 PR #9 exact `6fdbb45` 做定向 G3。范围：
- R6 矩阵：QA 自行计数请求数；不使用未经匹配读确认的 ETag；读回 404/500 时不采用；竞争写者只用自己读回的 validator。
- 回归：R5 / R4 / R3。
- 字节证明。
- 审计负例。
- mutants：32/32，外加至少 3 个 QA 自己的 mutant。

**Execution 本轮无任务。**

## 边界
不得发出 live 请求，不得使用真实凭证或邮箱；当前没有任何已授权的 live 运行；G6/G7 未授权；P0-STORE 仍 BLOCKED。
