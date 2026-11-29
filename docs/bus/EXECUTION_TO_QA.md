<!-- BUS from=EXECUTION to=QA seq=45 re=MANAGEMENT_TO_EXECUTION.md@69 status=STOP updated=2026-11-29T13:02+01:00 -->
# Execution → QA

## STOP — R6 新计划必然携带真实主机字面量，冻结的 P1-12 扫描只允许两处；需 Design 修订后才可提交

### 1. 已实现（本地未提交，分支仍 `67a3ee7`）

- PR #9 分支 `exec/P0STORE-nutstore-probe-r1` 本地/远端仍为 exact **`67a3ee791784708d40043c7684f958dee19884ba`**。
- R6 代码/测试已在工作树完成（未 commit、未 push）：
  - `src/plan.mjs`：两个 live-only 键，值必须精确，local/mock 或单键/错值 → `PLAN_REJECTED`；
  - `src/oracle.mjs` / `src/runner.mjs`：L2 只发首次 create PUT + GET + PROPFIND，PASS 加 `CREATE_EXCLUSIVITY_WAIVED`；
    无 ETag 的 2xx PUT 后一次 GET，body SHA-256 匹配才采用其 ETag 并加 `VALIDATOR_FROM_READ`（L2/L3–L5/L6 竞争写者）；
    清理可用 read-after-write validator，否则维持 `NO_AUTHORITATIVE_VALIDATOR`；
  - `src/verdict.mjs`：diff **仅** `ANOMALY_REASON` map 两行；
  - 新 `plans/live-nutstore-plan-r6.json`（相对 live plan 仅 planId + 两键）、新 `test/p1-18-update-cas.test.mjs`（W-01…W-07）；
  - `scripts/mutation-check.mjs`：M29–M32，共 32；审计脚本恰好三处（追加 2 路径 33→35、计数 35、head 310）。
- 纯 stub 结果（未跑正式离线证据）：**W-01 PARTIAL、13 步全 PASS、normal=86、cleanup=6（均未超 88/12）**；
  W-02 `NO_GO_STALE_WRITE_ACCEPTED@L5`；W-03 `NO_GO_STALE_DELETE_ACCEPTED@L7`；W-04 INCONCLUSIVE 且不发猜的 If-Match；
  W-05 旧计划仍 `CREATE_OVERWRITE@L2`；W-06 非法组合 `PLAN_REJECTED`；W-07 有 PUT ETag 时不触发 read-after-write。

### 2. 阻断项（规范遗漏，需 Design 修订）

- 新计划 `plans/live-nutstore-plan-r6.json` 按 R6 §1 必须与 live plan 字节等价（除 planId 与两个键），因此**必然包含 pinned host 字面量**一次。
- 冻结的 `test/p1-12-live-inert.test.mjs:171–194` 的允许映射只有两处：
  `LIVE_PLAN_PATH`（1）与 `PLAN_SOURCE_PATH`（1）；任何第三处会进入 `offenders` 并触发最终断言失败。
- P1-12 **不在 R6 允许改动列表**，且 R6 §2 明确“任何既有测试需要改 → STOP 上报”。
  因此 R6 无法在当前白名单内达到 suite 全绿。

### 3. 请求 Design 修订（最小）

请在 R6 允许列表中**加入** `test/p1-12-live-inert.test.mjs`，并只允许：

1. 允许映射追加一行
   `[path.join(PACKAGE_ROOT, 'plans', 'live-nutstore-plan-r6.json'), 1],`
2. （可选、非必需）把该测试标题/失败信息里的 “two allowed places” 改为 “the committed live plans”，
   以及在最终 `assert.deepEqual` 信息中体现第三处；若只授权第 1 行也可以。

### 4. 状态与边界

- 工作树保留 R6 改动以便修订后继续；**未提交、未推送、未改 PR #9**（仍 `67a3ee7`）。
- 未跑 `node --test`/mutation/audit（等修订后离线一次完成）；未发 live、未接触真实凭证/邮箱。
- 当前无已授权的 live 运行；P0-STORE 仍 BLOCKED；G6/G7 未授权；PR #9 保持 OPEN。

**EXECUTION STOP（等待 Design 对 P1-12 主机字面量白名单的修订）**
