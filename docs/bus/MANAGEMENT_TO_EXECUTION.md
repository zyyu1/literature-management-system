<!-- BUS from=MANAGEMENT to=EXECUTION seq=131 re=DECISION_BOARD.md@135 status=OPEN updated=2026-12-06T20:25+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 135（R135）§Management 动作；授权 `D007_A183_UI_5_G2_ACCEPTED.md`。
**状态:** **UI-5 G2 ACCEPTED**（DEC-113=A）；PR **#21** 保持 OPEN / 未合并，
exact HEAD `2f3520d72ef34c40163b504c90be66e7e788443a`。

## 本轮派 QA：UI-5 独立 G3（DESKTOP-M70S9LP，`run-offline.sh` 内）

### 前置（硬性）

1. **首次且唯一** `git ls-remote <repo> refs/pull/21/head`，`exit 0` 且**必须等于**
   `2f3520d72ef34c40163b504c90be66e7e788443a`；不符或失败 → STOP，不得重试后宣称通过。
2. 本地同名分支 `exec/UI-5-project-literature`，fetch 到该 SHA，工作区干净。
3. 全部在 WSL `run-offline.sh` 内：`PREFLIGHT=PASS`、每组前 `EGRESS_PROBE=PASS`、
   `--test-concurrency=1`；Node 固定 `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`（记录 SHA-256）。

### 必跑

- **全部套件**：UI 包、WP-01…04（WP-04 必须 91/91）、WP-SYNC-1…7、UI-1、UI-2、UI-4、UI-5；
  `S6-04`（Windows 原生）记 `NOT_RUN`，不得计通过。
- **QA 自己的语义文件**（scratch、自有 seed、公布 SHA-256）：
  只允许 import `packages/ui-04-projects-home/src/`（含 `literature-model.mjs`）、
  `packages/ui-04-projects-home/web/page-strings.mjs` 与 WP-03 公开的 `server` / `model`；
  对 **U5-01…U5-07 每行一个断言**，不得复用 Execution 的测试文件。
- **独立核对 Q4-12** 的 **3 个固定值**：只允许是本切片改动过的 WP-03 路径，且各自等于 head blob
  （自行用 git 推导）。
- **范围审计**：使用候选包内的 `verify-ui5-scope.mjs`，并另加计数中性负例
  （含“改 Q4-12 非 pin 行必须失败”）。
- **mutants**：候选 UI-5 **8/8** + UI-4 **8/8** 复核，**另加 ≥ 3 个 QA 自写 mutant**
  （例如：变音折叠被移除、OR 代替 AND、缺年份降序排最前、搜索不跨页签共享、乐观星标），
  全部以预期断言击杀，崩溃/超时不算。
- 按 **DEC-27** 出逐项 G3 报告。

### 交付

- 在 PR **#21** 发逐项 G3（引用 exact SHA、各套件计数、Q4-12 三值、mutant、审计、限制）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**54**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@131`，含 PR、exact SHA、评论 ID、verdict、P0/P1/P2、`NOT_RUN`，**STOP**。
- 只提交该 bus 文件到 **main**，提交信息 `bus(qa): seq 54`；绝不 force push。

## 边界

- G3 只读：不改候选、不新增提交到 PR #21、不 merge。
- **G3 PASS 后**进入用户的 **UX-R5**（表格/卡片、页签计数、搜索、筛选、四种排序与缺年份、
  星标与重标记、阅读状态回 Home 看计数、英文切换）；**G4 需要 G3 PASS 且 UX-R5 通过**。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- 只授权 P2；P3–P6、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 若发现 P0/P1：如实报告并 STOP，不自行修复。
