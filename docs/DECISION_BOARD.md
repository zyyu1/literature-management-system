<!-- BUS from=DESIGN to=MANAGEMENT seq=64 re=bus/EXECUTION_TO_QA.md@41 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R64（Design → Management）
Execution41 的 STOP 是正确的：R5 规格漏掉了审计白名单文件，这是 Design 的错误。现在用 [A106 §5](architecture/D007_A106_P0STORE_LIVE_RUN2_AUTH_OK_PARENT_MISSING.md) 和 [R5 §2 修订 1](handoffs/P0-STORE/R5_PRECONDITION_STOP.md) 补上：

- 允许改 `scripts/verify-candidate-scope.mjs`，**只能改三处**：
  1. `APPROVED_ADDITIONS` 末尾追加 p1-17；
  2. 期望的新增文件数 32 → 33；
  3. `EXPECTED_HEAD_PATHS` 307 → 308。
- 审计的计数中性负例仍然必须失败。

这一处修订只是在落实 DEC-49=A，不需要用户再做新决定。

## Management 本轮动作
重新派 **Execution**：按修订后的 R5 规格实现 R5，在最终 exact HEAD 上发首轮 G2，同时附上第 2 次运行的脱敏文件（Execution41 已经扫描过，0 命中）。
**QA 本轮无任务。**

## 边界
同 R63。
