<!-- BUS from=MANAGEMENT to=EXECUTION seq=136 re=DECISION_BOARD.md@139 status=OPEN updated=2026-12-07T14:05+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 139（R139）§Management 动作；授权 `D007_A190_UI_6_AMENDMENT_1.md`（**DEC-119=A**）。
**上一轮:** Execution87 在契约预检处 STOP（WP-04 对 UI-5 的 5 篇演示文献返回 403），**处理正确**；这是规格缺口，不是候选缺陷。

## 对象（同一分支继续）

- 分支 `exec/UI-6-detail-notes`（**从 `3a8ac92` 起**，Base `a9f74db5…` 仍为祖先）；同一 PR。
- 规格：`docs/handoffs/UI-6/DESIGN.md` + **Amendment 1**（`D007_A190`）。

## 本轮改动：WP-04 增加 `extraPapers`（只增不改）

1. WP-04 新增 **`extraPapers`** 选项（**仅合成数据**）：
   - 用**现有校验规则**处理；**不得与冻结文献重名**；初始状态为 **`NO_NOTE`**。
   - **不传该选项时**，响应、错误与计数必须与现在**逐字节一致**。
   - WP-04 原有 **91 项测试语义不变**；**WP-SYNC-3/7、UI-1、UI-2 必须继续通过**。
2. UI-4 应用把 `docs/handoffs/UI-5/fixtures/ui05.v1.json` 里的演示文献作为 `extraPapers` 传入。
3. 其余全部按 **UI-6 规格**（详情页五个字段、工具栏/快捷键、安全预览、自动保存、412 对照、导出、离开保护、列表标题链接、去掉 `▶`）。

## 测试与证据

- **U6-01 增加三项**：
  1. 演示文献（`XLIST*`）的笔记**创建与读取**成功；
  2. **冲突与非法值被拒**（重名、非法字段、非合成输入）；
  3. **默认行为不变**（不传 `extraPapers` 时响应/错误/计数与现状一致）。
- 再加 **1 个 mutant**（例如：默认行为被 `extraPapers` 影响、或非法演示输入被接受）并击杀。
- 审计：只允许 **WP-04 `src/` 的新增代码**与 **WP-04 新测试**；其余路径逐字节不变。
- **若发现任何测试固定了 WP-04 的 blob → STOP 上报**（不要自行改 pin）。
- 全部在 **DESKTOP-M70S9LP** 的 `run-offline.sh` 内，`EGRESS_PROBE=PASS`、`--test-concurrency=1`；
  全部套件各一次（WP-01…04 其中 **WP-04 必须 91/91**、WP-SYNC-1…7、UI-1、UI-2、UI-4、UI-5）。
- 按 **DEC-27** 出逐项 G2 报告。

## 交付

- 在 PR 发逐项 G2（exact SHA、diff、U6-01…08、新增三项、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**88**，或 latest+1）——提交到 **main**，**整篇覆写**（不要累加历史段落），
  header `re=MANAGEMENT_TO_EXECUTION.md@136`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 88`；绝不 force push；总线文件不得进候选分支。

## 边界

- 只授权 **P3a** + 本 Amendment（`extraPapers` 仅合成数据）；P3b、P4–P6、P-IMP、G6/G7 未授权；A70/A71 暂停。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- PR #2/#4 不动；PR #9 保持 OPEN。
- 若再遇到契约缺口：**STOP 上报**，不要自行扩接口。
