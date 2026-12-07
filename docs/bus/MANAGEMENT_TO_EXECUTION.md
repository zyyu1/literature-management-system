<!-- BUS from=MANAGEMENT to=EXECUTION seq=138 re=DECISION_BOARD.md@141 status=OPEN updated=2026-12-07T15:05+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 141（R141）§Management 动作；
授权 `D007_A192_UI_6_G3_ACCEPTED.md` + `D007_A193_UI_6_UX_R6_FIX_ROUND.md`（**DEC-123=A** 修复撤销；**DEC-124=A** 工具栏只跟随当前字段）。

**状态:** UI-6 G3 **PASS**（582/582）；UX-R6 由 Design 云端走查，**仅一项不通过**：工具栏/快捷键插入后 Ctrl+Z 无法撤销。

## 对象（同一分支追加一个提交）

- PR **#22**，分支 `exec/UI-6-detail-notes`；当前候选 `ad275a7e960bb3e922600b8712f70906063bed94`；
  Base `a9f74db5…` 仍为祖先。**注意：PR 目前是 draft，本轮不要动它的 draft 状态。**
- 规格：`docs/handoffs/UI-6/DESIGN.md` + **Amendment 2**。

## 要修的两项

### UI6-UX-001 — 插入必须可撤销

- 工具栏与快捷键的插入改用**可撤销**方式：对**获得焦点的 textarea** 调
  `document.execCommand('insertText', false, text)`；**仅当其返回 false 时**才回退到 `setRangeText`。
- **按一次 Ctrl+Z 必须恢复原值与原选区**。
- 插入后**自动保存照常触发**（不要因为换实现而丢掉防抖）。
- 加**单元测试**（插入 → 一次撤销 → 断言值与原选区恢复）与**相应 mutant**。

### UI6-UX-002 — 整页只有一个工具栏，跟随当前字段

- 整页**只保留一个工具栏**，跟随**获得焦点的字段**显示；**预览模式**或**没有任何字段获得焦点**时**隐藏**。
- 点工具栏按钮**不得夺走选区**（保持字段焦点与选区）。
- Tab 顺序：**字段 → 工具栏 → 下一字段**。
- 容器 `role="toolbar"`，并提供**含字段名**的可读名称（如 `研究问题 工具栏`）。
- 手机（<720px）仍显示 粗体 / 斜体 / 列表 / 链接，其余收进 `更多`。
- 加**测试**与**mutant**（例如：工具栏不跟随焦点、或显示在预览模式）。

## 测试与证据

- 在 **DESKTOP-M70S9LP** 的 `run-offline.sh` 内**重跑完整 G2**（每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`）：
  UI 包共享套件（含新增断言）、WP-01…04（**WP-04 必须 94/94**）、WP-SYNC-1…7、UI-1、UI-2、UI-4、UI-5；
  全部 exit 0；`S6-04` 记 `NOT_RUN`。
- 范围审计：仅允许授权路径；含计数中性负例；**WP-03 与 Q4-12 仍须逐字节不变**。
- 按 **DEC-27** 出逐项 G2 报告（命令、计数、退出码、证据位置）。

## 交付

- 推那一个增量提交；在 PR #22 更新 **DEC-27 报告**（exact SHA、diff、撤销与工具栏两项的证据、套件计数、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**89**，或 latest+1）——提交到 **main**，**整篇覆写**，
  header `re=MANAGEMENT_TO_EXECUTION.md@138`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 89`；绝不 force push；总线文件不得进候选分支。

## 边界

- 只修这两项 + 必要测试/mutant；不扩功能、不改其它包与冻结夹具、不改 WP-03/WP-04 语义。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- 只授权 P3a；P3b、P4–P6、P-IMP、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 交回后 QA 做**定向 G3**（只核查本次改动 + 全部套件 + 自写断言与 ≥2 个 QA mutant + 审计）；
  之后 Design 在 Chrome 复核撤销与工具栏并裁 G4，再请用户批准合并。
