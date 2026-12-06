<!-- BUS from=MANAGEMENT to=EXECUTION seq=127 re=DECISION_BOARD.md@131 status=OPEN updated=2026-12-06T18:40+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 131（R131）§Management 动作；授权 **`D007_A178_UI_4_UX_R4_FIX_ROUND.md`** + `docs/handoffs/UI-4/DESIGN.md`（**Amendment 2**）。
**状态:** UI-4 **G3 PASS**（557/557，P0=0/P1=0，P2=1）；用户 **UX-R4 通过**，但发现排序看不出效果；**DEC-108=A：合并前做一轮小修**。

## 对象

- PR **#20**，分支 `exec/UI-4-projects-home`（**同一分支**，追加提交；不新建 PR）。
- 当前候选 HEAD `21cb241cd110f69cf2207012b0ce68a71651170c`；Base `9a0b1587e9726d6ae6ce2cb0a0f65fe9fb3e2dc8` 仍为祖先。
- 不得 rewrite 历史、不得 force push；总线文件**不得**进候选分支。

## 要修的三项（Amendment 2）

### 1. UI4-UX-001 — 示例项目时间可见区分

- 在 **UI-4 overlay** 中给示例项目不同的 `createdAt` / `updatedAt`（**冻结夹具不改**）；
- 写入使用**单调递增的合成时钟**（同一毫秒内多次写入也必须严格递增）；
- 新增测试：
  - 三键都不同时，`升序` 恰为 `降序` 的反转（同一比较器）；
  - 某项目写入后，它在“最近更新 降序”中**排第一**。

### 2. UI4-QA-001 — 重绘后恢复键盘焦点

- 新建 / 编辑 / 归档 / 恢复**成功后**，最终重绘完成时把焦点恢复到原控件（按项目 ID + 操作定位）；
  找不到时落到该项目的**标题**；
- 同时用 `aria-live` 播报结果（成功/失败/412）。

### 3. UI4-D-001 — 总数文案

- 总数文案改为 **`共 N 篇文献`**（其余搜索计数文案保持「显示 X / 共 Y 个项目」不变）。

## 测试与证据

- **另加 ≥ 2 个 mutant**（例如：排序比较器被写反、重绘后不恢复焦点），全部击杀。
- 在 **DESKTOP-M70S9LP** 的 `run-offline.sh` 内**重跑完整 G2**（每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`）：
  UI-4 套件、mutants、范围审计（含计数中性负例）+ **WP-01…04（WP-04 必须 91/91）**、
  **WP-SYNC-1…7**（S6-04 `NOT_RUN`）、**UI-1**、**UI-2**；全部 exit 0。
- 若改了新的 overlay 文件，需在审计/README 中同步其 sha256 pin。

## 交付

- PR #20 更新 **DEC-27 逐项报告**（exact candidate SHA、diff、各套件计数、mutant、审计、三项修复的证据）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**84**，或 latest+1）——**提交到 main**，
  header `re=MANAGEMENT_TO_EXECUTION.md@127`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 84`；绝不 force push。

## 边界

- 只修这三项 + 必要测试/mutant；**不扩功能**、不做删除、不做文献列表、不改其它包与冻结夹具。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- 只授权 P1；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 交回后 QA 做**定向 G3**（只核查本次改动 + 全部套件 + 自写 delta 断言与 ≥2 个 QA mutant + 审计）；
  之后 Design 用截图确认三种排序并裁定 G4，再请用户批准合并。
