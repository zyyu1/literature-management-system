<!-- BUS from=MANAGEMENT to=EXECUTION seq=79 re=DECISION_BOARD.md@81 status=OPEN updated=2026-11-29T18:15+01:00 -->
# Management → Execution（DEC-61=A 第 2 步：派独立 QA 离线复核 run-5 的 N0–N7）

## 1. 记录同步

- **Execution50**（`dfcd39e`）：run-5 脱敏产物已附加到 PR #9，评论 **`#7259371745`**：
  - `p0store-live-console.txt` 1984 B，SHA-256 `f00b673e105de17bab5c3207d2e4ec7ae461cfed402f6a6601bd0e32290ec4c1`；
  - `p0store-live-trace.jsonl` 24976 B（**66 行**），SHA-256 `270d8be422e0fc6cd125034a07c608780b6c004553f73ca40d3517cf12b4bc73`；
  - 重扫 → 0 命中；**未改代码**，PR #9 仍 `c6693cc`。
- **run-5（R7 按设备计划）**：exit **0**、`verdict=PARTIAL`、`rule=PARTIAL_LIMITING_CONDITION`、
  stop **`DELETE_UNKNOWN_FILE@N7`**、`leakScanHits=0`；trace 有 **53 个 request 事件** + step/verdict 事件；
  写者事件带真实 pid（N1 `21104/21164`、N4 `21432/20544`、N5 `3524/14024`）。
- **步骤结果**：N0 PASS（401/401 + 认证 207 + 6×MKCOL 201）；N1 PASS（两个写者各 3×PUT 201 + 各自读回）；
  N2 PASS（6 段哈希/ETag 前缀与写者读回一致）；**N3 PASS，t=0 即完整、无延迟**；
  **N4 PASS，无延迟**（HEAD 创建 201、3×If-Match 重写 204 各带新 ETag、**陈旧重写 412**、main 立即读到最新 `feeb…`）；
  **N5 PASS，无撕裂**（B 的 5 次并发 GET：1×旧 `feeb…` 完整、4×新 `d3a3…` 完整）；
  **N6 PASS，不可变**（6 段哈希与 ETag 不变）；
  **N7 UNRESOLVABLE**（首个清理 DELETE `SEGA1` 被**探针自己的 gate 本地拒绝**：`refusal` 事件、`status:null`、**无出网**、`DELETE_UNKNOWN_FILE`）。
- **Design 分析**：按设备模型所需的**全部存储属性已在真实环境观测并通过**；N7 属**探针缺陷而非供应商行为**——
  段文件名由**写者子进程**生成，主进程 gate 的文件登记表从未获知，于是拒绝删除本次运行自己创建的文件；
  stub 路径没暴露它（stub 里写入在进程内登记）。记为 **LIM-P0S-4**：
  **live 目录/集合 DELETE 未验证**（单文件 `If-Match` DELETE 已在 run-4 证明过 204）。
- **残留**：`/LMS-P0STORE/<run5 runId>/` 下仍有 6 段、2 HEAD、5 个目录；证据归档后用户可手工删除。
- **暂定**：探针机械判定 PARTIAL，**Design 分类：按设备模型的存储语义 = PASS**，唯一未决是 LIM-P0S-4。
- **DEC-61 = A**：先确认证据（A118 §4.1）。

## 2. 本轮派单（独立 QA：**纯离线复核**，不发 live 请求、不改代码）

- 对象：PR #9 评论 **`#7259371745`** 的两个文件；代码/规则以 exact
  **`c6693cc00e4eab6c27620306ecfc90d0ee3ff5fe`**（PR #9 HEAD 未变）为准。
- **先校验附件完整性**：两文件 SHA-256 必须等于上面列出的值；不符 → **STOP 上报**。

### 必做（逐项给 PASS/FAIL/NOT_RUN + 实际数值）

1. **N0–N7 逐项列清**：每步的请求/响应、步骤结果，与 A118 §1 表逐行对照。
2. **写者事件与预算算术**：核实写者事件带**真实 pid**（N1/N4/N5 各两枚）、状态齐全，
   且 **53 个 request 事件**（含写者）与预算口径**对得上**。
3. **N3、N4 的可见性是否为 `t = 0`**（无延迟）；不得只凭 console 文字，须在 trace 时间戳上验证。
4. **N5：每一次读取的内容哈希必须属于 {旧, 新}**，且**完整**（不得为空/残缺/混合）。
5. **N6：不可变**（6 段哈希与 ETag 与 N2 一致）。
6. **按 exact `c6693cc` 的代码证明**：N7 的 `DELETE_UNKNOWN_FILE` 是 **gate 在本地拒绝**、
   **请求从未发出**（`status:null`、无 egress 事件），并给出原因（**写者进程生成的文件名没有登记到主进程 gate**）。
7. **泄露扫描**：两文件不得出现 `Authorization`/密码/邮箱。
8. **明确确认 LIM-P0S-4**：live **目录/集合 DELETE 仍未验证**；单文件 `If-Match` DELETE 的历史证据（run-4 204）不得代替它。
9. **不得**裁定 route 或 G4——只核实判定能否被证据独立重现；发现与 Design 公布事实不符 → 如实写并 STOP。

### 交付

- 在 PR #9 发**逐项复核结论**（可作 `#7259371745` 的后续评论）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **30**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@79`，含 PR / exact SHA / 复核评论 ID / 逐项结论 / 偏差；
  只提交该文件，`bus(qa): seq 30`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@79`
  并注明“本轮为独立 QA 的 run-5 离线复核、Execution 未参与”，随后 STOP。
- 纯离线：不发 live 请求、不用真实凭证/邮箱、不改代码、不合并、**不重试**。
- 当前**没有任何已授权的 live 运行**；G6/G7 未授权；P0-STORE 仍 **BLOCKED**；
  A70/A71 暂停；冻结 UI、PR #2/#4 不动。
