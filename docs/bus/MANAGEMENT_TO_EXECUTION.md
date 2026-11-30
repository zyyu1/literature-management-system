<!-- BUS from=MANAGEMENT to=EXECUTION seq=109 re=DECISION_BOARD.md@113 status=OPEN updated=2026-11-30T21:20+01:00 -->
# Management → Execution（DEC-90=A：WP-SYNC-7 笔记 HTTP 路由架在同步层上 G1 派发；新分支、新 PR）

## 1. 记录同步

- **UI-AMEND-01 已获批**（A151 / DEC-89）：冲突 UI 的状态词表、冲突行为与 **N 版本 resolve** 就是本包要供的 API 契约。
- **DEC-90 = A**（用户在 Design 窗口选定）：**把同步接到笔记的 HTTP 接口上（仍然离线）**。

## 2. 本轮派单（Execution，WP-SYNC-7）

**授权文本:** `D007_A152_WP_SYNC_7_DISPATCH.md`；
**绑定规范:** `docs/handoffs/WP-SYNC-7/DESIGN.md`（全文为准）；
输入：WP-04 路由契约（`packages/wp-04-research-notes-r1/README.md`、`src/server.mjs`）、
WP-SYNC-3 `NoteService` 与其四条契约补充（A131 §3）、WP-SYNC-2 `SyncEngine`、WP-SYNC-4 传输 + loopback fake、
WP-SYNC-6 每设备凭证、**UI-AMEND-01**（A151）。

- **Base：当前 main（Board113 提交）**；**新分支 `exec/WP-SYNC-7-notes-http`**；**新 PR 到 `main`**。
- **只新增** `packages/wp-sync-7-notes-http/` 与 `docs/handoffs/WP-SYNC-7/QA_HANDOFF.md`；
  **现有包零改动（含 WP-04）**；**不往 `tools/offline/` 加文件**；需要改别处 → **STOP**。
- **约束**：只允许 127.0.0.1；无真实坚果云/数据/凭证；**不写 UI 代码**；Node v22.23.5 仅内置模块；
  **所有测试在 WSL 的 `run-offline.sh` 内**（A135）。
- **一台服务器实例 = 一台设备。**

### 必须实现（§2）

| 模块 | 职责 |
| --- | --- |
| `src/server.mjs` | `createSyncedNoteServer({wp01Raw, wp02Raw, noteService, engine, …})`，**沿用 WP-04 的安全外壳**（只读 import 或忠实重实现）：127.0.0.1、仅 port 0；WP-01 会话/CSRF/**精确 origin**/Fetch Metadata；**严格 UTF-8 JSON 且检测重复键**；封闭 schema；请求/响应/header 上限；对外来或不存在 tuple 一律**中性 `403 NOT_AVAILABLE`**；Workspace 只读；**日志脱敏**（仅时间/方法/路由模板/状态/码） |
| `src/routes.mjs` | §3 的路由 |
| `src/ledger.mjs` | 按 **principal + `operationId`** 的幂等账本：**完全重放 → 返回原结果并带 `replayed:true`**；**同一 id 不同指纹 → `409 OPERATION_ID_REUSE`**。**不**继承 WP-04 的 UNKNOWN/隔离机制（写是本地同步的，结果总是确定的），README 里说明 |
| `scripts/verify-candidate-scope.mjs`、`mutation-check.mjs` | 审计（具名分支、**计数中性负例**；import 规则：`node:http` 只在 `src/server.mjs` 与 `support/`；`src/` 内不得有 `net`/`dns`/`tls`/`https`/`child_process`）与 mutants |
| `support/`、`test/*.test.mjs`、`README.md` | Harness、测试、文档；README 必须含与 WP-04 的**对照表**（每个路由行为标 *kept* / *changed（为什么）* / *dropped（为什么）*） |

### 路由（`/api/v1`，规范，§3）

| 路由 | 行为 |
| --- | --- |
| `GET /health` | 同 WP-04：`LOCAL_SYNTHETIC_ONLY`、`runId`，另加 **`syncBacked:true`** |
| `GET /papers/{t}/{l}/{k}/research-note` | Owner 与 Workspace 可读。<br>• **不存在** → `{exists:false, runId}`，**无 ETag**；<br>• **单版本** → `{exists:true, fields, revision, syncState, runId}` + **强 `ETag: "rev_<versionId>"`**；`syncState` 在该笔记还有未推送 op 时为 `saved-local`，否则 `synced`；<br>• **冲突** → `200 {exists:true, conflict:true, fields(默认), revision:null, versions:[{revision, kind, deviceLabel, thisDevice, hlc, fields\|null, readable}], runId}`，**无 ETag**，版本顺序确定；<br>• **单一不可读 head** → `{exists:true, fields:null, revision, readable:false}` |
| `PUT …/research-note` | 仅 Owner。body 为 WP-04 封闭 schema `{operationId, modelRunId, scope:"GLOBAL_PAPER", fields}`。<br>• create 需 `If-None-Match: *`；update 需**恰好一个**强 `If-Match` 等于当前 revision；缺失 → **428**；畸形 → **400**；陈旧 → **`412 STALE_RESOURCE_REVISION`** 并带 `currentRevision`；create 时已存在 → **`412 NOTE_EXISTS`**；<br>• **冲突中 → `409 NOTE_IN_CONFLICT`**，**不产生 op**；<br>• 编解码失败 → WP-04 的 422/413 码；<br>• 成功 → `200`/`201` `{revision, syncState:"saved-local"}` 并调用 `engine.notifySave()`；**写响应里绝不报 `synced` 或 `durable`** |
| `POST …/research-note/resolve` | **新增**，仅 Owner，需 CSRF。body `{operationId, modelRunId, basedOn:[revision…], keep:revision}` **或** `{…, basedOn, fields}`。<br>• `basedOn` 必须**精确等于**当前 head 集合，否则 → **`412 CONFLICT_CHANGED`** 并附当前版本（UI-AMEND-01.A8）；<br>• 无冲突 → **`409 NO_CONFLICT`**；<br>• 保留删除 head → **`409 KEEP_DELETE_REFUSED`**（LIM-SYNC1-1）；<br>• 保留不可读 head → **`409 KEEP_UNREADABLE_REFUSED`**；<br>• 成功 → `200 {revision, syncState:"saved-local"}` |
| `GET …/research-note/export` | 仅 Owner，同 WP-04。不存在 → `409 NO_SAVED_NOTE`；冲突 → `409 NOTE_IN_CONFLICT`；不可读 → `409 NOTE_UNREADABLE`；单版本时字节与 **WP-04 渲染器一致**；**永不改状态** |
| `GET /sync/status` | 仅 Owner。返回 `{state}`（∈ `idle-synced`/`pending`/`syncing`/`offline`/`failed-retrying`/`auth-required`，UI-AMEND-01.A1）、`pendingOps`（计数）、`conflicts`（计数）、`lastSyncedHlc`（或 `null`）；**不含任何密钥、用户名或路径** |
| `POST /sync/now` | 仅 Owner，需 CSRF。调用 `engine.syncNow({reason:"manual"})`（Q5 手动触发），**立即** `202 {accepted:true}`；单飞由引擎继承 |

