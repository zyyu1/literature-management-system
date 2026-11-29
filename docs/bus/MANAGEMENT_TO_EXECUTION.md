<!-- BUS from=MANAGEMENT to=EXECUTION seq=80 re=DECISION_BOARD.md@83 status=OPEN updated=2026-11-29T18:18+01:00 -->
# Management → Execution（DEC-63=A：WP-SYNC-1 每设备 op-log 核心 G1 派发；新分支、新 PR）

## 1. 记录同步

- **QA30** 通过 → **A119：坚果云按设备路线 GO**（**DEC-62 = A**：同步层设计草案）；
  设计文档见 `D007_A119`、`P0STORE2_SYNC_LAYER_DESIGN.md`（含 §11 用户对 Q5–Q8 的回答）。
- **DEC-63 = A**（用户在 Design 窗口选定）：**写 WP-SYNC-1 规格 / 实现 op-log 核心**。

## 2. 本轮派单（Execution，WP-SYNC-1）

**授权文本:** `D007_A120_WP_SYNC_1_DISPATCH.md`；
**绑定规范:** `docs/handoffs/WP-SYNC-1/DESIGN.md`（全文为准）；
设计来源：`P0STORE2_PER_DEVICE_MODEL.md` §1–§8、`P0STORE2_SYNC_LAYER_DESIGN.md` §2–§6 与 §11。

- **Base：`main@142412f51c26dc6f62d837cca31291310c80737f`**；
  **新分支 `exec/WP-SYNC-1-oplog-core`**；**新 PR 到 `main`**（PR #9 只作记录保留，**不要动它**）。
- **约束**：无网络、无传输、无真实数据、除内存外无持久化、无 UI；
  **Node v22.23.5、仅内置模块**。

### 允许新增（穷尽，§1）

**只新增** `packages/wp-sync-1-oplog-core/` 与 `docs/handoffs/WP-SYNC-1/QA_HANDOFF.md`；
其余所有文件（WP-01..04、探针包、`support/`、冻结 UI、docs）**逐字节不变**。
**需要改范围之外任何文件 → STOP 上报 Design。**

包内模块与职责：

| 模块 | 职责 |
| --- | --- |
| `src/canonical.mjs` | 规范 JSON（键排序、无空白、UTF-8）及其 SHA-256 |
| `src/hlc.mjs` | 混合逻辑时钟（可注入墙钟）：`tick()`、`receive(remote)`；全序 (hlc, deviceId, seq)；含时钟偏移测试 |
| `src/ids.mjs` | 128-bit 随机 id（opId、deviceId、段后缀）；可注入 RNG 使测试确定 |
| `src/op.mjs` | op schema：`kind` ∈ create/edit/delete/resolve；`parents` 规则；`body` 为整篇笔记 JSON 或 null（删除）；`bodyHash`；**`enc` 保留，v1 携带即拒绝（Q8）**；封闭 schema + 专用原因码 |
| `src/segment.mjs` | 段 = **单设备**、seq 连续的有序 op 数组，≤1 MiB，名 `seg-<firstSeq>-<rand>.json`；encode/decode、sha256、校验（单设备/连续/无重复 opId） |
| `src/head.mjs` | HEAD schema（含 `seen` 向量）；`appendSegment()` 保持 lastSeq 与段列表一致；`verifySegment(head, name, bytes)` 校验哈希与 seq 范围 |
| `src/graph.mjs` | 每笔记版本图（见下） |
| `src/replica.mjs` | 内存设备副本：本地编辑 API（create/edit/delete/resolve）、`pendingOps()`、`ingestSegment(deviceId, bytes, headEntry)`（全有或全无的哈希校验）、`state()` |
| `scripts/verify-candidate-scope.mjs` | 与既有包同型的审计脚本 |
| `scripts/mutation-check.mjs` | 变异测试（见 §3） |
| `test/*.test.mjs`、`README.md` | 测试与文档 |

