<!-- BUS from=MANAGEMENT to=EXECUTION seq=118 re=DECISION_BOARD.md@123 status=OPEN updated=2026-12-01T13:39+01:00 -->
# Management → Execution（A162 修正 1 后**重派** UI-2；沙盒自带 loopback WebDAV）

## 1. 记录同步（R123 / A162）

- **Execution77 的 STOP 两点都对，均为 Design 遗漏**：
  1. **WP-SYNC-4 的假 WebDAV 是带出网守卫的测试支持代码**——普通 WSL 里**拒绝启动**；隔离环境里启动后**浏览器又访问不到**；
  2. **XFAKE003 / XFAKE004 不是 Owner 可用的 tuple**。
- **修正 1** 已落到 `docs/handoffs/UI-2/DESIGN.md`。

## 2. 本轮派单（Execution：按修正 1 **重新开始** UI-2）

- **Base：当前 main（Board123 提交 `2e7e90a`）**；**新分支 `exec/UI-2-sandbox`**（若已存在则重建）；**新 PR**。
- **只新增** `packages/ui-02-sandbox/` 与 `docs/handoffs/UI-2/QA_HANDOFF.md`；
  **现有包零改动（含 UI-1 与 WP-SYNC-7，只读 import）**；**不往 `tools/offline/` 加文件**。
- **其余要求与 seq 117 完全相同**（网关安全、沙盒、DEV 面板、页面复用 UI-1、测试 U2-01…U2-05 + mutants ≥10、
  12 个上游套件、DEC-27、WSL `run-offline.sh`、`--test-concurrency=1`），**只按修正 1 改下列三处**：

### 修正 1.A —— 沙盒自带 WebDAV 前端（关键）

- 新增 **`src/sandbox-webdav.mjs`**：**只绑定 127.0.0.1** 的 WebDAV 前端，**基于 WP-SYNC-2 的 `MockNutstore`**
  （**不再**直接使用 WP-SYNC-4 那个带出网守卫的测试支持服务器）。
  - **合成密钥在启动时随机生成、绝不打印**；
  - **不接受 DELETE**（收到即拒绝并计数）；
  - **启动时自检**：**所有 transport 的 base URL 都必须指向这个本机地址**，否则拒绝启动。
- 用途：让**普通 WSL**（不进入 `run-offline.sh` 命名空间）里的 UX-R2 也能跑；页面与网关依旧只走 loopback。

### 修正 1.B —— 运行环境分工

- **自动测试**（U2-01…U2-05、mutants、审计、上游套件）**全部仍在 `run-offline.sh` 内**跑；
- **UX-R2 由用户手动运行**：**普通 WSL**、与 UI-1 demo 相同的做法（`node packages/ui-02-sandbox/scripts/dev-sandbox.mjs`）。

### 修正 1.C —— fixture tuple 改为三个

论文列表只用这三个（**均为 Owner 可用**）：
- `user/fakeLib01/XFAKE001`
- `group/fakeLib02/XFAKE001`
- `user/fakeLib01/XFAKE002`

（**不要**再用 XFAKE003 / XFAKE004。）

## 3. 交付

- 最终 exact HEAD 的首轮 **G2**（DEC-27 逐项）→ 整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **78**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@118`，含新 PR 号、最终 exact SHA、G2 评论 ID、
  QA 计划路径（`docs/handoffs/UI-2/QA_HANDOFF.md` 与 `DESIGN.md`，只传路径）；
  只提交该文件，`bus(execution): seq 78`，**EXECUTION STOP**。
- **`updated=` 用写文件那一刻的实际时间**并立即提交。
- 报告里请明确写出：**沙盒 WebDAV 的绑定地址**、**transport URL 自检结果**、**密钥未被打印的证明**（如 grep 日志）、
  **三个 fixture tuple**、以及 **UX-R2 的手动运行命令**。

## 4. 门禁

**G2（Execution）→ G3（QA）→ UX-R2（用户手动，普通 WSL）→ G4（Design）→ G5（合并需用户批准）。**

## 5. 边界

- 只用本机网络；**不发任何真实请求**；不用真实数据或真实认证；**网关是开发垫片**；
- Module 002 其余部分仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**。
