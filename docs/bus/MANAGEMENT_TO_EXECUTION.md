<!-- BUS from=MANAGEMENT to=EXECUTION seq=117 re=DECISION_BOARD.md@122 status=OPEN updated=2026-11-30T23:08+01:00 -->
# Management → Execution（DEC-95=A：UI-2 把界面接到真实 WP-SYNC-7（本机多设备沙盒）G1 派发）

## 1. 记录同步

- **DEC-95 = A**（用户在 Design 窗口选定）：**UI-2 = 界面接到真实 WP-SYNC-7**。
- 前提已就绪：**UI-1 与 WP-SYNC-7 均已合并**（`4f6e46c` / `3ce25c0`，A160）。

## 2. 本轮派单（Execution，UI-2）

**授权文本:** `D007_A161_UI_2_DISPATCH.md`；
**绑定规范:** `docs/handoffs/UI-2/DESIGN.md`（全文为准）；
输入：UI-1 `packages/ui-01-note-conflict/`、WP-SYNC-7 `packages/wp-sync-7-notes-http/`、WP-SYNC-1..6（均已在 main）、UI-AMEND-01。

- **Base：当前 main（Board122 提交）**；**新分支 `exec/UI-2-sandbox`**；**新 PR 到 `main`**。
- **只新增** `packages/ui-02-sandbox/` 与 `docs/handoffs/UI-2/QA_HANDOFF.md`；
  **现有包零改动（含 UI-1 与 WP-SYNC-7，只读 import）**；**不往 `tools/offline/` 加文件**；需要改别处 → **STOP**。
- **约束**：只用本机网络（不离 127.0.0.1）；无真实坚果云、无真实数据/凭证；Node v22.23.5 仅内置模块、**零依赖**；
  **Module 002 其余部分（含真实笔记编辑器）仍未授权**。

### 为什么需要网关（§1）

WP-SYNC-7 的外壳（来自 WP-01）要求浏览器在 `http://127.0.0.1` 上**给不出**四样东西：
精确 Origin `https://app.wp01.invalid`、`__Host-` Secure 会话 cookie、CSRF token、Fetch Metadata。
所以 UI-2 加一个**每设备、同源、只绑 loopback 的开发网关**：它提供 UI 静态文件，并把白名单内的 `/api/v1`
调用转发给**同进程内**该设备的 WP-SYNC-7 服务器，**外壳由网关自己构造**（用服务器的合成 owner 会话，来自 `server.control`）。
**网关是开发沙盒垫片，不是产品认证**——README 必须显著声明。

### 必须实现（§2）

| 路径 | 职责 |
| --- | --- |
| `src/gateway.mjs` | `createDeviceGateway({noteServer, staticRoots})`；绑 **127.0.0.1**、port 0 或指定端口。自身检查：`Host` 必须**精确等于**它的 `127.0.0.1:port`（**DNS rebinding 防护**）；不安全方法要求 `Origin` 等于自身 origin **且** `Sec-Fetch-Site: same-origin`；**客户端带来的 `Cookie`、CSRF、`Origin` 一律不转发**；只转发 §3 白名单路由到**自己的进程内**服务器地址；body 上限与 WP-SYNC-7 一致；静态文件带**严格 CSP `default-src 'self'`、`nosniff`、no-store**；日志只留**路由模板与状态** |
| `src/sandbox.mjs` | `startSandbox({devices: 2\|3, syncIntervalMs})` 在**一个进程**里启动：一个 WP-SYNC-4 loopback 假 WebDAV；**每设备**一套——WP-SYNC-6 内存钥匙串登记、WP-SYNC-4 transport、WP-SYNC-2 引擎（**真实计时器**，默认 **5 s**，Q5）、WP-SYNC-3 `NoteService`、WP-SYNC-7 server、gateway；故障开关 `offline(device,on)`、`revoke(device)`/`restore(device)`；**SIGINT 干净关闭** |
| `src/dev-actions.mjs` | **仅开发用**按钮，让用户在没有编辑器的情况下造场景："write edit A/B"（走**真实 PUT**）、"delete note"（经 `NoteService`，HTTP 无删除路由）、"make unreadable version"（测试专用注入）、"go offline/online"、"revoke/restore password"。经**网关专属 `POST /dev/*`** 暴露，且要过**同样的 Origin 与 Fetch-Metadata 检查**；每个都**显著标注 DEV** |
| `web/index.html`、`web/app.mjs` | 每设备页面，**原样使用** UI-1 的 `api/client.mjs`、模型、i18n 与自定义元素，对接网关：设备头部（名称、URL、**颜色带 + 文本标签**，不只靠颜色）；沙盒 fixture 论文 **XFAKE001–004** 用 `<lms-conflict-badge>` 列出；笔记视图：`<lms-sync-status>`、五字段只读、`<lms-conflict-banner>` 与 `<lms-conflict-dialog>` 走**真实 resolve 流程**；**Sync now** 按钮（`POST /sync/now`）；**DEV 面板**。刷新靠轮询 `/sync/status` 与笔记 GET，**每 2 s**；**不用 WebSocket** |
| `scripts/dev-sandbox.mjs` | 用户入口：**每设备打印一个 URL**，用独立浏览器窗口打开 |
| `scripts/verify-candidate-scope.mjs`、`mutation-check.mjs` | 审计在具名分支上跑并含**计数中性负例**。**import 规则**：`node:http` 只在 `src/gateway.mjs` 与 `support/`；**无** `net`/`dns`/`tls`/`https`/`child_process`；**无外部 URL**。外加 mutation check |
| `test/*.test.mjs`、`README.md` | 测试 + **UX-R2 清单** |

