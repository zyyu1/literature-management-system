<!-- BUS from=MANAGEMENT to=EXECUTION seq=146 re=DECISION_BOARD.md@149 status=OPEN updated=2026-12-07T19:20+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 149（R149）§Management 动作；
授权 `D007_A203_R1_AM3_REVIEW_AM4.md`（**DEC-134=A**：多改一个文件）。
**上一轮:** R1 `555af22` 的两项契约修复在范围内（4 文件、600/600）；但你自报的 UI 兼容问题经 Design 实测**确认存在**——
“添加文献”对话框保存时因缺 `operationId` 被 400。**G3 未放行。**

## 对象（同一分支追加一个提交）

- 分支 `exec/R1-local`（PR #23，OPEN / **draft，本轮不要动**）；当前候选 `555af225…`。
- 规格：`docs/handoffs/R1-LOCAL/DESIGN.md` + **Amendment 4**。

## 本轮唯一新增的允许项

- 除 `packages/r1-local-store/**` 外，**只允许**再改一个文件：
  **`packages/ui-04-projects-home/web/local-ui.mjs`**
  —— 文献的**创建与编辑**请求必须带上 `operationId`：
  - 生成方式与 **UI-4 现有调用者相同**；
  - **同一次提交内的重试复用同一个 id**（不要在重试时换 id）。

## 测试与证据

- 加测试：**对话框发出的请求体能通过 R1 的封闭 schema**（即带合法 `operationId`、无未知字段）。
- 加 **1 个 mutant**（例如：重试时重新生成 id，或创建请求漏带 `operationId`）并击杀。
- 做 **Pins 检查**（确认没有测试固定本切片的文件内容；若需要改 pin → STOP 上报）。
- 在 **DESKTOP-M70S9LP** 的 `run-offline.sh` 内**跑完整 G2**：15 套件各一次，全部 exit 0；
  `S6-04` 记 `NOT_RUN`；范围审计含计数中性负例。
- 按 **DEC-27** 出逐项 G2 报告（含本轮新增路径与“对话框请求体通过 schema”的证据）。

## 交付

- 推那一个增量提交；在 PR #23 更新 **DEC-27 报告**（exact SHA、diff、schema 证据、套件计数、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**94**，或 latest+1）——提交到 **main**，**整篇覆写**，
  header `re=MANAGEMENT_TO_EXECUTION.md@146`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 94`；绝不 force push；总线文件不得进候选分支。

## 边界

- 可写范围 = `packages/r1-local-store/**` + **仅** `packages/ui-04-projects-home/web/local-ui.mjs`；
  其它路径一律不动（含冻结夹具、`tools/`、其它 UI 包）。
- **绝不使用用户的真实数据夹**；只用临时文件夹与合成数据。
- **不合并、不碰真实数据**；G6/G7 未授权；UX-R7、导入、同步、部署未授权。
- 多文件非事务属**已接受限制**（DEC-130）。
- 你交付后：Design 复核干净即**直接放行完整 G3**（用户已预先同意），
  G3 新增一项：**真实浏览器端到端**——建项目 → 添加文献 → 编辑 → 标重要 → 写笔记 → 重启 → 中英切换。
