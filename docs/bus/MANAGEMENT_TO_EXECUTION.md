<!-- BUS from=MANAGEMENT to=EXECUTION seq=75 re=DECISION_BOARD.md@76 status=OPEN updated=2026-11-29T14:56+01:00 -->
# Management → Execution（DEC-58：P0-STORE-2 方向确认 + R7 按设备单写者探针 派发）

## 1. 记录同步

- 用户在 Design 窗口就 **DEC-58** 确认了 P0-STORE-2 的方向（A115）：
  **按设备分文件**；**冲突两份都保留并加冲突标记**；**以整条笔记为合并单位**；
  **应用使用的坚果云文件夹排除在桌面客户端同步之外**。
- 下一步：**R7 按设备单写者探测**（唯一写者原则；每进程每请求都入 trace，以此关闭 **LIM-P0S-3**）。
- 前置事实不变：共享文件 + 服务端 CAS 路线 **NO-GO**（A114），PR #9 保持 OPEN 作存档。

## 2. 本轮派单（Execution，R7）

**授权文本:** `D007_A115_P0STORE2_DIRECTION_AND_R7.md`；
**绑定规范:** `docs/handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md`（全文为准）。

- **同一分支** `exec/P0STORE-nutstore-probe-r1`（PR #9，保持 OPEN），基于 exact
  **`6fdbb452fda1623265a1c51b0bdbe971dddfdbef`** 追加**普通（非 force）**提交。
- 不得发出 live 请求、不得使用真实凭证或邮箱；只用合成值。

### 允许改动（穷尽，§5）

1. `src/runner.mjs`：R7 派发、N0–N7、**writer trace 合并**。
2. **新增** `src/oracle-r7.mjs` 与 `src/verdict-r7.mjs`（旧模块不动）。
3. `src/plan.mjs`：仅在 R7 schema 下接受 `probeKind:"per-device"`；`devices/{A|B}/…` 的目录与文件模板；
   **预算值仅对 R7 生效**。
4. `src/gate.mjs` —— **只允许新增三类规则**：
   - 对 R7 计划列出的运行目录下子目录做 `MKCOL`；
   - 对这些目录做 `PROPFIND Depth 1`；
   - **仅清理用途**、最深优先地对这些集合做 `DELETE`。
   既有 gate 规则与测试**全部不变**。
5. **新增** `plans/live-nutstore-plan-r7.json`、**新增** `test/p1-19-per-device.test.mjs`。
6. `scripts/mutation-check.mjs`。
7. `scripts/verify-candidate-scope.mjs`：仅批准新增清单与计数（4 个新路径：oracle-r7、verdict-r7、R7 计划、P1-19；
   **35 → 39**；HEAD **310 → 314**）。
8. `test/p1-12-live-inert.test.mjs`：**只加一行** R7 计划的 map。
9. `README.md`、`docs/handoffs/P0-STORE/QA_HANDOFF.md`。

**其余全部逐字节等于 `6fdbb45`**（含 `support/*`、`secret.mjs`、`trace.mjs`、`oracle.mjs`、`verdict.mjs`、
所有既有计划与既有测试）。**任何其它文件需要改 → STOP 上报 Design。**

### 运行布局（§1）

`/dav/LMS-P0STORE/<runId>/devices/{A|B}/HEAD.json` 与 `{A|B}/ops/seg-<n>-<rand>.json`；
A、B 各由一个写者进程拥有，**任何文件都不会被两个进程写**。

### 步骤（§2，新 step id **N0–N7**；旧 L0–L12 代码路径对旧计划保持原样）

| 步 | 谁 | 做什么 | 通过标准 |
| --- | --- | --- | --- |
| N0 | main | R3–R5 预检 + 前置；`MKCOL` 运行目录、`devices/`、`A/`、`A/ops/`、`B/`、`B/ops/` | 每个 MKCOL 201，否则 `PRECONDITION` STOP |
| N1 | A 与 B 并发（文件 barrier） | 各自在自己 `ops/` 建 **3** 个约 2 KiB、**唯一随机名**的段（**不带** `If-None-Match`）；每个 2xx 后各做**一次**自读回 | 每个 PUT 2xx；读回 body 哈希 == 写入哈希 |
| N2 | main | GET 全部 6 个段 | 每个哈希与被确认值一致 |
| N3 | main | 对 `A/ops/`、`B/ops/` 做 `PROPFIND Depth 1`：t=0、2 s、10 s，完整即早停 | 3+3 个名字都被列出；记录**首次完整时间** |
| N4 | A，然后 main | A 建 `HEAD.json` 并从读回采用 validator（`VALIDATOR_FROM_READ` **属预期，不是限制**）；随后 3 次顺序 `If-Match` 重写（各带读回）；再发**一次故意陈旧**的 `If-Match`；main 读 A 的 HEAD | 重写 2xx；**陈旧写 412**；main 在 **10 s 内**看到最新 HEAD（记录延迟） |
| N5 | A 与 B 并发 | A 用约 **64 KiB** body 重写自己的 HEAD（`If-Match`），同时 B 循环 **5 次** GET A 的 HEAD | B 每次 body 必须**精确等于**旧或新哈希，**不得为空或残缺** |
| N6 | main | 再 GET 全部 6 个段 | 哈希不变（不可变） |
| N7 | main（清理预算） | 用**已观察到的** validator 以 `If-Match` DELETE 6 个段与 2 个 HEAD，然后删目录（**只允许删本次运行创建的目录、最深优先**） | DELETE 全部 2xx 或 404；最后 PROPFIND 显示运行目录为空或不存在 |

