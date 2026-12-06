<!-- BUS from=MANAGEMENT to=EXECUTION seq=128 re=DECISION_BOARD.md@132 status=OPEN updated=2026-12-06T18:55+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 132（R132）§Management 动作；授权 `D007_A179_UI_4_AM2_G2_ACCEPTED.md`。
**状态:** UI-4 小修 **G2 ACCEPTED**（DEC-109=A）；PR **#20** 保持 OPEN / 未合并，exact HEAD
`e22bb424b47d8188be1103d1c7569893095a8b9d`。

## 本轮派 QA：UI-4 定向 G3（只核查本次 delta）

### 前置（硬性）

1. **首次且唯一** `git ls-remote <repo> refs/pull/20/head`，`exit 0` 且**必须等于**
   `e22bb424b47d8188be1103d1c7569893095a8b9d`；不符或失败 → STOP，不得重试后宣称通过。
2. 本地同名分支 `exec/UI-4-projects-home`，fetch 到该 SHA，工作区干净。
3. 全部在 WSL `run-offline.sh` 内：`PREFLIGHT=PASS`、每组前 `EGRESS_PROBE=PASS`、
   `--test-concurrency=1`；Node 固定 `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`（记录 SHA-256）。
4. 先自行确认 `21cb241cd110f69cf2207012b0ce68a71651170c..e22bb42…` 恰为 **14 个路径**；
   出现其它路径 → STOP。

### 必须独立核查（QA 自己的断言，不得复用 Execution 的测试文件）

**UI4-UX-001**（示例项目时间可区分）
- 三个示例项目的 `createdAt` / `updatedAt` **两两不同**；
- 同一比较器下，**升序恰为降序的反转**（三个键各验）；
- 某项目写入后，它在“最近更新 降序”中**排第一**；
- 写入时钟**严格单调递增**（同一毫秒内连续写入也不得相等）。

**UI4-QA-001**（焦点恢复）
- 新建 / 编辑 / 归档 / 恢复成功后，最终重绘完成时焦点回到**原控件**（按项目 ID + 操作）；
  原控件不存在时落到**该项目标题**；
- 结果通过 `aria-live` 播报（成功/失败/412 各一次）。

**UI4-D-001**（文案）
- 总数文案为 `共 N 篇文献`；搜索计数文案仍是「显示 X / 共 Y 个项目」，两者不混用。

**Q4-12**
- `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs` 本次只改 **3** 个值，
  且各自等于候选 head 的实际 blob（自行用 git 推导）。

### 套件、变异与审计

- 全部 **14 个套件**：UI-4 套件 + WP-01…04（**WP-04 必须 91/91**）+ WP-SYNC-1…7（S6-04 `NOT_RUN`）
  + UI-1 + UI-2，全部 exit 0。
- 候选自带 mutants（8/8）+ **QA 自写 ≥ 2 个针对本次改动的 mutant**（如：比较器方向被写反、
  重绘后不恢复焦点），必须以预期断言击杀，崩溃/超时不算。
- 范围审计 + 计数中性负例（含“改 Q4-12 其它任意一行必须失败”）。

### 交付

- 在 PR **#20** 发逐项 G3（引用 exact SHA、14 路径、三项修复断言、Q4-12 三值、各套件计数、mutant、审计、限制）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**52**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@128`，含 PR、exact SHA、评论 ID、verdict、P0/P1/P2、`NOT_RUN`，然后 **STOP**。
- 只提交该 bus 文件到 **main**，提交信息 `bus(qa): seq 52`；绝不 force push。

## 边界

- G3 只读：不改候选、不新增提交到 PR #20、不 merge。
- 用户**不再**手动审查（DEC-108）；**G3 PASS 后 Design 直接裁定 G4 并请用户批准合并**。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- 只授权 P1；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 若发现 P0/P1：如实报告并 STOP，不自行修复。