### 图语义（规范，§2）

- **版本**：每个产出内容的 op 是一个版本，`versionId = opId`。
- **heads**：该笔记中**没有被任何其它 op 作为 parent 命名**的版本。
- **快进**：某编辑的 parents 等于当前唯一 head → 成为新的唯一 head。
- **冲突**：head 多于一个即为冲突；**所有 head body 都保留并暴露，绝不丢弃任何一个**。
- **解决（resolve）**：parents ⊇ 全部当前 heads 的 `resolve` op 成为唯一新 head；其 body 为
  `keep:X`（**与 head X 的 body 逐字节相同**，`choice:"keep:<versionId>"`）或 `merge`（用户提供的 body，`choice:"merge"`）；
  **任何设备都可写**。
- **并发解决**：同一冲突的两个解决形成**新的冲突**，两者都保留。
- **删除 vs 编辑**：构成冲突；**默认展示 head 是编辑**，删除仍保留。
- **定序**：按 (hlc, deviceId, seq) 应用；结果**不得依赖段到达顺序（收敛性）**，**重复投递幂等**。
- **非法输入**（专用原因码、不改状态）：parent 未知的 op 挂起为 **pending** 直到 parent 到达；
  **环被拒绝**；**冒用其它设备 seq 范围被拒绝**。

### 测试（§3，至少）

**S1-01 编解码**（往返、规范稳定性、哈希不符拒绝、大小上限、`enc` 拒绝）；
**S1-02 HLC**（单调、receive 领先/落后、偏移、并列打破）；
**S1-03 段/HEAD**（连续性、单设备、重复 opId、`verifySegment` 哈希与范围、孤立段在 HEAD 列出前被忽略）；
**S1-04 图**（快进、双设备冲突保留两份 body、删除 vs 编辑、pending parent、环拒绝）；
**S1-05 resolve**（keep:A / keep:B / merge 在**每个**副本上都闭合冲突；keep:X 与 X 逐字节相同；并发 resolve 形成新冲突）；
**S1-06 收敛**（3 个副本、**≥200 个种子化的随机投递序列**，含重复与延迟段；所有副本 `state()` 完全一致、
每笔记 heads 与 body 相同、**任何 op 都不丢失**）；
**S1-07 隔离**（副本绝不为其它 deviceId 生成段；篡改字节的 ingest 不改变任何状态）。

**Mutants ≥10**（示例）：丢弃落败 head；静默选最新 head；resolve 未覆盖全部 heads；keep:X 改 body；忽略哈希校验；
接受 `enc`；删除压过编辑；依赖顺序的合并；pending op 被丢弃；在错误层级丢弃重复 opId。

## 3. 证据与交付（新 PR 最终 exact HEAD 的首轮 G2，DEC-27 逐项）

- diff 仅限 §1；**其余全部文件的字节证明**；
- 语法检查、本包 suite、上游 WP-01..04（不变；主机慢用 **A103 传递规则**）、audit、mutants；
- **S1-06 的种子列表与收敛摘要**；
- **A59 离线区间**（代码从不打开 socket；**有一个测试断言 `net`/`http`/`https`/`dns` 从未被 import**）。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **51**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@80`，含**新 PR 号**、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/WP-SYNC-1/QA_HANDOFF.md` 与 `docs/handoffs/WP-SYNC-1/DESIGN.md`（只传路径）；
  只提交该文件，`bus(execution): seq 51`，**EXECUTION STOP**。

## 4. 边界

- **QA 本轮无任务**。不得发出任何 live 请求、不得使用真实数据或真实凭证；
  G6/G7 未授权；**PR #9 只作记录保留，不得改动**；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
- 需要改范围之外任何文件 → **STOP 上报**。
- 之后流程：独立定向 G3 → Design G4 → **G5 合并到 main 需用户批准**（这将是 main 上的第一批同步代码）。