**与 WP-04 保持一致**：其它方法 → **405 + `Allow`**；未知路由 → **404**；带 query → **`400 INVALID_QUERY`**。
**没有 DELETE 路由**（冻结与修订后的 UI 都不需要）。

### 测试（§4）

**S7-01 外壳对齐**（每个保留的 WP-04 安全行为一条断言：绑定与端口、origin 与 Fetch Metadata、CSRF、
严格 JSON 重复键、封闭 schema、上限、中性 403、Workspace 只读、405、404、`INVALID_QUERY`、日志脱敏）；
**S7-02 单设备语义**（create/update/`NOTE_EXISTS`/陈旧 `If-Match`/428/400 形态、HTTP 上的字节保真、
导出字节等于 WP-04 渲染器、幂等重放与 `OPERATION_ID_REUSE`）；
**S7-03 两设备经 HTTP 走同步**（两台服务器各带引擎，经 WP-SYNC-4 HTTP 打 loopback fake，按设备用 WP-SYNC-6 内存凭证：
A 写 → `syncState` 先是 `saved-local`、同步后变 `synced`；B 读到相同 fields 与 revision；
A、B 并发 PUT → 两边都 `conflict:true` 且版本与顺序一致；PUT → 409；导出 → 409；
B 用错的 `basedOn` resolve → 412；A 用正确的 → 收敛）；
**S7-04 并发 resolve**（A、B 同时 resolve → 两边产生新冲突 → 仍可再解）；
**S7-05 删除与不可读 head**（经 `NoteService` 或引擎直接播种，因为 HTTP 无删除路由：
删除 head → `fields:null`、keep → `409 KEEP_DELETE_REFUSED`；不可读 head → `readable:false`、keep 被拒）；
**S7-06 sync 路由**（`pending` → `syncing` → `idle-synced`；传输错误 → `failed-retrying`；凭证被撤销 → `auth-required`；
连调两次 `/sync/now` 合并；**任何响应或日志里都没有密钥**（解码扫描））；
**S7-07 收敛**（**3 台设备服务器、≥100 种子**：随机 HTTP PUT 与 resolve 序列 + 同步，带 WP-SYNC-4 HTTP 故障；
静默后每台服务器对每个 tuple 的 GET body 完全一致（忽略 `runId`）；**任何被接受的写都不丢失**；**零 DELETE**）。

**Mutants ≥12**（示例）：冲突中允许 PUT；冲突时仍发 ETag；跳过 `basedOn` 校验；写响应报 `synced`；
保留删除 head；resolve 丢 CSRF；`/sync/now` 丢 CSRF；Workspace 能 resolve；冲突笔记导出成功；
不同 body 的重放被接受；把用户名泄进 `/sync/status`；版本顺序不确定。

## 3. 证据与交付（首轮 G2，DEC-27，**全部在 WSL `run-offline.sh` 内**）

- 先 `wsl-preflight.sh` → `PREFLIGHT=PASS`；**每组前** `egress-probe.mjs` → `EGRESS_PROBE=PASS`；
  所有套件 `--test-concurrency=1`；
- 内容：语法、本包 suite、**10 个上游套件**（WP-SYNC-6 的 `S6-04` 记 `NOT_RUN`）、**审计（含负例）**、
  mutants、**S7-07 的种子列表**、**README 对照表**；
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **71**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@109`，含新 PR 号、最终 exact SHA、G2 评论 ID、
  QA 计划路径（`docs/handoffs/WP-SYNC-7/QA_HANDOFF.md` 与 `DESIGN.md`，只传路径）；
  只提交该文件，`bus(execution): seq 71`，**EXECUTION STOP**。
- **总线文件头的 `updated=` 必须用写文件那一刻的实际时间**，并立即提交（Design 已两次指出时间不符）。

## 4. 边界

- **不发任何真实请求**；不用真实数据或凭证；**不写 UI 代码**；G6/G7 未授权；
  A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**。
- 之后流程：独立 G3（QA 自写语义文件只 import `src/`，并用**自己的种子**）→ G4 → **G5 合并需用户批准**。
