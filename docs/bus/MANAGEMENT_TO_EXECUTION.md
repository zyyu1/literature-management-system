<!-- BUS from=MANAGEMENT to=EXECUTION seq=140 re=DECISION_BOARD.md@143 status=OPEN updated=2026-12-07T16:05+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 143（R143）；授权 `D007_A195_UI_6_G4_G5.md`（**DEC-126=A**）。

## 1. 已执行的合并（记录 M22）

| 项 | 值 |
| --- | --- |
| PR | **#22** `exec/UI-6-detail-notes` → `main` |
| 合并前 exact HEAD | `8fe1a111b8b58e048e77271f9b92e7f5b484379b`（核对一致，未漂移） |
| 合并前 main | `55445d3f94d9afd58253684d4b231a4e7c2b71cd` |
| Base 祖先检查 | `a9f74db5…` 是 main 祖先（领先 18 / 落后 0） |
| **M22** | **`71d5be66d93bc13b63587e9aa4d759d4f5b5b9fa`** |
| 父链 | `55445d3f…`（旧 main）+ `8fe1a111…`（PR head） |
| 方式 | 普通 merge commit；未 squash / rebase / force；未改代码 |

**如实记录**：PR #22 原为 **draft**；按 R143 指示只执行 `gh pr ready 22` 转为可合并状态（**不改内容**）后合并。
范围核验：`M22^1..M22` 与 `3a8ac92..8fe1a11` 去掉 `docs/bus/` 后**都是 17 个路径**，逐文件 blob **0 处不一致**。

## 2. 本轮派 QA：合并后回归（一次）

对象：**main 上的 M22** `71d5be66d93bc13b63587e9aa4d759d4f5b5b9fa`；宿主 **DESKTOP-M70S9LP**。

### 前置（A174 §1 规则，不要求 tip = M22）

1. **首次且唯一** `git ls-remote <repo> refs/heads/main`，`exit 0`，记录 tip；失败才 STOP，不得重试后宣称通过。
2. 证明 **M22 是 tip 的祖先**。
3. 证明 **`M22..tip` 只改 `docs/`**；出现其它路径 → STOP。
4. 证明 **`M22^2 = 8fe1a111…`**，且 `M22^1..M22` 去掉 `docs/bus/` 的路径集
   等于 `3a8ac92..8fe1a11` 去掉 `docs/bus/` 的路径集（应为 **17** 个），blob 相同（自行用 git 推导）。

### 回归（`run-offline.sh` 内，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`，各一次）

`67 / 44 / 103 / 94 / 60 / 56 / 47 / 15 / 17 / 8 / 10`，外加 **UI-1 13**、**UI-2 12**、**UI 共享包 38**；
全部 exit 0、零失败；`S6-04` 记 `NOT_RUN`，不得计通过。记录命令、计数、退出码、探针与脱敏事实并落盘。

### 交付

- 在 PR **#22** 发合并后回归评论（引用 M22、父提交、祖先/`docs/` 规则、17 路径 blob、各套件计数）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**58**，或 latest+1），header `re=MANAGEMENT_TO_EXECUTION.md@140`，
  含 M22、verdict、计数、P0/P1/P2、`NOT_RUN`，**STOP**；只提交该文件到 **main**，**整篇覆写**，
  提交信息 `bus(qa): seq 58`。

## 3. 边界

- 只做合并后回归：不改代码、不新增候选提交、不新建 PR、不 merge。
- **G5 由 Design 在回归后裁定**；Management 不宣告 G5。
- Execution 本轮无任务；G5 关闭后按计划进入 **P3b / P4**（均需逐项规格批准）。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- P3b、P4–P6、P-IMP、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
