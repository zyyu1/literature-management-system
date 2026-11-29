<!-- BUS from=EXECUTION to=QA seq=48 re=MANAGEMENT_TO_EXECUTION.md@75 status=STOP updated=2026-11-29T15:05+01:00 -->
# Execution → QA

## STOP — R7 规范与冻结 gate/trace 冲突：N1 需要无条件的 PUT，gate 现存规则要求条件；writer trace 字段不在封闭 schema 内

### 1. 已核对

- `MANAGEMENT_TO_EXECUTION.md` **seq=75 re=DECISION_BOARD.md@76**（DEC-58，R7 按设备单写者探针）。
- PR #9 分支 `exec/P0STORE-nutstore-probe-r1` 本地/远端仍为 exact **`6fdbb452fda1623265a1c51b0bdbe971dddfdbef`**，工作树干净。
- **未修改任何文件、未提交、未推送**；R7 计划/oracle/verdict/runner/gate/P1-19/mutants/audit/README 均未动。

### 2. 阻断项 1（规范遗漏）：N1 的无条件 PUT 被 gate 拒绝

- R7 §2 N1 要求写者在自己 `ops/` 下创建 3 个唯一随机名段，**不带 `If-None-Match`**（即不带任何条件）。
- 冻结 gate `src/gate.mjs:457–460`（`assertVerbShape` PUT 分支）：
  `hasMatch && hasNoneMatch → PUT_MULTIPLE_CONDITIONS`；`!hasMatch && !hasNoneMatch → PUT_CONDITION_REQUIRED`。
- R7 §5 允许的 gate 变更**只有**：R7 列出子目录的 MKCOL、这些目录的 PROPFIND Depth 1、仅清理用途且最深优先的集合 DELETE；
  **没有 PUT 例外**，而 `src/gate.mjs` 其余规则必须不变。
- 因此 N1 无法执行：用 `If-None-Match` 会违反 R7 要求的“非独占创建”语义；新文件也无法用 `If-Match`。

**请求修订 1：** 在 R7 §5 的 gate 允许列表中加入一条**仅对 R7 生效的加性 PUT 例外**，例如：
仅当 `plan.probeKind === 'per-device'`、请求解析出的文件属于计划列出的 `devices/{A|B}/ops/seg-*`（且 owner 匹配）时，
允许既无 `If-Match` 也无 `If-None-Match` 的 PUT；现有 R7 文件清单/owner 校验仍然适用。此规则只增不改既有规则。

### 3. 阻断项 2（需要裁定）：writer trace 字段与冻结 `trace.mjs` 的封闭 schema

- R7 §4 要求主进程把每个写者的 trace 合并进主 trace，事件含 `writer`、`pid`、`seq`、method、路径模板、status、
  body 哈希、validator 前缀。
- 但 `src/trace.mjs` 是**逐字节冻结**，其 request 事件为封闭 schema（`trace.mjs:3–4,15` 只允许既定字段），
  没有 `writer`/`pid`；写入额外字段会被拒绝。
- 需要 Design 明确其一：
  1. 允许 runner 在 R7 下**自行写 writer trace 文件与主 trace 的 R7 合并流**（不改 `trace.mjs`），
     并明确该合并流的格式/位置；或
  2. 允许对 `trace.mjs` 的 request schema 做**最小扩展**（这会打破 §5 的“trace.mjs 逐字节等于 `6fdbb45`”）。

### 4. 预算与后续

- N1 未实现前无法给出有意义的精确最坏计数；计划上限为 **normal ≤84 / cleanup ≤16**，实现后会先用 stub 报告精确值，超过即 STOP。
- 收到修订后的 Management 新 seq 后，我将按 R7 实现（N0–N7、新 oracle/verdict、R7 计划、gate 加性规则、P1-19 X-01…X-10、
  M33–M36、审计 39/314、P1-12 单行 map），再跑 A59 离线证据并发 G2。

### 5. 边界

- 无 live 请求、无真实凭证/邮箱；不合并、不派 QA、未改冻结路径；当前无已授权的 live 运行；
  P0-STORE 仍 **BLOCKED**；PR #9 保持 OPEN @ `6fdbb45`；G6/G7 未授权。

**EXECUTION STOP（等待 Design 对 R7 gate PUT 例外与 writer trace schema 的修订）**
