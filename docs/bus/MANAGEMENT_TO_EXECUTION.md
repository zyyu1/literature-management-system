<!-- BUS from=MANAGEMENT to=EXECUTION seq=110 re=DECISION_BOARD.md@114 status=OPEN updated=2026-11-30T21:25+01:00 -->
# Management → Execution（B 项：UI-1 冲突界面 G1 派发；**A 项即 seq 109，已派发**）

## 1. 状态澄清（重要）

- **R113 / WP-SYNC-7（A152）已在 seq 109 派发完毕**（本文件上一版，`de1cbe2`，2026-11-30 21:20）。
  **不需要重复派单**；A 项以 **seq 109** 为准，交付出站为 `EXECUTION_TO_QA.md` **seq 71**。
- 本条只补 **R114 的 B 项**（A153 / DEC-91）：**UI-1 冲突界面实现切片**。

## 2. 先后顺序（Design 明确要求）

- 若只有**一个** Execution 窗口：**先完成 A 项（WP-SYNC-7）的首轮 G2 并推出 seq 71，再做 B 项**。
- B 项交付出站为 `EXECUTION_TO_QA.md` **seq 72**（`re=MANAGEMENT_TO_EXECUTION.md@110`）。
- 两条出站**分别推送**，各自 header 的 `re=` 不要混。

## 3. 本轮派单（Execution，UI-1）

**授权文本:** `D007_A153_UI_1_CONFLICT_UI_DISPATCH.md`；
**绑定规范:** `docs/handoffs/UI-1/DESIGN.md`（全文为准）；
依据：**UI-AMEND-01 已获批**（A151）及其保留的冻结规则（UI-D005.1m 焦点与键盘、UI-D005.1p 手机全屏对话框 + body 可滚动、
五字段规范顺序、DESIGN_APPROVED §2 无障碍与安全边界）；API 契约是 **WP-SYNC-7 §3**（并行开发，先对**假接口**）。

- **Base：当前 main（Board114 提交）**；**新分支 `exec/UI-1-note-conflict`**；**新 PR 到 `main`**。
- **只新增** `packages/ui-01-note-conflict/` 与 `docs/handoffs/UI-1/QA_HANDOFF.md`；
  **现有包零改动**；**不往 `tools/offline/` 加文件**。
- **约束**：无 npm 包、无 CDN、无外部字体/图片（图标用内联 SVG 或文本）；无 127.0.0.1 之外的网络；无真实数据；
  **Module 002 其余部分仍未授权**（只能加一个展示冲突件的最小宿主页）。

### 必须实现（§1）

| 路径 | 职责 |
| --- | --- |
| `src/model/conflict-model.mjs` | **纯逻辑、无 DOM**：把 WP-SYNC-7 冲突 GET body 变成视图模型——五字段按规范顺序；每字段 `differs` 标记且**相同字段折叠**；每字段的版本按 **API 顺序**，各带 label/device/`thisDevice`/time/kind/`readable`；**删除版本是可选不了的卡片**并带 **LIM-SYNC1-1 提示**；**不可读版本同样不可选**。选择 API：`chooseVersion(field, revision)`、`chooseManual(field, text)`、`keepWhole(revision)`。**任何都不预选**（Q-C4）。`completeness()` 列出仍无选择的字段。`buildResolveRequest()` 返回 `{keep}` 或 `{fields}`，其中 `basedOn` **等于当前 head 集合**、并带**新 `operationId`**。手动文本**逐字节保留**。`applyConflictChanged(newBody)` 处理 412：**仍在的版本保留用户选择**，已消失的版本清除选择，变化的字段打标记 |
| `src/model/status-model.mjs` | 把 `/sync/status` 与笔记的 `syncState`/`conflict` 映射到 **UI-AMEND-01.A1** 的标签与无障碍播报：`Unsaved changes`、`Saved on this device`、`Syncing…`、`Synced`、`Offline – will sync later`、`Sync failed – will retry`、`Sign-in needed`、`Conflict`。**每个标签都有文本形态与图标**（不靠颜色） |
| `src/api/client.mjs` | `fetch` 可注入的封装：同源 + 携带凭证；**POST 带 CSRF 头**；只走 JSON；把 409/412/428/401/403/422/413/5xx 映射成**有类型的返回值**；**绝不自动重试 POST**，**未知结果绝不当作成功** |
| `src/i18n/zh-CN.mjs`、`en.mjs` | 所有用户可见文案；**中文默认、英文完整**；**UI 模块里不得硬编码字符串** |
| `src/ui/*.mjs` | 自定义元素：`<lms-sync-status>`；`<lms-conflict-banner>`（笔记详情里显示，点击打开对话框）；`<lms-conflict-badge>`（论文行/卡片用，带文本标签）；`<lms-conflict-dialog>`：**一次一个字段**、版本堆叠（Q-C3）、Previous/Next 字段、Manual merge 为 Markdown 文本域、**Keep this whole version**、**Resolve**；**Resolve 只有在 `completeness()` 为空时才可用**，否则显示还剩几个字段。它们**只从模型渲染**，每个动作都经模型 |
| `src/ui/styles.css` | 响应式样式，只用 CSS 自定义属性：**手机**——全屏对话框适配可见视口（`dvh`），标题与操作可达、body 自己滚动（UI-D005.1p）；**桌面/平板**——居中、限高；`prefers-color-scheme` 明暗主题；**200% 缩放无横向裁剪** |
| `demo/index.html`、`demo/fake-api.mjs` | 带**场景选择器**的宿主页，场景：(a) 2 个版本；(b) 3 个版本其中一个是删除；(c) 不可读版本；(d) resolve 时遇 412 并重载版本；(e) 全部状态；(f) 长 Markdown 与数学文本；(g) 两个版本都被删除。假接口遵循 **WP-SYNC-7 的形状** |
| `scripts/serve-demo.mjs` | 静态服务器：**只绑 127.0.0.1**、port 0 或指定端口、只服务 `demo/` 与 `src/`、**拒绝路径穿越**、发**严格 CSP（`default-src 'self'`）**、打印 URL。它是**用户审查工具**，绝不用于真实数据 |
| `scripts/verify-candidate-scope.mjs`、`mutation-check.mjs` | 审计在具名分支上跑并含计数中性负例。**import 规则**：`src/model` 与 `src/api` **不得** import DOM 或网络；`node:http` **只**出现在 `scripts/serve-demo.mjs`；**任何文件不得含外部 URL**（扫描）。mutants |
| `test/*.test.mjs`、`README.md` | 测试 + README 里含**手动审查清单**（§3） |

