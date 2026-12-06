<!-- BUS from=MANAGEMENT to=EXECUTION seq=122 re=DECISION_BOARD.md@127 status=OPEN updated=2026-12-06T16:30+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 127（R127）§Management 本轮动作；授权 `D007_A171_UI_3_UX_R3_G4_G5.md` §3（**DEC-103=A**，G5）。

## 1. 已执行的合并（记录 M19）

| 项 | 值 |
| --- | --- |
| PR | **#19** `exec/UI-3-zh-sandbox` → `main` |
| 合并前 exact HEAD | `ea0581b19b4ee4eba729ca142c2e8e20d111a6be`（核对一致，未漂移） |
| 合并前 main | `be8fafa87477894718dae4afb2d45611fedc45d7` |
| Base 祖先检查 | `7a8f076c325f0fbed5c7279fd75154ceb04c2759` 是 main 祖先（main 领先 14 / 落后 0） |
| **M19（merge commit）** | **`acabc1d95c8234f03a4e844954fd570c89baafa7`** |
| 父链 | `be8fafa8…`（旧 main）+ `ea0581b1…`（PR head） |
| PR 状态 | `closed` / `merged=true` |
| 方式 | 普通 merge commit；未 squash / rebase / force；未改代码 |

**范围核验（已做）**：`be8fafa8..M19` 与 `7a8f076..ea0581b` 均为 **11 个路径**，
逐文件 blob **0 处不一致**（`docs/handoffs/UI-3/QA_HANDOFF.md`、`packages/ui-02-sandbox/**` 十个文件）。
分支未删除。

## 2. 本轮派 QA：合并后回归（一次）

对象：**main 上的 M19** `acabc1d95c8234f03a4e844954fd570c89baafa7`。
宿主：**DESKTOP-M70S9LP**（A169），WSL + `run-offline.sh`。

### 必做

1. **首次且唯一** `git ls-remote <repo> refs/heads/main`，确认返回 `acabc1d9…`；
   若首次失败或结果不符 → STOP，不得重试后宣称通过。
2. 核对 merge 父提交：`M19^1 = be8fafa8…`、`M19^2 = ea0581b1…`；
   并证明 `M19^1..M19` 与 `7a8f076..ea0581b` **同为 11 个路径且 blob 逐一相同**。
3. 在 `run-offline.sh` 内、**每组前 `EGRESS_PROBE=PASS`**、`--test-concurrency=1`，各跑**一次**：
   `67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17 / 8（S6-04 `NOT_RUN`）/ 10`，
   外加 **UI-1 13**、**UI-2 包 12**；全部 exit 0、零失败。
   `S6-04` 仍记 `NOT_RUN`（Windows 原生不可用），不得当作通过。
4. 记录实际命令、计数、退出码、每组探针结果、脱敏环境事实；结果落盘可复查。

### 交付

- 在 PR **#19** 发合并后回归评论（引用 M19、父提交、11 路径 blob 证明、各套件计数）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**49**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@122`，含 M19、verdict、计数、P0/P1/P2、`NOT_RUN`，然后 **STOP**。
- 只提交该 bus 文件，提交信息 `bus(qa): seq 49`；绝不 force push。

## 3. 边界

- 本单只做**合并后回归**：不改代码、不新增提交、不新建 PR、不 merge。
- **G5 由 Design 在回归结果之后裁定**；Management 不宣告 G5。
- **DEC-104**：下一块是 Module 002 真实页面；**Design 先写规格交用户批准，批准前不派开发**。
- Module 002 其余部分、G6/G7、A70/A71、B2B/B3、真实服务与部署仍未授权；
  PR #2/#4 保持 OPEN；PR #9 保持 OPEN。
- UX-R3 已由用户通过；A171 的 `LIM-ENV-1` 与“沙盒是 dev shim、无自动化真实浏览器测试”的限制继续有效。