### 转发白名单（§3，其它一律由网关自己回 404，**含 export**）

`GET /api/v1/health`；`GET`/`PUT /api/v1/papers/{t}/{l}/{k}/research-note`；
`GET …/research-note/versions/{revision}`；`POST …/research-note/resolve`；
`GET /api/v1/sync/status`；`POST /api/v1/sync/now`。

### 测试（§4，Node，WSL `run-offline.sh` 内）

**U2-01 网关安全**（绑定与拒绝 `0.0.0.0`；外来 `Host` → **421**；不安全方法跨源或缺失 `Origin` → **403**；
缺 `Sec-Fetch-Site` → **403**；客户端 `Cookie`/CSRF/`Origin` **被剥离（在服务器侧证明）**；非白名单路径 → **404**；
穿越与编码分隔符被拒；静态文件有 CSP 与 no-store；日志不含 token）；
**U2-02 经网关端到端**（2 设备：A 经网关写 → 状态先 `saved-local`、定时器同步后 `synced`；B 显示该笔记；
A、B 并发写 → 两边都出现徽标与冲突摘要；UI-1 模型经网关加载版本；错 `basedOn` 的 resolve → **412** 且 UI-1 模型正确处理；
成功 resolve → 两设备收敛）；
**U2-03 开发动作**（delete、unreadable、offline/online 按规格；revoke → `auth-required`，restore 后恢复；
dev 路由同样强制网关检查）；
**U2-04 生命周期**（3 设备启动；**SIGINT 关闭所有服务器与计时器、无悬挂句柄**；端口不冲突）；
**U2-05 页面契约**（静态检查：`web/` 只用 UI-1 导出与 i18n；无 `innerHTML`；每个控件有标签；**DEV 控件显著标注**）。

**Mutants ≥10**（示例）：转发客户端 cookie；跳过 Host 检查；跳过 Origin 检查；转发非白名单路由；
绑 `0.0.0.0`；转发到非 loopback 目标；无 CSP；禁用计时器；dev 路由无检查；resolve 不带 `basedOn`。

## 3. 证据与交付（首轮 G2，DEC-27）

- **全部在 WSL 的 `run-offline.sh` 内**：先 `PREFLIGHT=PASS`，每组前 `EGRESS_PROBE=PASS`，全部 `--test-concurrency=1`；
- 语法、本包 suite、**12 个上游套件**、审计（含负例）、mutants、README 的 UX-R2 清单；
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **77**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@117`，含新 PR 号、最终 exact SHA、G2 评论 ID、
  QA 计划路径（`docs/handoffs/UI-2/QA_HANDOFF.md` 与 `DESIGN.md`，只传路径）；
  只提交该文件，`bus(execution): seq 77`，**EXECUTION STOP**。
- **`updated=` 用写文件那一刻的实际时间**并立即提交。

## 4. 后续门禁

**G2（Execution）→ G3（QA 自写语义与网关文件 + mutants）→ UX-R2（用户本人）→ G4（Design）→ G5（合并需用户批准）**。

## 5. 边界

- **网关是开发垫片，不是产品认证**；只用本机网络；**不发任何真实请求**；不用真实数据或真实认证；
- Module 002 其余部分（含笔记编辑器）**仍未授权**；G6/G7 未授权；A70/A71 暂停；
  PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**。
