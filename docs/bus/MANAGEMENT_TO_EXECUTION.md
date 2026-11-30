<!-- BUS from=MANAGEMENT to=EXECUTION seq=96 re=DECISION_BOARD.md@99 status=OPEN updated=2026-11-30T16:35+01:00 -->
# Management → Execution（DEC-76=A：WP-SYNC-4 真实 HTTP 传输层 G1 派发；新分支、新 PR）

## 1. 记录同步

- **A135：WSL 离线测试环境已认证**（Execution57 通过：运行时校验、`PREFLIGHT=PASS`、
  六套件 67/44/103/91/60/56、负向对照守卫拒绝）。**今后测试默认在 WSL 的 `run-offline.sh` 里跑**，
  A59 手动断网只作备选。
- **DEC-76 = A**（用户在 Design 窗口选定）：**并行**做 **WP-SYNC-4**（与 QA 的 WP-SYNC-3 G3 并行）。
- **A 项仍有效**：WP-SYNC-3 的 G3（PR #12 exact `4d670ea`）由 QA 进行，与本轮无冲突。

## 2. 本轮派单（Execution，WP-SYNC-4）

**授权文本:** `D007_A136_WP_SYNC_4_DISPATCH.md`；
**绑定规范:** `docs/handoffs/WP-SYNC-4/DESIGN.md`（全文为准）；
参考：WP-SYNC-2 的 `transport.mjs` / `mock-nutstore.mjs` / `sync-engine.mjs`、runs 1–5 的坚果云事实、
`P0STORE2_SYNC_LAYER_DESIGN.md` §8/§11(Q6)；PR #9 的探针包**可读作参考**，但**不得 import**，
移植的代码要**在新包里重写**并在 README 注明出处。

- **Base：当前 main（Board99 提交）**；**新分支 `exec/WP-SYNC-4-http-transport`**；**新 PR 到 `main`**。
- **只新增** `packages/wp-sync-4-http-transport/` 与 `docs/handoffs/WP-SYNC-4/QA_HANDOFF.md`。
  **现有包零改动**（需要 → STOP）；**严禁往 `tools/offline/` 加任何文件**（A134 教训）。

### 必须实现（§2）

| 模块 | 职责 |
| --- | --- |
| `src/http-transport.mjs` | `createHttpTransport({baseUrl, vaultRoot, credentials, deviceId, logger, limits, allowLoopbackHttp})` → 冻结对象，**恰好** `propfind`/`get`/`put`/`mkcol` 四个 **async** 方法；通过 WP-SYNC-2 `assertTransport`；**没有 `delete`**；**唯一允许 import `node:http`/`node:https` 的模块** |
| `src/webdav-xml.mjs` | 严格的最小 PROPFIND `multistatus` 解析：href 百分号解码、区分集合/文件、`getetag`；畸形或超限 XML → 明确错误码；**无外部依赖、无实体展开** |
| `src/credential-store.mjs` | `CredentialStore` 接口 `{get(deviceId), set(deviceId, secret), clear(deviceId)}`、**内存实现**、以及到 WP-SYNC-2 `createCredentialSource` 的适配器；**绝不写文件**（OS keychain 留待后续切片） |
| `support/fake-nutstore-server.mjs` | 测试专用 **HTTP 前端**包住 WP-SYNC-2 `MockNutstore`：127.0.0.1、临时端口、Basic auth 映射到设备与密钥、**保持 Nutstore 画像**；HTTP 级故障：reset、delay、5xx、截断 body、超大 body、redirect |

### 规范 HTTP 行为（§3，摘要但具约束力）

- **Origin 规则**：`baseUrl` 只能是 `https://dav.jianguoyun.com/dav/`，或在 `allowLoopbackHttp:true` 时
  `http://127.0.0.1:<port>/…`；其它（换 host/port、对非 loopback 用 http、URL 里带凭证、query、fragment）
  **在构造时、任何 socket 之前**拒绝。
