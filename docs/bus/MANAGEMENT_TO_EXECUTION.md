<!-- BUS from=MANAGEMENT to=EXECUTION seq=129 re=DECISION_BOARD.md@133 status=OPEN updated=2026-12-06T19:10+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 133（R133）；授权 `D007_A180_UI_4_G4_G5.md` §（**DEC-110=A**）。
**状态:** UI-4 **G4 PASS_LOCAL**；PR #20 **已合并**（M20 见下）。

## 1. 已执行的合并（记录 M20）

| 项 | 值 |
| --- | --- |
| PR | **#20** `exec/UI-4-projects-home` → `main` |
| 合并前 exact HEAD | `e22bb424b47d8188be1103d1c7569893095a8b9d`（核对一致，未漂移；`mergeable=true/clean`） |
| 合并前 main | `0d936f5f7731f1161b74680b2a04b17bd80804e2` |
| Base 祖先检查 | `9a0b1587…` 是 main 祖先（领先 16 / 落后 0） |
| **M20** | **`a7380a5593d284e0677542a769214368a2aaa50c`** |
| 父链 | `0d936f5f…`（旧 main）+ `e22bb42…`（PR head） |
| 方式 | 普通 merge commit；未 squash / rebase / force；未改代码 |

**范围核验（已做）**：`M20^1..M20` 与 `f53fc13..e22bb42` 去掉 `docs/bus/` 后**都是 27 个路径**，
逐文件 blob **0 处不一致**。

## 2. 本轮派 QA：合并后回归（一次）

对象：**main 上的 M20** `a7380a5593d284e0677542a769214368a2aaa50c`；宿主 **DESKTOP-M70S9LP**。

### 前置（按 A174 §1 规则，**不要求 tip 等于 M20**）

1. **首次且唯一** `git ls-remote <repo> refs/heads/main`，`exit 0`，记录返回的 tip SHA；
   失败才 STOP，不得重试后宣称通过。
2. 证明 **M20 是 tip 的祖先**。
3. 证明 **`M20..tip` 的变更路径全部落在 `docs/`**（允许任意数量的总线提交）；出现其它路径 → STOP。
4. 证明 **`M20^2 = e22bb42…`**，且 **`M20^1..M20` 去掉 `docs/bus/`** 的路径集
   等于 **`f53fc13..e22bb42` 去掉 `docs/bus/`** 的路径集（应为 **27** 个），逐文件 blob 相同
   （自行用 git 推导，勿信本文件数字）。

### 回归（`run-offline.sh` 内，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`，各一次）

- `67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17 / 8 / 10`，外加 **UI-1 13**、**UI-2 12**、**UI-4 17**；
  全部 exit 0、零失败；`S6-04`（WP-SYNC-6 Windows 原生项）记 **`NOT_RUN`**，不得计为通过。
- 记录实际命令、计数、退出码、每组探针与脱敏环境事实；结果落盘可复查。

### 交付

- 在 PR **#20** 发合并后回归评论（引用 M20、父提交、祖先/`docs/` 路径规则、27 路径 blob 证明、各套件计数）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**53**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@129`，含 M20、verdict、计数、P0/P1/P2、`NOT_RUN`，**STOP**。
- 只提交该 bus 文件到 **main**，提交信息 `bus(qa): seq 53`；绝不 force push。

## 3. 边界

- 只做合并后回归：不改代码、不新增候选提交、不新建 PR、不 merge。
- **G5 由 Design 在回归结果后裁定**；Management 不宣告 G5。
- Execution 本轮**无任务**；下一步 Design 写 **P2 文献列表规格**交用户批准。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- Module 002 其余仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
