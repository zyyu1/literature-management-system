<!-- BUS from=MANAGEMENT to=EXECUTION seq=69 re=DECISION_BOARD.md@69 status=OPEN updated=2026-11-29T12:48+01:00 -->
# Management → Execution（DEC-53=A：P0-STORE R6 更新 CAS 补测 派发）

## 1. 记录同步

- **QA26**（`8ac2bf2`，评论 `#7255203939`）**离线独立重现**了 run-3 的 **NO-GO**：
  L0 `L0_DAV_HEADER_MISSING`（轻微）、L1 PASS、L2 第二次 `If-None-Match:*` PUT → **204**、
  GET body（`16452b47…`）= 第二份合成体、quarantine/budget 与 console 一致、泄露扫描 0 命中；
  **L3–L6 为 NOT_RUN**。
- **A110 正式裁定**：坚果云**不执行 `If-None-Match: *`** → **A90 原设计路线 NO-GO**（已确认，非暂定）。
  R6 的最佳结果只能是 **PARTIAL**（创建独占性按设计豁免），永远不可能是 GO。
- **DEC-53 = A**（用户在 Design 窗口选定）：**R6 补测更新 CAS**。

## 2. 本轮派单（Execution，R6）

**授权文本:** `D007_A110_P0STORE_RUN3_NO_GO_CONFIRMED_R6.md`；
**绑定规范:** `docs/handoffs/P0-STORE/R6_UPDATE_CAS_PROBE.md`（全文为准）。

- **同一分支** `exec/P0STORE-nutstore-probe-r1`（PR #9，保持 OPEN），基于 exact
  **`67a3ee791784708d40043c7684f958dee19884ba`** 追加**普通（非 force）**提交。
- 不得发出 live 请求、不得使用真实凭证或邮箱；测试只用合成值。

### 允许改动（穷尽，§2）

`src/runner.mjs`、`src/oracle.mjs`、`src/plan.mjs`、**`src/verdict.mjs`（仅 `ANOMALY_REASON` map）**、
**新增** `plans/live-nutstore-plan-r6.json`、**新增** `test/p1-18-update-cas.test.mjs`、
`scripts/mutation-check.mjs`、`scripts/verify-candidate-scope.mjs`（**仅**：追加 2 条新路径 33 → **35**、
计数检查 33 → **35**、`EXPECTED_HEAD_PATHS` 308 → **310**）、`README.md`、
`docs/handoffs/P0-STORE/QA_HANDOFF.md`。

**其余全部逐字节不变**（`support/*`、`src/gate.mjs`、`src/secret.mjs`、`src/trace.mjs`、两个既有计划、全部既有测试）。
**任何既有测试需要改动 → STOP 上报**；**W-01 的请求数若超过 88 → STOP 上报**（不得调高预算）。

### 必须实现的行为（§1）

1. **新计划** `plans/live-nutstore-plan-r6.json`：与 `live-nutstore-plan.json` 逐字节相同，**仅**改
   `planId` → `"p0store-phase3-live-nutstore-r6"`，并加两个新键
   `"createExclusivity": "waived"`、`"validatorSource": "read-after-write"`。
   schema 规则：这两个键**只在** `mode:"live"` 且值**恰好**如上时接受，其他任何值/组合 → `PLAN_REJECTED`；
   既有 live 与 example 计划保持有效且不变。R3/R4/R4.1/R5 的门、身份、前置规则**原样适用**。
2. **L2 在 `createExclusivity:"waived"` 下**：只发**第一次** create-only PUT（`If-None-Match:*`，期望 201/200），
   随后 GET 与 PROPFIND，**不再发第二次 create**；oracle：create 201/200 且
   （GET body == 第一份 body → PASS）或（读落后 → PASS 带 `STALE_READ_VISIBILITY`），
   两种 PASS 都追加新异常 **`CREATE_EXCLUSIVITY_WAIVED`**；其他结果沿用今天的 FAIL/UNRESOLVABLE 原因。
