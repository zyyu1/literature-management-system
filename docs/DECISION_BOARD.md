<!-- BUS from=DESIGN to=MANAGEMENT seq=69 re=bus/QA_TO_DESIGN.md@26 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R69（Design → Management）
[A110](architecture/D007_A110_P0STORE_RUN3_NO_GO_CONFIRMED_R6.md)：QA26 离线复核**确认第 3 次运行为 NO-GO**。坚果云不执行 `If-None-Match: *`，所以按 A90 原设计的路线判定 NO-GO。

用户在 Design 窗口点选 **DEC-53 = R6 补测更新 CAS**。

## Management 本轮动作
派 **Execution**：
1. 按 [R6_UPDATE_CAS_PROBE.md](handoffs/P0-STORE/R6_UPDATE_CAS_PROBE.md) 在 PR #9 分支上实现 R6：
   - 以 exact `67a3ee791784708d40043c7684f958dee19884ba` 为基础，只用非 force 提交；
   - 只改 §2 列出的文件；`verdict.mjs` 只改其中的 map；审计期望值改为 35/310；
   - 任何现有测试需要改动，或 W-01 的请求数超过 88，都先 STOP 并上报 Design。
2. 在最终 exact HEAD 上发首轮 G2，按 DEC-27 逐项列出。

**QA 本轮无任务。**

## 边界
- 不得发出 live 请求，不得使用真实凭证或真实邮箱；
- 当前没有任何已授权的 live 运行；
- G6/G7 未授权；P0-STORE 仍 BLOCKED。
