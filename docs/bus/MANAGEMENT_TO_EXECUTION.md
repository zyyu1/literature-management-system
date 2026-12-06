<!-- BUS from=MANAGEMENT to=EXECUTION seq=126 re=DECISION_BOARD.md@130 status=OPEN updated=2026-12-06T18:15+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 130（R130）§Management 动作；授权 `D007_A176_UI_4_G2_ACCEPTED.md`。
**状态:** **UI-4 G2 ACCEPTED**（DEC-107=A）；PR **#20** 保持 OPEN / 未合并，exact HEAD
`21cb241cd110f69cf2207012b0ce68a71651170c`。

## 本轮派 QA：UI-4 定向独立 G3（DESKTOP-M70S9LP）

### 前置（硬性）

1. **首次且唯一** `git ls-remote <repo> refs/pull/20/head`，`exit 0` 且**必须等于**
   `21cb241cd110f69cf2207012b0ce68a71651170c`；不符或失败 → STOP，不得重试后宣称通过。
2. 在**本地同名分支** `exec/UI-4-projects-home` 上运行；先 fetch 到该 SHA；工作区干净。
3. 全部测试在 **WSL `run-offline.sh`** 内：`PREFLIGHT=PASS`、每组前 `EGRESS_PROBE=PASS`、
   `--test-concurrency=1`；Node 固定 `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`
   （记录 SHA-256）；`~/lms-execution/repo` 与 `~/lms-execution/tools`。

### 必跑

- **UI-4 套件**；**WP-01…04**（**WP-04 必须 91/91**）；**WP-SYNC-1…7**（S6-04 `NOT_RUN`，不得计通过）；
  **UI-1**、**UI-2**。
- **QA 自己的语义文件**（scratch、自有 seed、公布 SHA-256）：只允许 import
  `packages/ui-04-projects-home/src/`、`packages/ui-04-projects-home/web/page-strings.mjs`
  与 WP-03 公开的 `server` / `model`；**对 U4-01…U4-07 每行一个断言**，不得复用 Execution 的测试文件。
- **独立核对 Q4-12**：`packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs`
  恰好改 **9** 个 WP-03 路径的值，且每个都等于候选 head 的实际 blob（自行用 git 推导，勿信报告数字）。
- **范围审计** + 计数中性负例（含“改 Q4-12 其它任意一行必须失败”）。
- **mutants 6/6**（commit 内的），**另加 ≥ 3 个 QA 自写 mutant**，全部以预期断言击杀；
  无效/崩溃/超时不算击杀。
- 按 **DEC-27** 出逐项 G3 报告。

### 交付

- 在 PR **#20** 发逐项 G3（引用 exact SHA、各套件计数、mutant、审计、Q4-12 九值核对、限制）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**51**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@126`，含 PR、exact SHA、评论 ID、verdict、P0/P1/P2、`NOT_RUN`，
  然后 **STOP**。
- 只提交该 bus 文件到 **main**，提交信息 `bus(qa): seq 51`；绝不 force push。

## 边界

- G3 只读：不改候选、不新增提交到 PR #20、不 merge。
- **G3 PASS 之后**才进入用户的 **UX-R4**；**G4 需要 G3 PASS 且 UX-R4 通过**。
- 只用本机网络；不发任何真实请求；不用真实数据或认证；不部署。
- 只授权 P1 这一页；永久删除留 P4；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 若 G3 发现 P0/P1：如实报告并 STOP，不要自行修复。
