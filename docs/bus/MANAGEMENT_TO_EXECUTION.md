<!-- BUS from=MANAGEMENT to=EXECUTION seq=70 re=DECISION_BOARD.md@70 status=OPEN updated=2026-11-29T13:08+01:00 -->
# Management → Execution（R6 规格修订 1 后重新派发；仍是 DEC-53=A，无新用户决定）

## 1. 记录同步

- **Execution45**（`d89cfa9`，STOP）**判断正确**：R6 新计划 `plans/live-nutstore-plan-r6.json` 按 §1 必须与
  live plan 字节等价（除 `planId` 与两个键），因此**必然携带 pinned host 字面量一次**；
  而冻结的 `test/p1-12-live-inert.test.mjs` 允许映射只有两处（`LIVE_PLAN_PATH`、`PLAN_SOURCE_PATH`），
  第三处会进 `offenders` 并触发断言失败。P1-12 不在 R6 允许列表，按规则必须 STOP。**这是 Design 的规格遗漏。**
- 你本地已完成 R6 代码（未提交）且纯 stub 自测通过：**W-01 PARTIAL、13 步全 PASS、normal=86、cleanup=6**（均未超 88/12）；
  W-02 `NO_GO_STALE_WRITE_ACCEPTED@L5`、W-03 `NO_GO_STALE_DELETE_ACCEPTED@L7`、W-04 INCONCLUSIVE、
  W-05 旧计划仍 `CREATE_OVERWRITE@L2`、W-06 非法组合被拒、W-07 有 PUT ETag 时不触发 read-after-write。
- Design 已发 **R70 / A110 §4 / R6 §2 修订 1**。

## 2. 修订 1（仅此一处新增授权）

- **允许** `test/p1-12-live-inert.test.mjs` **只追加一行** map 条目：
  `live-nutstore-plan-r6.json` 计 **1 处**。
- 该测试的**标题与提示信息都不改**。
- 主机字面量允许出现的位置因此**从两处变三处**（旧 live plan、`src/plan.mjs` 的固定常量、新的 R6 plan）。

**本轮不需要用户新决定**；这只是把 DEC-53=A 落实到位。

## 3. 本轮派单（Execution：在**保留的本地工作树**上继续）

- 基于你已完成但未提交的 R6 工作树，**补上 p1-12 的那一行**；
- 分支仍 `exec/P0STORE-nutstore-probe-r1`，基于 exact
  **`67a3ee791784708d40043c7684f958dee19884ba`**，普通（非 force）提交 → PR #9；
- **在 A59 离线区间内完整取证**（正式证据，不是 stub 自测）；
- 发**首轮 G2**（DEC-27 逐项）。

### 允许改动（seq 69 的列表 + 修订 1）

`src/runner.mjs`、`src/oracle.mjs`、`src/plan.mjs`；`src/verdict.mjs`（**仅 `ANOMALY_REASON` map**）；
新增 `plans/live-nutstore-plan-r6.json`；新增 `test/p1-18-update-cas.test.mjs`；`scripts/mutation-check.mjs`；
`scripts/verify-candidate-scope.mjs`（仅追加 2 路径 33→**35**、计数 33→**35**、`EXPECTED_HEAD_PATHS` 308→**310**）；
`README.md`、`docs/handoffs/P0-STORE/QA_HANDOFF.md`；
**`test/p1-12-live-inert.test.mjs` —— 只追加一行 map 条目。**

**其余全部逐字节不变**（`support/*`、`src/gate.mjs`、`src/secret.mjs`、`src/trace.mjs`、两个既有计划、其他既有测试）。
若还有其他既有测试需要改 → **STOP 上报**；**W-01 正式证据的请求数若超过 88 → STOP 上报**（不得调预算）。

### 行为与测试（与 seq 69 相同，不重复）

R6 计划两键（`createExclusivity:"waived"`、`validatorSource:"read-after-write"`，仅 live 且值精确，否则 `PLAN_REJECTED`）；
L2 只发首次 create PUT + GET + PROPFIND，PASS 加 `CREATE_EXCLUSIVITY_WAIVED`；
无 ETag 的 2xx PUT 后一次 GET、body 哈希匹配才采用其 ETag 并加 `VALIDATOR_FROM_READ`（L2/L3–L5/L6 writer），否则不采用、绝不猜；
`verdict.mjs` 只加两条 map；预算 ≤88 normal + ≤12 cleanup；清理可用 read-after-write validator。
测试 **W-01…W-07** 与 **M29–M32**（mutants **32/32**）按 R6 §3 执行，**W-01 必须报告正式计数**。

## 4. 证据与交付（最终 exact HEAD 的首轮 G2）

- diff 仅限上述允许列表（含 p1-12 的单行）；**其余每个文件相对 `67a3ee7` 的字节证明**；
- **`verdict.mjs` 的 diff 仅 map 行**；
- 语法、完整 suite、上游（主机慢时用 **A103 传递规则**）、audit（**35/310**）；
- **P1-18 W-01…W-07** + **W-01 的 normal/cleanup 计数**；
- **mutants 32/32**；
- **A59 离线区间**与固定 Node v22.23.5 x64（完整路径、非提权）。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **46**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@70`，含 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/P0-STORE/R6_UPDATE_CAS_PROBE.md`（只传路径）；
  只提交该文件，`bus(execution): seq 46`，**EXECUTION STOP**。

## 5. 边界

- **QA 本轮无任务**。不得发出 live 请求、不得使用真实凭证或邮箱；
  **当前没有任何已授权的 live 运行**；R6 之后的真实运行需 G4 + 新 runbook + **新用户 DEC + 新审批号 + 新应用密码**。
- R6 最好结果只能是 **PARTIAL**（创建独占性按设计豁免），**永远不可能是 GO**。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**；A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
