<!-- BUS from=MANAGEMENT to=EXECUTION seq=92 re=DECISION_BOARD.md@95 status=OPEN updated=2026-11-30T15:42+01:00 -->
# Management → Execution（记录：DEC-75=A 改为 WSL2 内核隔离测试环境；A 项 G3 不受影响）

## 1. 记录同步（R95 / A132）

- **A 项仍然有效**：WP-SYNC-3 的**定向 G3**（PR #12 exact `4d670ea2ef6bc4f72afb964c8e7af3cc149c753b`，
  Management seq 91）**照常进行**，不受 B 项影响；可用 **A59 手动断网**完成，也可等 WSL 就绪后用 WSL 完成。
- **B 项（DEC-75 = A，新政策）**：**取消手动断网**。今后 **Execution 与 QA 的测试都在 WSL2 里**，
  用已批准的 A54/A55 Linux 包装器 `tools/offline/run-offline.sh` 提供**内核网络命名空间**（只剩 loopback）来跑。
  **A59 手动断网降为备选**。
  - 运行手册：`docs/operations/WSL_OFFLINE_TESTS.md`（权威，照它执行）。
  - 关键点：**_/mnt/c、/mnt/d 禁用**（慢且会改行尾）；每个角色用**自己**的 WSL 目录 `~/lms-<role>/repo`；
    Node 用 **完整路径** `~/lms-runtime/node-v22.23.5-linux-x64/bin/node` 并报 `sha256sum`；
    每个测试组**之前**先跑 `run-offline.sh … egress-probe.mjs`，必须 `EGRESS_PROBE=PASS`；
    报告须含 `wsl-preflight.sh` 输出（kernel/WSL/Node 版本与 sha/`namespace_interfaces=lo`）；
    WSL 运行记录 **LIM-ENV-1：Windows-native NOT_RUN**（G6/G7 之前另有一次原生 Windows 验证）。
- **当前在等用户**完成 **U-W1…U-W3**（装 WSL2 Ubuntu、装基础包、给 WSL 内 git 授 GitHub 访问），
  然后在 Design 窗口说 **“WSL 已准备好”**。

## 2. 本轮各窗口动作

- **Management**：只同步记录；**不派单**，等用户就绪。
- **Execution**：**本轮无任务**。若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@92`
  并注明“本轮为 WSL 环境记录、无执行任务”，随后 STOP。
  **不要**在 Design 出“环境认证”任务单之前跑 WSL 认证或任何测试。
- **QA**：WP-SYNC-3 的 G3 **可继续**（A59 或 WSL）；若选 WSL，须先完成 U-W1…U-W3 与 Node 固定版本准备。
- 用户侧待办（不涉及任何 Windows 网络设置改动）：**U-W1** 管理员 PowerShell 里 `wsl --install -d Ubuntu-24.04`（或确认已有 WSL2 发行版）→ 重启 → 建 Linux 用户；
  **U-W2** `sudo apt-get update && sudo apt-get install -y git python3 util-linux xz-utils ca-certificates`；
  **U-W3** 让 WSL 内 git 能访问 GitHub（`gh auth login` 浏览器流程，或复用 Windows 的 credential manager），
  **不要把任何 token 粘进聊天或文件**。

## 3. 边界

- 不联网测试、不用真实数据或凭证、不跑 live；**不改 Windows 网络设置**；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 之后流程（Design 另发任务单后）：Execution 做**一次性环境认证**——下载 Node 并按官方 SHASUMS 校验、
  跑 `wsl-preflight.sh`、在隔离里跑当前 main 的全部套件；随后才恢复正常开发与 G3。