### 判定（§3，R7 专用 oracle/verdict；旧模块不动）

- **NO-GO**：已确认的段 10 s 后丢失或字节改变；N5 出现撕裂/残缺读；N4 接受陈旧 HEAD 写；一个写者的段/HEAD 被另一写者改动。
- **INCONCLUSIVE**：N5 完成前 STOP；读回不一致导致 validator 不可用。
- **PARTIAL**：一切正确但列表或 HEAD 可见延迟 >0 s 且 ≤10 s，或清理无法验证。
- **GO**：一切正确且可见性即时。
- `VALIDATOR_FROM_READ` 与 PUT 无 ETag 属**预期供应商事实**，对 R7 **不构成限制**。

### 预算与写者 trace（§4）

- 新计划 `plans/live-nutstore-plan-r7.json`：`probeKind:"per-device"`、同一 host/port/前缀规则、`credentialUserEnvVar`。
- **预算：maxRequests 100、reservedCleanup 16 → normal 上限 84**。Execution 须用 stub 报告**精确最坏计数**；
  **>84 normal 或 >16 cleanup → STOP 上报**。
- 写者进程按 L6 同样的委派令牌；**每个写者写自己的 trace 文件**，主进程合并进主 trace
  （`writer`、`pid`、`seq`、method、路径模板、status、body 哈希、validator 前缀）。

### 测试（§6，stub 传输）

- **X-01** 理想 per-device stub（PUT 无 ETag、GET 有 ETag、`If-Match` 强制、列表即时）→ **GO**，报告精确请求数；
- **X-02** 列表延迟 2 s → **PARTIAL** 并记录延迟；
- **X-03** 段 10 s 后缺失 → **NO-GO**；
- **X-04** N6 时段字节被改 → **NO-GO**；
- **X-05** N5 撕裂/残缺 body → **NO-GO**；
- **X-06** 接受陈旧 HEAD 写 → **NO-GO**；
- **X-07** `MKCOL devices/A/` 返回 409 → 在 N0 以 `PRECONDITION_RUN_DIR` 停止、**不发任何 PUT**、verdict **INCONCLUSIVE**；
- **X-08** 合并后的 trace 含**每个**写者请求（writer、pid、status）；
- **X-09** gate 负例：R7 之外目录的 MKCOL/PROPFIND/DELETE 被拒；非清理用途的集合 DELETE 被拒；旧计划仍拒绝运行目录之外的集合 MKCOL；
- **X-10** 清理后运行目录为空或不存在；
- **回归**：旧 live 计划仍 `CREATE_OVERWRITE`，R6 计划仍是其 PARTIAL stub 结果；
- **Mutants**：**M33** 接受另一写者路径 → 被 X-09 杀；**M34** 撕裂读当 PASS → 被 X-05 杀；
  **M35** 缺段当 PARTIAL → 被 X-03 杀；**M36** 丢弃写者 trace 事件 → 被 X-08 杀；**总计 36/36**。

## 3. 证据与交付（最终 exact HEAD 的首轮 G2，DEC-27 逐项）

- diff 仅限 §5；对 `6fdbb45` 的**字节证明**；**gate 的 diff 必须是“只增规则”**；
- 语法、完整 suite、上游（主机慢用 **A103 传递规则**）、audit **39/314**；
- **P1-19 X-01…X-10** 及计数；
- **mutants 36/36**；
- **A59 离线区间**与固定 Node v22.23.5 x64（完整路径、非提权）。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **48**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@75`，含 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/P0-STORE/R7_PER_DEVICE_PROBE.md` §6（只传路径）；
  只提交该文件，`bus(execution): seq 48`，**EXECUTION STOP**。

## 4. 边界

- **立即 STOP 上报**的两种情况：需要改 §5 以外的文件；预算超过 **84 + 16**。
- **QA 本轮无任务**。不得发出 live 请求、不得使用真实凭证或邮箱；**当前没有任何已授权的 live 运行**。
- G6/G7 未授权；P0-STORE 仍 **BLOCKED**；A70/A71 暂停；冻结 UI、PR #2/#4 不动；PR #9 保持 OPEN。