- **路径规则**：每个请求路径在 `vaultRoot`（`/LMS/<vaultId>/`）下；每段百分号编码；
  `..`/`.` 段、编码的 `/` 或 `\`、NUL、绝对或协议相对 URL → **socket 之前**拒绝。
- **方法**：只构造 `PROPFIND`（`Depth: 0|1`、固定 XML body）、`GET`、`PUT`、`MKCOL`。
- **头**：`Authorization: Basic` 在调用时由该设备的 user + secret 构造；`If-Match`/`If-None-Match` 原样透传；
  固定 `User-Agent`；**无 cookie、无 proxy、无 `Expect`**。
- **重定向**：3xx **不跟随**，返回 `HTTP_REDIRECT_REFUSED`。
- **结果**：形状与 mock 一致 `{status, etag?, bytes?, entries?}`；ETag 来自 GET/PROPFIND；
  PUT 无 ETag 属正常；401 → 抛 WP-SYNC-2 `AuthRequiredError`；
  网络错误 → `TransportError`，码 `TIMEOUT`/`RESET`/`5XX`/`BODY_TOO_LARGE`（引擎按瞬时处理）。
- **限额**：连接与总超时、响应最大字节（段大小 + 余量）、PROPFIND 最大字节、最大 header 字节，均可配置且有安全默认。
- **机密**：secret **绝不**出现在返回值、错误（含 `cause` 与栈消息）、日志、审计记录、URL 中；错误需**脱敏**；
  日志只留 method、路径模板、status、耗时。

### 测试（§4）

**S4-01 契约**（`assertTransport` 通过；恰四个 async 方法；无 `delete`；同场景结果形状与 mock 相同）；
**S4-02 HTTP 映射**（方法/头/Depth/条件头；unicode/空格/`#`/`%` 的百分号编码；状态映射；强/弱/缺失 ETag；
Nutstore 样式 PROPFIND 样本含编码 href；畸形/超限/带实体 XML 被拒）；
**S4-03 安全**（Origin 与 https 规则；路径规则；不跟随重定向；忽略 proxy 环境变量；
Basic 头只发给允许的 origin；secret 不出现在任何输出（对日志/错误/记录做解码扫描）；
测试中**服务器侧连接日志证明没有任何请求离开 127.0.0.1**）；
**S4-04 限额与故障**（超时、reset、5xx、截断、超大、慢 header → 正确码；每个测试有界，不挂起）；
**S4-05 fake 保真**（HTTP 上复现 §2 画像：PUT 无 ETag、`If-None-Match` 被忽略、陈旧 `If-Match` 412、
MKCOL 409/405、可见性延迟、DELETE → 405 且被计数）；
**S4-06 端到端**（WP-SYNC-2 `SyncEngine` × **3 设备**经 `createHttpTransport` 对同一 fake：
bootstrap/push/pull/冲突/resolve/崩溃重启 → 状态一致；**≥50 种子**开 HTTP 级故障；**零 DELETE**）；
**S4-07 认证**（401 → `AUTH_REQUIRED`，换新凭证前不再请求；错用户与吊销密钥表现一致）；
**S4-08 凭证存储**（按设备密钥；`clear` 有效；**不写文件**（temp 目录扫描）；与 `createCredentialSource` 集成）；
**S4-09 import 规则**（`node:http`/`https` 只在允许处；`src/` 内无 `net`/`dns`/`tls`/`child_process`）。

**Mutants ≥12**（示例）：跟随重定向；允许对非 loopback 用 http；接受其它 host；跳过路径编码；允许 `..`；
在错误里泄露 secret；丢掉 `If-Match`；把弱 ETag 当强；无响应大小上限；无超时；401 后重试；加 `delete` 方法。

## 3. 环境与证据（**全部在 WSL 的 `run-offline.sh` 内**，A135）

- 先跑 `wsl-preflight.sh` 得 `PREFLIGHT=PASS`；**每组前**跑 `egress-probe.mjs` 得 `EGRESS_PROBE=PASS`；
- **所有套件加 `--test-concurrency=1`**：语法、本包 suite、**WP-01..04**、**WP-SYNC-1**、**WP-SYNC-2**、
  以及（若届时已合并）**WP-SYNC-3**；
- **审计在同名分支上跑（含计数中性负例）**，并含 §2 的 import 规则检查；
- mutants；**S4-06 的种子列表**；**既有包未变的字节证明**；
- 首轮 G2 逐项（DEC-27）写 PR 评论。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **58**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@96`，含新 PR 号、最终 exact SHA、G2 评论 ID、
  QA 计划路径（`docs/handoffs/WP-SYNC-4/QA_HANDOFF.md` 与 `DESIGN.md`，只传路径）；
  只提交该文件，`bus(execution): seq 58`，**EXECUTION STOP**。

## 4. 边界

- **绝不向真实坚果云或任何外部主机发请求——手动也不行**；真实运行需另外的用户 DEC 与 G6。
- 不跑 live、不用真实凭证或数据；**不得往 `tools/offline/` 加文件**；现有包零改动；
  G6/G7 未授权；PR #9 只作记录；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
- 之后流程：独立 G3（QA 的语义文件只 import `src/`）→ G4 → **G5 合并需用户批准**。
