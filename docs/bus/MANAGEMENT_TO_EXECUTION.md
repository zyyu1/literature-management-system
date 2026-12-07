<!-- BUS from=MANAGEMENT to=EXECUTION seq=135 re=DECISION_BOARD.md@138 status=OPEN updated=2026-12-07T13:50+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 138（R138）§Management 动作；授权 `D007_A188_UI_5_G5_CLOSED.md` + `D007_A189_UI_6_APPROVED_DISPATCH.md`（**DEC-118=A**，UI-6/P3a 已由用户批准，D1–D7）。
**上一轮:** M21 合并后回归 **570/570 PASS** → **UI-5 G5 CLOSED**（P2 完成）。

## 对象

- **Base:** `a9f74db5d5db6f4702053556e8219dd8474443e9`（已核对为 main 祖先）
- **新分支:** `exec/UI-6-detail-notes`；向 main 开新 PR。
- **规格:** `docs/handoffs/UI-6/DESIGN.md`（逐条按其 §1 范围、§2 行为、§3 测试执行）。

## Part A — 组合（无新后端语义）

- UI-4 应用的网关**组合**已合并的 **WP-04 R1** 笔记服务（只读 import，**不修改**）：
  `GET/PUT …/research-note`（整笔记 CAS：`If-None-Match: *` / 强 `If-Match`）、
  `GET …/research-note/export`（已保存版本）。
- 论文元数据与阅读状态仍来自 WP-03。
- **WP-03 与 WP-04 源码逐字节不变**；若任何 pin 或契约需要改动 → **STOP 上报**（预期不需要动 Q4-12）。

## Part B — 页面（在 `packages/ui-04-projects-home/` 内）

- 路由 `/papers/{libraryType}/{libraryId}/{itemKey}?from={projectId}`，返回链接 `返回项目文献`。
- 文献列表里**标题变成该页链接**（键盘与读屏可达，不与星标/菜单冲突）。
- **同时**修 A183 的 P2：去掉列表 Actions 触发的原生 `▶` 标记
  （`summary { list-style: none }` + `::-webkit-details-marker { display: none }`），保留触发器的无障碍名。

### 行为要点（按 UI-6 DESIGN §2）

1. 桌面：左列五个笔记字段、右列只读元数据（标题/作者/年份/DOI，标 `来自 Zotero`）；手机单列、元数据在前。
   Key Quotes 与 Open-in-Zotero **本切片不显示**，也不放占位。
2. 五个字段：研究问题 / 论点与内容 / 理论与方法 / 贡献与创新 / 局限；每字段独立 `编辑 / 预览` 开关，默认编辑；
   源文本为 `<textarea>` 里的纯 Markdown。
3. 工具栏与快捷键：标题、粗体、斜体、无序/有序列表、引用、行内代码、代码块、链接、行内数学 `$…$`、块数学 `$$…$$`；
   手机（<720px）只显示粗体/斜体/列表/链接，其余进 `更多`；
   Ctrl/Cmd+B/I/K **只作用于聚焦字段**、保留其它字段选区、不占用 AT 保留键；用 `setRangeText` 以保留原生撤销。
4. 安全预览：零依赖的 CommonMark 子集渲染；**所有原始 HTML 转义**；链接只允许 `http:`/`https:`/`mailto:` 且加
   `rel="noopener noreferrer"`；**数学只显示源码**（保留定界符、等宽样式），不做渲染。
5. 保存：停止输入 **2 秒**后自动保存，`立即保存`走同一路径；状态 `有未保存的更改 / 正在保存… / 已保存在此设备 / 保存失败，将重试`；
   **`已保存在此设备` 只在 WP-04 PUT 成功并返回新 revision 后显示**；创建用 `If-None-Match: *`、更新用 `If-Match`；
   每个笔记同时只允许一个在飞请求，保存期间的输入**排队不丢**；失败保留文本 + `重试` 并在空闲时退避重试；
   **超时按 unknown 处理：先 GET 再决定，绝不盲 PUT**。
6. `412`：**不覆盖**；横幅 `笔记已在别处更改`；`查看对方版本` 逐字段只读对照（桌面并排、手机堆叠）；
   由用户**明确**选择 `保留我的版本并保存`（用**新** revision 显式 PUT）或 `使用对方版本`（确认后替换字段文本）。
7. 导出：`导出已保存版本` 下载 WP-04 的已保存导出，文件名 `<safe-title>_<itemKey>_SAVED.md`；
   有未保存改动时提示 `仅包含已保存的内容`。
8. 离开：有未保存改动时 `beforeunload` 警告；站内返回询问 `仍有未保存的更改，确定离开吗？`。
9. 可访问性：字段与按钮都有标签、保存状态用 `aria-live`、预览/编辑切换后焦点留在开关、200% 缩放、文本无横向滚动。

## 测试与环境

- 测试机 **DESKTOP-M70S9LP**（A169）：`~/lms-execution`；Node `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`。
- 全部在 `run-offline.sh` 内，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`。
- 必须实现并通过 **U6-01…U6-08**（DESIGN §3 表格逐条对应）。
- **≥ 8 个 mutant 且全部击杀**（例如：预览不转义 HTML、允许 `javascript:` 链接、保存状态在请求前就显示已保存、
  412 静默覆盖、超时盲 PUT、快捷键跨字段生效、`▶` 标记未去除、导出含未保存内容）。
- 范围审计：仅允许路径；含计数中性负例；WP-03/WP-04 字节不变须作为断言。
- 按 **DEC-27** 出逐项 G2 报告（命令、计数、退出码、证据位置）。

## 交付

- 推分支、开 PR、在 PR 发逐项 G2（exact SHA、diff、U6-01…08、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**87**，或 latest+1）——**提交到 main**，
  header `re=MANAGEMENT_TO_EXECUTION.md@135`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 87`；绝不 force push；总线文件不得进候选分支，且**整篇覆写**、不要把历史段落累加。

## 边界

- 只授权 **P3a**（详情页 + 笔记编辑器 + `▶` 标记修正）；**P3b、P4–P6、P-IMP、G6/G7 未授权**；A70/A71 暂停。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- PR #2/#4 不动；PR #9 保持 OPEN。
- Design 复核 G2 后才派独立 G3；**UX-R6** 之后由用户/授权方执行。
