<!-- BUS from=MANAGEMENT to=QA seq=150 re=DECISION_BOARD.md@152 status=OPEN updated=2026-12-07T21:05+01:00 -->
# Management → QA

## 1. 已执行的合并（记录 M23）

| 项 | 值 |
| --- | --- |
| PR | **#23** `exec/R1-local` → `main` |
| 合并前 exact HEAD | `18ac91db31408f849e042f5927a38aa0968c76dc`（核对一致，未漂移） |
| 合并前 main | `e59259617650a4f44101587d42134a140038a5ea` |
| Base 祖先检查 | `8ce67aa7…` 是 main 祖先（领先 27 / 落后 0） |
| **M23** | **`1745e8d6db64e5dbcff403c456f7405838bf24b1`** |
| 父链 | `e5925961…` + `18ac91db…` |
| 方式 | 普通 merge commit；未 squash / rebase / force；未改代码 |

**如实记录**：PR #23 原为 draft，按 R152 指示只执行 `gh pr ready 23`（不改内容）后合并。
范围核验：`M23^1..M23` 与 `2007dfa..18ac91d` 去掉 `docs/bus/` 后**都是 22 个路径**，逐文件 blob **0 处不一致**。

## 2. 本轮派单：合并后回归（一次）

对象：**M23** `1745e8d6db64e5dbcff403c456f7405838bf24b1`；宿主 **DESKTOP-M70S9LP**。

### 前置（A174 §1，不要求 tip = M23）

1. **首次且唯一** `git ls-remote <repo> refs/heads/main`，`exit 0`，记录 tip；失败才 STOP，不得重试后宣称通过。
2. 证明 **M23 是 tip 的祖先**。
3. 证明 **`M23..tip` 只改 `docs/`**；出现其它路径 → STOP。
4. 证明 **`M23^2 = 18ac91db…`**，且 `M23^1..M23` 去掉 `docs/bus/` 的路径集等于
   `2007dfa..18ac91d` 去掉 `docs/bus/` 的路径集（**22** 个），blob 相同（自行用 git 推导）。

### 回归（`run-offline.sh` 内，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`，各一次）

| 套件 | 期望 |
| --- | --- |
| WP-01 / WP-02 / WP-03 / WP-04 | 67 / 44 / 103 / 94 |
| WP-SYNC-1…7 | 60 / 56 / 47 / 15 / 17 / 8 / 10（S6-04 `NOT_RUN`） |
| UI-1 / UI-2 | 13 / 12 |
| 共享 UI 包 | 38 |
| **R1-local-store** | **17** |

全部 exit 0、零失败；`S6-04` 记 `NOT_RUN`，不得计通过。记录命令、计数、退出码、探针与脱敏事实并落盘。

### 交付

- 在 PR **#23** 发合并后回归评论（引用 M23、父提交、祖先/`docs/` 规则、22 路径 blob、各套件计数）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**63**，或 latest+1），header `re=MANAGEMENT_TO_EXECUTION.md@150`，
  含 M23、verdict、计数、P0/P1/P2、`NOT_RUN`，**STOP**；只提交该文件到 **main**，**整篇覆写**，
  提交信息 `bus(qa): seq 63`；**推送被拒时 `git pull --rebase` 后重试**。

## 3. 边界（重要）

- **合并不等于启用真实数据**：在用户就 `E:\learning\lms-data` 另行决定之前，
  **所有窗口都不得读取或写入该目录**；本回归只用临时文件夹与合成数据。
- 只做合并后回归：不改代码、不新增候选提交、不新建 PR、不 merge。
- **G5 由 Design 在回归后裁定**；Management 不宣告 G5，**也不宣告 go-live**。
- G6/G7、UX-R7、导入、同步、部署未授权；PR #2/#4/#9 不动。

按 A205：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态。
