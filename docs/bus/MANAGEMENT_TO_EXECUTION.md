<!-- BUS from=MANAGEMENT to=EXECUTION seq=139 re=DECISION_BOARD.md@142 status=OPEN updated=2026-12-07T15:35+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 142（R142）§Management 动作；授权 `D007_A194_UI_6_AM2_G2_ACCEPTED.md`。
**状态:** UI-6 小修 **G2 ACCEPTED**（DEC-125=A）；Design 已在**真实 Chrome** 复核撤销与工具栏。
PR **#22** 保持 OPEN / **未合并（仍为 draft，本轮不要动它的 draft 状态）**，
exact HEAD `8fe1a111b8b58e048e77271f9b92e7f5b484379b`。

## 本轮派 QA：UI-6 定向 G3（只核查本次 6 个改动路径）

### 前置（硬性）

1. **首次且唯一** `git ls-remote <repo> refs/pull/22/head`，`exit 0` 且**必须等于**
   `8fe1a111b8b58e048e77271f9b92e7f5b484379b`；不符或失败 → STOP，不得重试后宣称通过。
2. 本地同名分支 `exec/UI-6-detail-notes`，fetch 到该 SHA，工作区干净。
3. 全部在 WSL `run-offline.sh` 内：`PREFLIGHT=PASS`、每组前 `EGRESS_PROBE=PASS`、
   `--test-concurrency=1`；Node 固定 `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`。
4. 先自行确认 `ad275a7e…8fe1a111` 的 delta 恰为 **6 个路径**；出现其它路径 → STOP。

### 必须独立核查（QA 自己的断言，不得复用 Execution 的测试文件）

针对这 6 个路径（`note-model.mjs`、`web/note-editor.mjs`、`web/note-strings.mjs`、`web/styles.css`、
`test/note-ux.test.mjs`、`scripts/mutation-check-ui6.mjs`）：

1. **`insertText` 路径与回退**：聚焦 textarea 时优先走原生可撤销插入；
   **只有返回 false** 时才回退 `setRangeText`；回退路径不得在正常可用时被触发。
2. **撤销模型**：插入 → 一次撤销 → **值与选区都恢复**；自动保存仍按 2 秒防抖触发（不得因换实现而失效）。
3. **跟随焦点的工具栏模型**：有焦点字段时显示、预览模式隐藏、**无字段获得焦点时隐藏**；
   工具栏的可读名**包含字段名**（如 `研究问题 工具栏`）。
4. **点按不丢选区**：点工具栏按钮后字段焦点与选区保持（用模型/桩验证）。
5. **手机端“更多”**：<720px 时仅显示 粗体/斜体/列表/链接，其余在“更多”内且可达。
6. 另加 **≥ 2 个 QA 自写 mutant**（例如：工具栏不跟随焦点、或回退路径在正常可用时被触发），
   必须以预期断言击杀，崩溃/超时不算。

### 套件、审计与交付

- 全部套件：UI 共享包（**38/38**）、WP-01…04（**WP-04 94/94**）、WP-SYNC-1…7、UI-1、UI-2、UI-4、UI-5；
  `S6-04` 记 `NOT_RUN`，不得计通过。
- 审计（含计数中性负例）；WP-03/Q4 字节不变；WP-04 无本切片改动。
- 在 PR **#22** 发逐项 G3（exact SHA、6 路径、上述断言、mutant、套件计数、审计、限制）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**57**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@139`，含 verdict、P0/P1/P2、`NOT_RUN`，**STOP**；
  只提交该文件到 **main**，**整篇覆写**，提交信息 `bus(qa): seq 57`；绝不 force push。

## 边界

- G3 只读：不改候选、不新增提交到 PR #22、**不把 draft 转 ready**、不 merge。
- 用户**不再**手动审查（DEC-123）；**G3 PASS 后 Design 直接裁 G4 并请用户批准合并**。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- 只授权 P3a + `extraPapers`；P3b、P4–P6、P-IMP、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 若发现 P0/P1：如实报告并 STOP，不自行修复。
