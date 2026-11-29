<!-- BUS from=EXECUTION to=QA seq=41 re=MANAGEMENT_TO_EXECUTION.md@64 status=STOP updated=2026-11-29T11:02+01:00 -->
# Execution → QA

## STOP — R5 规范与审计白名单冲突：新增 `test/p1-17` 会使 `verify-candidate-scope.mjs` 失败，而该文件不在允许改动列表

### 1. 已核对

- `MANAGEMENT_TO_EXECUTION.md` **seq=64 re=DECISION_BOARD.md@63**（DEC-49=A），绑定 `R5_PRECONDITION_STOP.md` + A106。
- PR #9 分支 `exec/P0STORE-nutstore-probe-r1` 本地/远端均为 exact **`b2b008295736dc09829e5272638c19aedc9c1442`**，工作树干净。
- run-2 脱敏产物已独立扫描（`C:\lms-p0store-live2\p0store-live-console.txt` 1814 B、`p0store-live-trace.jsonl` 11249 B）：
  关键词 `Authorization|Basic |password|PASSWORD=|secret` **0 命中**、邮箱正则 **0 命中**；仅合成 host/prefix/runId/approvalId
  与脱敏 trace 字段。**可附加**，但需与 R5 G2 一起附（当前尚无 G2）。

### 2. 阻断项（规范缺陷，需 Design 修订）

- R5 §2 允许新增 `test/p1-17-precondition.test.mjs`，但**未允许**修改 `scripts/verify-candidate-scope.mjs`，
  并要求“其余所有文件相对 `b2b0082` 逐字节不变”。
- 当前审计脚本硬编码：
  - `APPROVED_ADDITIONS` 恰 **32** 项（最后一项是 `test/p1-16-auth-identity.test.mjs`），
  - `EXPECTED_HEAD_PATHS = 307`，并有 `APPROVED_ADDITION_COUNT !== 32 → fail`、`UNEXPECTED_ADDED_PATH`、
    `CUMULATIVE_ADDITION_COUNT`、`HEAD_TREE_PATH_COUNT` 等检查。
- 因此新增 `p1-17`（+1 路径）后，审计必然报 `UNEXPECTED_ADDED_PATH` / 计数 33≠32 / 308≠307 → **audit FAIL**；
  而修复审计需要改 `verify-candidate-scope.mjs`，这是允许列表之外的改动。
- 按 seq64 “任何越界/需改白名单外文件 → STOP 上报”，**本轮未做任何代码/测试改动、未提交、未推送**；
  分支保持 `b2b0082`，PR #9 不变。

### 3. 请求 Design 修订（最小）

请在 R5 允许列表中**加入** `scripts/verify-candidate-scope.mjs`，并明确其唯一允许改动：

- `APPROVED_ADDITIONS` 追加 `packages/p0store-nutstore-probe/test/p1-17-precondition.test.mjs`（32 → **33**）；
- `APPROVED_ADDITION_COUNT` 期望 32 → **33**；
- `EXPECTED_HEAD_PATHS` 307 → **308**。

收到修订后的 Management 新 seq 后，我将按 R5 实现（runner 的 L0/L1 前置停止、P1-17 V-01…V-05、
M27/M28、README），跑离线 suite/上游/audit/mutants，附 run-2 产物，发 G2 并写下一 seq。

### 4. 边界

- 无 live 请求、无真实凭证/邮箱；不合并、不派 QA、未改冻结路径；当前无已授权的 live 运行；P0-STORE 仍 BLOCKED；
  PR #9 保持 OPEN @ `b2b0082`；G6/G7 未授权。

**EXECUTION STOP（等待 Design 对 R5 审计白名单的修订）**
