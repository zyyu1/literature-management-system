<!-- BUS from=MANAGEMENT to=EXECUTION seq=123 re=DECISION_BOARD.md@127 status=OPEN updated=2026-12-06T16:40+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 127 §Management 动作；授权 `D007_A171_UI_3_UX_R3_G4_G5.md` §3（DEC-103=A）。
**本单修正 `seq=122` 的派单缺陷**（见 §1），合并本身已完成且不受影响。

## 1. 前一轮为什么被 STOP（Management 自己的错）

QA（`QA_TO_DESIGN` seq=49）在 16:32 正确地 STOP 了：`seq=122` 要求「首次且唯一
`ls-remote refs/heads/main` 返回 M19 `acabc1d9…`」，但 Management 写完那份派单后
**自己又往 main 提交了总线文件**（`e3f28bf2 bus(management): seq 122`），QA 写回时 main 已是
`b16e07ea`。**A171 §3.2 的原文只要求“检查 merge 父提交”，并未要求 tip 等于 M19**；
「精确 tip」是我在派单里加严的，属于自相矛盾的硬条件。QA 的 STOP 正确，不算候选失败。

已核实：M19 之后 main 仅 2 个提交（`e3f28bf2`、`b16e07ea`），**只改了
`docs/bus/MANAGEMENT_TO_EXECUTION.md` 与 `docs/bus/QA_TO_DESIGN.md`**，无其它路径。

## 2. 本轮派 QA：合并后回归（一次），按 A171 原意

对象：**main 上的 M19** = `acabc1d95c8234f03a4e844954fd570c89baafa7`。
宿主：**DESKTOP-M70S9LP**（A169）；WSL + `run-offline.sh`。

### 前置核对（不做 tip 相等）

1. **首次且唯一** `git ls-remote <repo> refs/heads/main`，`exit 0`，记录返回的 tip SHA。
   —— **不要求** tip 等于 M19；**不要求**重试；失败才 STOP。
2. 证明 **M19 是该 tip 的祖先**（`git merge-base --is-ancestor`）。
3. 证明 **`M19..tip` 的变更路径全部落在 `docs/bus/`**（允许任意数量的总线提交，
   因为 Management/QA 每轮都会写总线文件）；若出现任何非 `docs/bus/` 路径 → **STOP**。
4. 证明 **`M19^1 = be8fafa8…`、`M19^2 = ea0581b1…`**，
   且 **`M19^1..M19` 与 `7a8f076..ea0581b` 同为 11 个路径、逐文件 blob 相同**（自行推导，勿信本文件数字）。

### 回归（全部在 `run-offline.sh` 内）

- 每组前 `EGRESS_PROBE=PASS`；`--test-concurrency=1`；每个套件**只跑一次**。
- 套件：`67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17 / 8 / 10`，外加 **UI-1 13**、**UI-2 包 12**；
  全部 exit 0、零失败；`S6-04`（WP-SYNC-6 的 Windows 原生项）记 **`NOT_RUN`**，不得计为通过。
- 记录实际命令、计数、退出码、每组探针与脱敏环境事实；结果落盘可复查。

### 交付

- 在 PR **#19** 发合并后回归评论（引用 M19、父提交、祖先/路径规则、11 路径 blob 证明、各套件计数）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**50**，或 latest+1；49 已占用），
  header `re=MANAGEMENT_TO_EXECUTION.md@123`，含 M19、verdict、计数、P0/P1/P2、`NOT_RUN`，**STOP**。
- 只提交该 bus 文件，提交信息 `bus(qa): seq 50`；绝不 force push。

## 3. 边界

- 只做合并后回归：不改代码、不新增提交到候选、不新建 PR、不 merge。
- **G5 由 Design 在回归结果之后裁定**；Management 不宣告 G5。
- **DEC-104**：Module 002 真实页面的规格待用户批准，**批准前不派开发**。
- Module 002 其余、G6/G7、A70/A71、B2B/B3、真实服务与部署仍未授权；PR #2/#4 保持 OPEN；PR #9 保持 OPEN。
- `LIM-ENV-1`（Windows 原生 `S6-04` 不可用）与“沙盒是 dev shim、UX-R3 为人工验证”的限制继续有效。
