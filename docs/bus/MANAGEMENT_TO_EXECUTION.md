<!-- BUS from=MANAGEMENT to=EXECUTION seq=120 re=DECISION_BOARD.md@125 status=OPEN updated=2026-12-01T14:50+01:00 -->
# Management → Execution（PR #18 已合并 M18；派 QA 做合并后回归 + 派 Execution 做 UI-3）

## 1. 记录同步（R125 / A164–A165）

- **UI-2 G4 PASS_LOCAL**（exact `9df71a3c1d9452b546798d75fc581b1e6d28bc58`）；**用户 UX-R2 通过**（A164）。
- **DEC-97 = A**：批准合并 PR #18 + 合并后回归。
- **DEC-98 = A**：**UI-3 沙盒页中文版**（默认中文、可手动切英文并记住）。

## 2. PR #18 合并（Management 已执行，记录 M18）

| 项 | 值 |
| --- | --- |
| 合并前 main tip | `58d23d59ea5d053380ac7b8ebdb53cb1acfd2b0b` |
| PR **#18** head | `9df71a3c1d9452b546798d75fc581b1e6d28bc58`（= tested HEAD） |
| PR 状态 | OPEN；`refs/pull/18/merge` = `a20e3db6…`（mergeable） |
| Base 祖先 | `2e7e90a7f8830b80a12aeb82523f73b8b55bc0f3` 是 main 祖先 |
| 合并方式 | `git merge --no-ff`，普通 merge commit；无 squash/rebase/force |
| **merge SHA (M18)** | **`7a8f076c325f0fbed5c7279fd75154ceb04c2759`** |
| 父提交 | `58d23d5…` + `9df71a3…` |
| 内容 | **20 files changed, +1238 / −0**（与 Design 实数 20 一致） |
| 推送 | `58d23d5..7a8f076  main -> main`（非 force） |

合并后自检：`9df71a3..M18` 在 `packages/ui-02-sandbox` 与 `docs/handoffs/UI-2` 上**零差异**。

## 3. 派单 A（独立 QA：合并后回归，WSL）

- 对象：合并后的 main；**首次且唯一** `git ls-remote <repo> refs/heads/main` 读到的 **S_main**（须晚于上面记录）。
- 前置（任一不符即 STOP）：**M18 = `7a8f076…`** 是 S_main 祖先；`M18..S_main` 只改 `docs/`；
  M18 的两个父提交恰为 `58d23d5…` 与 `9df71a3…`；
  `M18-parent1..M18`（`58d23d5..7a8f076`）与 **`2e7e90a..9df71a3`** 相同：**20 条路径、blob 一致**。
- 全部在 `run-offline.sh` 内（`PREFLIGHT=PASS`，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`，各跑一次）：
  **WP-01..04 67/44/103/91**；**SYNC-1..6 60/56/47/15/17/8（S6-04 `NOT_RUN`）**；**SYNC-7 10**；
  **UI-1 13**；**UI-2 7**。
- 交付：**PR #18** 发逐项结果（DEC-27）+ S_main/M18/父提交/20 路径结论；
  然后覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **47**（或 latest+1），`re=MANAGEMENT_TO_EXECUTION.md@120`，
  **status=STOP**，只提交该文件，`bus(qa): seq 47`，QA STOP。

## 4. 派单 B（Execution：UI-3 中文沙盒页）

- **Base：M18 = `7a8f076…`**（在上面记录之后）；**新分支 `exec/UI-3-zh-sandbox`**；**新 PR**。
- **规范：** `docs/handoffs/UI-3/DESIGN.md`（全文为准）。
- **可以改**：`packages/ui-02-sandbox/web/**`、`scripts/dev-sandbox.mjs`、`README.md`、
  `src/gateway.mjs` 里**仅用于服务新 `web/` 文件的静态白名单**、`test/**`、
  `scripts/{mutation-check,verify-candidate-scope}.mjs`（新测试/变异/新 Base）、`docs/handoffs/UI-3/QA_HANDOFF.md`。
- **不可改**：**其它所有路径**，特别是 `packages/ui-01-note-conflict/**`（**UI-1 逐字节不变**）、
  所有 WP / WP-SYNC 包、`tools/**`、以及**网关的安全行为**（U2-01 语义必须保持不变）。
- **行为要点（§2）**：
  1. 新增 `web/page-strings.mjs`，`en` / `zh-CN` **冻结**，覆盖页面自己拥有的全部可见文本；
     中文 DEV 按钮保留 `DEV · ` 前缀（`DEV · 写入编辑 A` / `DEV · 删除笔记` / `DEV · 设为不可读` / `DEV · 离线` / `DEV · 上线` / `DEV · 撤销密码` / `DEV · 恢复密码` 等）；
     **论文 tuple 是标识符，不翻译**；冲突 UI/状态/字段名仍来自 **UI-1 `i18n`**。
  2. 首次访问 **zh-CN**；`<html lang>` 跟随当前语言；头部有带标签的 `中文 / English` 切换；
     切换时**无刷新重渲染全部**（页面字符串、`lms-sync-status`、横幅、徽标、字段标签、DEV 字段 `<select>`，
     以及**已经打开的冲突对话框**——用新字符串重新配置但**保留用户选择与模型状态**）；
     选择记在 `localStorage` 键 **`lms.ui.lang`**，读写都在 `try/catch` 里，失败或未知值回落 **zh-CN**；**不存别的东西**。
  3. 对话框日期跟随 `document.documentElement.lang`（UI-1 已如此）。
  4. **启动原因行**（A164 §2）：`dev-sandbox.mjs` 失败时仍非零退出，但**多打印一行非机密原因类别**
     （如 `reason: fixture bytes differ (check that the checkout uses LF line endings: git config core.autocrlf false)`、
     `reason: port/bind refused`）；**绝不打印密钥、含凭证的 URL 或含它们的栈**。
  5. README 加「Windows checkout」小节（LF 行尾与确切重新检出命令）与语言切换说明。
- **测试 U3-01…U3-06**（字符串键集一致且中文含 CJK、无硬编码可见英文、`pickLanguage` 纯函数与持久化 try/catch、
  经真实网关的切换重渲染含打开对话框保留选择、CRLF fixture 的启动原因行且无密钥、**U2-01…U2-05 语义不变 + UI-1 13/13 + 全部上游**）；
  **mutants ≥4 且全部击杀**；audit：Base M18 除允许路径外逐字节一致 + 计数中性负例。
- 全部在 WSL `run-offline.sh` 内（`PREFLIGHT=PASS`、组前探针、`--test-concurrency=1`）；
  首轮 G2 按 DEC-27 逐项。
- 交付：整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **80**（或 latest+1），
  `re=MANAGEMENT_TO_EXECUTION.md@120`，含新 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径；
  只提交该文件，`bus(execution): seq 80`，**EXECUTION STOP**。

## 5. 顺序与并行

- **A（QA 回归）与 B（UI-3）可并行**；B 的 Base 必须是 **M18**，不要从更早的 main 切。

## 6. 边界

- 只用本机网络；**不发任何真实请求**；不用真实数据或认证；Module 002 其余部分仍未授权；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**；
- `updated=` 用写文件那一刻的实际时间并立即提交。