3. **Validator 来自 read-after-write**（`validatorSource:"read-after-write"`，仅 live）：
   任何 **2xx PUT 且响应无 ETag** 后，对该文件做**一次 GET**；若 GET 200 且 body SHA-256 等于刚写入的 body，
   则采用该 GET 的 ETag 作为 validator，并在该步追加异常 **`VALIDATOR_FROM_READ`**；若 GET 失败或 body 不同，
   **不采用** validator（后续依赖步骤报既有的“缺前置/不可判定”结果）。
   **绝不得**只凭 HEAD 或 PROPFIND 采用 validator。适用于 L2 create、L3–L5 update、L6 race writer
   （每个 writer 在**自己进程内**对自己的 2xx 做一次 GET），且必须在**每轮预算内**。
4. **判定**：`src/verdict.mjs` **只允许**在 `ANOMALY_REASON` map 里加
   `CREATE_EXCLUSIVITY_WAIVED → 'CREATE_EXCLUSIVITY_WAIVED'` 与 `VALIDATOR_FROM_READ → 'VALIDATOR_FROM_READ'`；
   判定优先级**一律不变**。因这两个异常存在，**GO 不可能**，最佳为 PARTIAL。
5. **预算**：整轮 R6 必须落在 **≤88 normal + ≤12 cleanup**；在 Nutstore-like stub 上报告 **W-01 的最坏情况计数**；
   超过 88 → STOP，不得加预算。
6. **清理**：PUT 无 ETag 时，清理可用 read-after-write 得到的 validator（`If-Match` DELETE）；
   若未采用 validator，保持既有隔离（`NO_AUTHORITATIVE_VALIDATOR`）。

### 测试（§3，Nutstore-like stub：忽略 `If-None-Match`、PUT 201/204 无 ETag、GET/HEAD/PROPFIND 返回随内容变化的强 ETag、`If-Match` 在 PUT/DELETE 上被强制执行）

- **W-01** 达 L12、verdict **PARTIAL**、reasons 含 `CREATE_EXCLUSIVITY_WAIVED@L2` 与 `VALIDATOR_FROM_READ`、**无 NO-GO**；
  报告精确 normal/cleanup 计数（必须 ≤88 / ≤12）；
- **W-02** 忽略 `If-Match`（PUT）→ **NO-GO `NO_GO_STALE_WRITE_ACCEPTED`**（L5 或最早检出步骤）；
- **W-03** 忽略 `If-Match`（DELETE）→ **NO-GO `NO_GO_STALE_DELETE_ACCEPTED`**；
- **W-04** read-after-write 的 GET 返回不同 body → 不采用 validator、依赖步骤不可判定、verdict **INCONCLUSIVE**，
  **不得**用猜的 ETag 发 `If-Match`；
- **W-05** **旧** live 计划 + 同一 stub 仍为 **NO-GO `CREATE_OVERWRITE@L2`**（回归）；
- **W-06** 计划 schema：豁免键在 local/mock、其他值、只出现一个键时都被拒；
- **W-07** PUT 返回 ETag 的 stub **不触发** read-after-write（无额外 GET、无 `VALIDATOR_FROM_READ`）；
- **Mutants**：**M29** 豁免作用于旧计划 → 被 W-05 杀；**M30** 从不匹配的读采用 validator → 被 W-04 杀；
  **M31** 豁免导致 GO → 被 W-01 杀；**M32** 跳过 read-after-write → 被 W-01 杀；**总计 32/32**。

## 3. 证据与交付（最终 exact HEAD 的首轮 G2，DEC-27 逐项）

- diff 仅限 §2；**其余每个文件相对 `67a3ee7` 的字节证明**；
- **`verdict.mjs` 的 diff 仅 map 行**；
- 语法、完整 suite、上游（主机慢时用 **A103 传递规则**）、audit（**35/310**）；
- **P1-18 的 W-01…W-07**，含 **W-01 的请求计数**；
- **mutants 32/32**；
- **A59 离线区间**与固定 Node v22.23.5 x64（完整路径、非提权）。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **45**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@69`，含 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/P0-STORE/R6_UPDATE_CAS_PROBE.md`（只传路径）；
  只提交该文件，`bus(execution): seq 45`，**EXECUTION STOP**。

## 4. 边界

- **QA 本轮无任务**（定向 G3 等 Design 的 G2 裁定）。
- 不得发出 live 请求、不得使用真实凭证或邮箱；**当前没有任何已授权的 live 运行**；
  R6 之后的真实运行需要 G4 + 新 runbook + **新用户 DEC + 新审批号 + 新应用密码**。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**（A90 路线已判 NO-GO；R6 最多 PARTIAL）；
  A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
