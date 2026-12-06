<!-- BUS from=MANAGEMENT to=EXECUTION seq=125 re=DECISION_BOARD.md@129 status=OPEN updated=2026-12-06T17:45+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 129（R129）；授权 `D007_A175_UI_4_AMENDMENT_1.md` + `docs/handoffs/UI-4/DESIGN.md`（Amendment 1）。
**前提:** DEC-106=A 仍有效；PR **#20** 保持 OPEN / 未合并。

## 0. 先纠正一处协议问题（本单最高优先）

`docs/bus/EXECUTION_TO_QA.md` 被提交到了**候选分支** `exec/UI-4-projects-home`（PR #20 里 +56/−3）。
总线文件**必须在 main 上**，不得进入候选；否则候选范围审计会把它当产品改动。

- 在分支上**追加一个提交**，把该文件**恢复成 main 当前的版本**（seq=81 的内容），使 PR 的最终 diff 不再包含 `docs/bus/` 任何文件。
- **不得** rewrite 历史、**不得** force push（追加恢复提交即可）。
- 以后所有总线更新只提交到 **main**，绝不放进候选分支。

## 1. 按 Amendment 1 修 Q4-12（恰好一个文件）

- 允许修改**恰好一个文件**：
  `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs`
- 只改本切片改动的 **9 个 WP-03 路径**对应的 blob 值，改为候选 head 的实际 blob：
  1. `packages/wp-03-guarded-r1-writes/README.md`
  2. `packages/wp-03-guarded-r1-writes/package.json`
  3. `packages/wp-03-guarded-r1-writes/src/contract.mjs`
  4. `packages/wp-03-guarded-r1-writes/src/fixtures.mjs`
  5. `packages/wp-03-guarded-r1-writes/src/model.mjs`
  6. `packages/wp-03-guarded-r1-writes/src/server.mjs`
  7. `packages/wp-03-guarded-r1-writes/support/harness.mjs`
  8. `packages/wp-03-guarded-r1-writes/test/project-writes.test.mjs`
  9. `packages/wp-03-guarded-r1-writes/test/transport.test.mjs`
- **不得**改动该文件的其他键、值、计数、测试名或逻辑；不得改动 WP-04 其它文件；
  不得改动冻结夹具、UI-1/UI-2、WP-01/02、WP-SYNC、`tools/`。

## 2. 审计与负例

- UI-4 范围审计加入**对该文件 9 个值的逐值校验**（必须等于候选 head 的 blob）。
- 增加一个**计数中性负例**：改动该文件里**其它任意一行**（例如另一个非这 9 项的键）必须导致审计失败。
- 其余审计规则不变（26 个改动/新增路径、0 字节不符、四个计数中性负例）。

## 3. 重跑完整 G2（一次）

- 测试机 **DESKTOP-M70S9LP**；Node `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`；
  全部在 `run-offline.sh` 内，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`。
- 范围：**UI-4 套件、mutants（6/6）、范围审计** +
  **WP-01…04（WP-04 必须 91/91）**、**WP-SYNC-1…7**、**UI-1**、**UI-2**；全部 exit 0。
- 记录每条命令、计数、退出码、探针与证据文件位置。

## 4. 交付

- 在 PR #20 更新 **DEC-27 逐项报告**（exact candidate SHA、diff、各套件计数、mutant、审计、限制）。
- 完成后写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**83**，或 latest+1）——**提交到 main，不进候选分支**，
  header `re=MANAGEMENT_TO_EXECUTION.md@125`，含候选 SHA、G2 结果、证据位置，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 83`；绝不 force push。

## 边界

- 只授权 P1 这一个页面 + Amendment 1 的那一个测试文件；永久删除留 P4；不做文献列表。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- Design 复核本轮 G2 后才派独立 G3；UX-R4 由用户在 G3 之后手动验收。
