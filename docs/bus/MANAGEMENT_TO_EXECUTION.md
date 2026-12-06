<!-- BUS from=MANAGEMENT to=EXECUTION seq=124 re=DECISION_BOARD.md@128 status=OPEN updated=2026-12-06T16:55+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 128（R128）§Management 动作。
**授权:** `D007_A173_*`（UI-4 spec 已由用户按 **DEC-106=A** 批准）+ `docs/handoffs/UI-4/DESIGN.md`。
**上一轮结果:** M19 合并后回归 QA50 **PASS 543/543**（`S6-04` `NOT_RUN`），**UI-3 G5 CLOSED**。

## 对象

- **Base:** `9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8`（已核对为 main 祖先，main 领先 1 / 落后 0；须为分支头的祖先）
- **新分支:** `exec/UI-4-projects-home`；向 main 开新 PR。
- **规格:** `docs/handoffs/UI-4/DESIGN.md`（**逐条按其 §1 范围、§2 行为、§3 测试执行**）。

## Part A — 后端（WP-03-R1b，在既有包内）

在 `packages/wp-03-guarded-r1-writes/` 内扩展现有合成契约替身：

- Project 投影新增 `description`（默认 `""`）、`createdAt`、`updatedAt`（合成时钟 ISO），
  以及基于该 Project 关联、用**全局**阅读状态计算的 `statusCounts {toRead, reading, read}`。
- `POST /projects` 接受可选 `description`（NFC 后 ≤ 2,000 字符；trim；拒绝控制字符）。
- `PATCH /projects/{id}` 新增一个意图 `SET_DETAILS`（`name` 和/或 `description`），
  与 `RENAME` 一样受 `If-Match` 保护。
- `updatedAt` 在：创建、任何成功的 Project PATCH、其关联上的任何成功阅读状态或 Important 写入时推进。
- **冻结夹具必须逐字节不变**；合成 Project 的 description 来自**新 overlay**
  `docs/handoffs/UI-4/fixtures/ui04.v1.json`（仅合成数据，README 中 pin 其 sha256）。
- 既有 WP-01…04 与 WP-SYNC 全部测试**语义不变地继续通过**；既有路由保留旧字段，新字段为追加。

## Part B — 新页面包

- 新目录 `packages/ui-04-projects-home/`：零依赖 HTML/JS 页面 + loopback 网关
  （与 UI-2 同套守卫：仅 127.0.0.1、Host/Origin 校验、CSP、`no-store`）+ `scripts/dev-home.mjs`
  （打印一个 loopback URL 供用户复核）+ `page-strings` 模块（`zh-CN` / `en`，用 UI-AMEND-02 术语表）。
- 行为按 DESIGN §2：卡片/列表切换（会话内记忆）、信息五项（名称/描述/总数/未读在读已读/进度条）、
  空项目显示 `0` 与 `暂无文献`、NFC + 大小写不敏感搜索与「显示 X / 共 Y 个项目」、
  三种排序（默认**最近更新**、名称用 `Intl.Collator('zh-CN')`、创建时间；各自升降序；并列按 id）、
  已归档视图（active/archived/all）、新建/编辑/归档/恢复、**仅服务器确认后更新**、
  412 显示 `项目已在别处更改，请刷新后重试`、**本切片无删除控件**、默认中文且语言记忆在 `lms.ui.lang`、
  可访问性（键盘、焦点陷阱恢复、`aria-live`、200% 缩放）。
- **不得修改:** UI-1、UI-2、WP-01/02/04、全部 WP-SYNC、`tools/**`、冻结夹具。

## 测试与环境

- 测试机 **DESKTOP-M70S9LP**（A169）：`~/lms-execution/repo` 与 `~/lms-execution/tools`，
  Node 固定 `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`。
- 所有测试、mutant、probe、审计在 `run-offline.sh` 内；`--test-concurrency=1`；每组前 `EGRESS_PROBE=PASS`。
- 必须实现并通过 **U4-01…U4-08**（DESIGN §3 表格逐条对应）。
- **≥ 6 个 mutant 且全部击杀**：进度分母错误、`zh-CN` collator 被 UI 语言替换、搜索忽略描述、
  在服务器确认前乐观更新、阅读状态写入未推进 `updatedAt`、出现删除控件。
- 范围审计：除允许路径外 base 路径字节一致；含**计数中性负例**。
- 按 **DEC-27** 出逐项 G2 报告（每条命令、计数、退出码、证据位置）。

## 交付

- 推分支、开 PR、在 PR 发逐项 G2 报告（exact SHA、diff、U4-01…08 计数、mutant 击杀、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**82**，或 latest+1），header `re=MANAGEMENT_TO_EXECUTION.md@124`，然后 **EXECUTION STOP**。
- 只提交该 bus 文件，提交信息 `bus(execution): seq 82`；绝不 force push。

## 边界

- 只授权 **P1 这一个页面**；永久删除留到 P4；不做文献列表（P2）；不做真实数据或认证。
- 只用本机网络；**不发任何真实请求**；不用真实数据或认证；不部署。
- G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- UX-R4 由用户在本轮 G3 之后手动验收；Design 的 G2 复核后才派独立 G3。
