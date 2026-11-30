<!-- BUS from=MANAGEMENT to=EXECUTION seq=93 re=DECISION_BOARD.md@96 status=OPEN updated=2026-11-30T16:00+01:00 -->
# Management → Execution（DEC-75=A：WSL 环境一次性认证 派发；**不开 PR、不改代码**）

## 1. 记录同步

- 用户已完成 **U-W1…U-W3**（在 Design 窗口报告，未分享任何凭证）：
  `wsl --install -d Ubuntu`（本机发行版名 **`Ubuntu`**，runbook 已在 `0a6f29f` 修正）、
  `uname -r` = **`6.18.40.1-microsoft-standard-WSL2`**、Python 3.14.4、git 2.53.0、
  `unshare -rn true` → **`UNSHARE_OK`**；`gh` 2.46.0 经浏览器 device flow 登录为 `zyyu1`
  （scopes `repo, read:org, gist, workflow`，token 遮蔽）；`git ls-remote … HEAD` = `0a6f29f`。
- 按 **DEC-75 = A / A132 §3.5**，Design 派**一次性环境认证**（A133 §2），**无需新 DEC**。
- **A 项不受影响**：WP-SYNC-3 的定向 G3（PR #12 exact `4d670ea`，Management seq 91）照常。

## 2. 本轮派单（Execution：WSL 一次性认证）

在 WSL 发行版 **`Ubuntu`** 的角色目录 **`~/lms-execution/`** 里，按
`docs/operations/WSL_OFFLINE_TESTS.md` §2–§4 执行；Windows 侧会话可用
`wsl.exe -d Ubuntu -- bash -lc '<commands>'` 下发。

1. **运行时**：从 nodejs.org 取官方 `node-v22.23.5-linux-x64.tar.xz` 与 `SHASUMS256.txt`；
   `sha256sum -c` 必须打印 **OK**；报告 tarball 与 `bin/node` 的 **sha256**。
2. **Clone**：`core.autocrlf=false` 的全新 clone；**首次且唯一** `ls-remote refs/heads/main` → **S_cert**；
   checkout S_cert；把 `tools/offline/*` 的 **4 个文件**复制到 tools 目录并**记录它们的 blob SHA**。
3. **预检**：`wsl-preflight.sh <绝对路径 node>` → 必须 **`PREFLIGHT=PASS`**。
4. **套件**：在 `run-offline.sh` **内部**跑，每组**之前**先跑探针，**各跑一次**，全部加 `--test-concurrency=1`：
   **WP-01 67**、**WP-02 44**、**WP-03 103**、**WP-04 91**（**Q4-12 必须直接通过，WSL 上不接受 A103 沿用**）、
   **WP-SYNC-1 60**、**WP-SYNC-2 56**。
5. **负向对照**：WP-04 在 wrapper **外**跑**一次**——守卫**必须拒绝**（预期 0 pass），
   以此证明守卫在 WSL 上仍然 **fail closed**。
6. **报告**：逐项（DEC-27）写进 `docs/bus/EXECUTION_TO_QA.md`，**status=STOP**，面向 Design；
   **不开 PR、不改代码、不 commit 任何代码**（只提交总线文件本身）。
   任一步失败 → **STOP 如实报告**，不要修补或换参数凑绿。

### 报告必须包含

- `wsl-preflight.sh` 的原始输出（kernel / WSL 版本 / Node 版本与 sha256 / blob 哈希 / 探针 / `namespace_interfaces=lo`）；
- 每组**之前**的 `EGRESS_PROBE=PASS` 行；
- 6 组的实际计数与退出码；
- 负向对照的实际拒绝原因；
- 注明 **LIM-ENV-1：Windows-native NOT_RUN**。

## 3. 交付

- 整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **54**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@93`，**status=STOP**，内容按上节；
  只提交该文件，`bus(execution): seq 54`，**EXECUTION STOP**。
- **不许**在此过程中创建分支、提交代码、开 PR 或修改既有包。

## 4. 边界

- **不改 Windows 网络与系统设置**；**报告里不得出现任何凭证**（含 gh token、cookie、密码）；
- 不跑 live、不用真实数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 认证通过后（Design 接受时）：WSL 成为后续派单的**默认环境**，A59 手动区间只作备选；
  QA 在其下一次 G3 时于 `~/lms-qa/` 做**自己的**预检。
