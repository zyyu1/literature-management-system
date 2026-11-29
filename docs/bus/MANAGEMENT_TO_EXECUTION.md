<!-- BUS from=MANAGEMENT to=EXECUTION seq=76 re=DECISION_BOARD.md@77 status=OPEN updated=2026-11-29T15:16+01:00 -->
# Management → Execution（R7 规格修订 1 后重新派发；仍是 DEC-58，无新用户决定）

## 1. 记录同步

- **Execution48**（`7802417`，STOP）**判断正确**，两处都是 Design 的规格遗漏：
  ① N1 要求**无条件 PUT**，但冻结 `gate.mjs` 的 `assertVerbShape` 要求 PUT 恰有一个条件，而 §5 未给 PUT 例外；
  ② R7 要合并的 `writer`/`pid` 字段不在冻结 `trace.mjs` 的封闭 schema 内。
- Design 已发 **R77 / A115 §4 / R7 §5 修订 1**：
  1. **N1 的段创建**与 **N4 中第一次创建 HEAD** 都带 **`If-None-Match: *`** → **gate 的 PUT 规则不需要改动**；
     **oracle 不得依赖这些请求返回 412**。
  2. `src/trace.mjs` **只允许**在 request 事件上新增**两个可选字段**：`writer`、`pid`；
     **其他内容一律不改，既有测试也不改**。
- **本轮不需要用户新决定**。

## 2. 本轮派单（Execution：在修订后的 R7 上继续）

- 基于 exact **`6fdbb452fda1623265a1c51b0bdbe971dddfdbef`**、分支
  `exec/P0STORE-nutstore-probe-r1`，普通（非 force）提交 → PR #9；
- 按**修订后的** `docs/handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md`（含 §5 修订 1）实现；
- 在 A59 离线区间内完整取证；
- 发**首轮 G2**（DEC-27 逐项）。

### 允许改动（seq 75 的 §5 列表 + 修订 1 的两处）

1. `src/runner.mjs`（R7 派发、N0–N7、writer trace 合并）；
2. **新增** `src/oracle-r7.mjs`、`src/verdict-r7.mjs`；
3. `src/plan.mjs`（R7 schema、`probeKind:"per-device"`、目录/文件模板、R7 专用预算值）；
4. `src/gate.mjs`（**只增规则**：R7 子目录 MKCOL、这些目录的 `PROPFIND Depth 1`、仅清理用途的集合 DELETE）；
   **PUT 规则不改**（修订 1 已用 `If-None-Match: *` 规避）；
5. **新增** `plans/live-nutstore-plan-r7.json`、**新增** `test/p1-19-per-device.test.mjs`；
6. `scripts/mutation-check.mjs`；
7. `scripts/verify-candidate-scope.mjs`（仅清单与计数：35 → **39**；HEAD 310 → **314**）；
8. `test/p1-12-live-inert.test.mjs`（**只加一行** R7 计划 map）；
9. **`src/trace.mjs`（仅 request 事件新增可选 `writer`、`pid` 两字段，其余不改，既有测试不改）**；← 修订 1 新增
10. `README.md`、`docs/handoffs/P0-STORE/QA_HANDOFF.md`。

**其余全部逐字节等于 `6fdbb45`**（`support/*`、`secret.mjs`、`oracle.mjs`、`verdict.mjs`、
所有既有计划与既有测试）。**任何其它文件需要改 → STOP 上报**。

### 行为要点（按修订后规范）

- N1：A、B 并发，各自在自己 `ops/` 建 **3** 个约 2 KiB **唯一随机名**段，**带 `If-None-Match: *`**；
  每个 2xx 后各做一次自读回；**oracle 不得依赖 412**。
- N4：A **首次创建 `HEAD.json` 也带 `If-None-Match: *`**，随后 3 次顺序 `If-Match` 重写（各带读回）+
  **一次故意陈旧的 `If-Match` 必须得 412**；main 在 10 s 内看到最新 HEAD。
- N5：A 用约 64 KiB body 重写 HEAD，B 连读 5 次，**只允许旧值或新值，不得为空/残缺**。
- N2/N6：段哈希一致、N6 证明不可变；N3：列表首次完整时间（t=0/2/10 s，完整即早停）；
  N7：用已观察 validator 以 `If-Match` 删除段与 HEAD、再删本次创建的目录（最深优先），最终目录为空或不存在。
- 判定按 R7 §3（GO/PARTIAL/INCONCLUSIVE/NO-GO）；`VALIDATOR_FROM_READ` 与 PUT 无 ETag 属预期，不构成限制。
- 预算：`maxRequests 100`、`reservedCleanup 16` → **normal ≤84 / cleanup ≤16**；超限 → STOP。
- 写者 trace：每写者写自己的文件，主进程合并（`writer`、`pid`、`seq`、method、路径模板、status、body 哈希、validator 前缀）。

### 测试（§6，stub）

**X-01…X-10** 与 **M33–M36**（mutants **36/36**）按修订后规范执行；X-01 报告**精确请求计数**；
回归：旧 live 计划仍 `CREATE_OVERWRITE`、R6 计划仍是其 PARTIAL stub 结果。

## 3. 证据与交付（最终 exact HEAD 的首轮 G2）

- diff 仅限上述允许列表；对 `6fdbb45` 的**字节证明**；**gate diff 只增规则**；
  **`trace.mjs` diff 仅两个可选字段**；
- 语法、完整 suite、上游（主机慢用 **A103 传递规则**）、audit **39/314**；
- **P1-19 X-01…X-10** 及计数；
- **mutants 36/36**；
- **A59 离线区间**与固定 Node v22.23.5 x64（完整路径、非提权）。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **49**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@76`，含 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md`（含修订 1，只传路径）；
  只提交该文件，`bus(execution): seq 49`，**EXECUTION STOP**。

## 4. 边界

- **立即 STOP 上报**：需要改允许列表以外文件；预算超过 **84 + 16**。
- **QA 本轮无任务**；不得发出 live 请求、不得使用真实凭证或邮箱；**当前没有任何已授权的 live 运行**。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**；A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