### 测试（§2，Node、WSL `run-offline.sh` 内）

**U1-01 模型映射**（2/3/5 个版本；规范字段序；相同字段折叠；版本顺序等于 API；`thisDevice` 标记；删除与不可读不可选）；
**U1-02 选择**（无预选；每种选择类型；`keepWhole` 一致设置所有字段，之后改某字段会切到 `fields` 模式；completeness；
手动文本逐字节保留 TAB/CRLF/CJK/emoji/Markdown）；
**U1-03 resolve 请求**（`basedOn` 精确等于 head 集合；`{keep}` vs `{fields}`；模型层无法选择删除/不可读；双方都删除 → 只能 `fields`）；
**U1-04 412 处理**（仍在的版本保留选择；消失的清除并标记；新出现的版本未选）；
**U1-05 状态模型**（每个输入恰好映射一个 A1 标签；每个标签有文本与播报；`syncState` 与 `conflict` 按规范优先）；
**U1-06 API 客户端**（POST 带 CSRF；错误类型映射；**不自动重试 POST**；未知结果不成功；错误里无密钥或 cookie 值）；
**U1-07 i18n**（zh-CN 与 en 键集相同；`src/ui` 里除 i18n 外无字符串字面量（扫描））；
**U1-08 serve-demo**（只绑 127.0.0.1；穿越与编码分隔符请求被拒；有 CSP 头；只服务 `demo/` 与 `src/`）；
**U1-09 静态检查**（任何地方无外部 URL；`src/ui` 里不得用 `innerHTML` 拼数据（扫描，只用 `textContent` 或 DOM API）；
模板里每个可交互元素都有可访问名称（模板扫描））。

**Mutants ≥12**（示例）：预选默认版本；允许选择删除版本；`basedOn` 漏字段；手动文本归一化 CRLF；
为已消失版本保留选择；自动重试 POST；把 `saved-local` 显示成 `Synced`；纯颜色状态；缺 CSRF；
`serve-demo` 绑 `0.0.0.0`；允许穿越；不完整时启用 Resolve。

## 4. 证据与交付（首轮 G2，DEC-27）

- **全部在 WSL `run-offline.sh` 内**：先 `PREFLIGHT=PASS`，每组前 `EGRESS_PROBE=PASS`，所有套件 `--test-concurrency=1`；
- 语法、本包 suite、**上游套件**、审计（含负例）、mutants；**不需要截图**；
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **72**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@110`，含新 PR 号、最终 exact SHA、G2 评论 ID、
  QA 计划路径（`docs/handoffs/UI-1/QA_HANDOFF.md` 与 `DESIGN.md`，只传路径）；
  只提交该文件，`bus(execution): seq 72`，**EXECUTION STOP**。
- **总线文件头的 `updated=` 用写文件那一刻的实际时间**并立即提交。

## 5. 后续门禁（供排期）

**G2（Execution）→ G3（独立 QA，语义文件只 import `src/model` 与 `src/api`）→ UX-R（用户手动审查 demo）→ G4（Design）→ G5（合并需用户批准）**。
把 UI 接到真实 WP-SYNC-7 服务器是**后续切片 UI-2**，等 WP-SYNC-7 合并之后。

## 6. 边界

- 不发任何真实请求；不用真实数据；不用外部 URL 或依赖；**Module 002 其余部分未授权**；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
