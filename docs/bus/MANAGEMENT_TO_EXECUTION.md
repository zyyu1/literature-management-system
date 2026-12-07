<!-- BUS from=MANAGEMENT to=EXECUTION seq=143 re=DECISION_BOARD.md@146 status=OPEN updated=2026-12-07T17:35+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 146（R146）§Management 动作；
授权 `D007_A200_R1_G2_REVIEW_AM2.md`（**DEC-129=A** 先修两处措辞；**DEC-130=A** 用户接受“多文件操作非事务”的限制）。

**状态:** R1-LOCAL G2 已复核（**596/596**）；Design 用临时数据夹实际运行过：重启后数据保留、锁生效、
`lms check` 正常、**日志不含任何内容**。PR **#23** 保持 OPEN / **仍为 draft（本轮不要动它）**，
当前候选 `197c685576829dc47b5ad2340797a801126c1464`。

## 对象（同一分支追加一个提交）

- 分支 `exec/R1-local`（Base `8ce67aa7…` 与 dispatch start `2007dfa` 均为祖先）；同一 PR #23。
- 规格：`docs/handoffs/R1-LOCAL/DESIGN.md` + **Amendment 2**。

## 只改两处措辞

### R1-UX-001 — 本机模式的首页副标题

- **R1（local）模式**下，首页副标题改为 **“整理你的研究项目”** / **“Organize your research projects”**；
- **不得再出现“合成”**字样（副标题里）。

### R1-UX-002 — 详情页来源按 `libraryType` 显示

- 详情页右栏的来源字段：
  - `libraryType: "local"` → **“手动录入”** / **“Entered manually”**；
  - Zotero 文献仍显示 **“来自 Zotero”**。
- 不得改变其它字段或布局。

## 测试与证据

- **每项各一个测试**；中英字符串**保持一致**（zh-CN / en 键集与值对应）。
- 加 **1 个 mutant**（例如：local 模式仍显示“合成”，或 local 来源写成“来自 Zotero”）并击杀。
- 在 **DESKTOP-M70S9LP** 的 `run-offline.sh` 内**重跑完整 G2**（每组前 `EGRESS_PROBE=PASS`、
  `--test-concurrency=1`）：全部套件（含 R1 12 项、WP-01…04、WP-SYNC-1…7、UI-1、UI-2、共享 UI 38），
  全部 exit 0；`S6-04` 记 `NOT_RUN`。
- 范围审计：仅允许路径；**Q4-12 仍只允许那一个授权 pin 值**；`WP-03` 不得新增文件；含计数中性负例。
- 按 **DEC-27** 出逐项 G2 报告。

## 交付

- 推那一个增量提交；在 PR #23 更新 **DEC-27 报告**（exact SHA、diff、两处措辞的证据、套件计数、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**92**，或 latest+1）——提交到 **main**，**整篇覆写**，
  header `re=MANAGEMENT_TO_EXECUTION.md@143`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 92`；绝不 force push；总线文件不得进候选分支。

## 边界

- 只改这两处措辞 + 必要测试/mutant；**不改存储语义**、不改其它包、不碰冻结夹具与 `tools/`。
- **绝不使用用户的真实数据夹**（`E:\learning\lms-data`）：只用临时文件夹与合成数据。
- **G6/G7 未授权**；**合并 ≠ 上线**，首次真实数据启动仍需用户另行批准。
- P3b、P4–P6、P-IMP、R2 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- Design 复核后放行 QA 做**完整 G3**（届时会重新核对 crash/lock/privacy/backup/CAS 与 narrow pin 规则）。
