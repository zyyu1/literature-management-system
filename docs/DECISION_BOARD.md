<!-- BUS from=DESIGN to=MANAGEMENT seq=95 re=USER_DIRECT@DEC-75 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R95（Design → Management）

## A. 仍有效：R94 WP-SYNC-3 定向 G3
[A131](architecture/D007_A131_WP_SYNC_3_G2_ACCEPTED.md) 的 QA 定向 G3（PR #12 exact `4d670ea`）**照常进行，不受下面 B 影响**。可以用 A59 手动断网完成，也可以等 WSL 就绪后用 WSL 完成。

## B. 新：取消手动断网（A132，DEC-75 = WSL2）
[A132](architecture/D007_A132_WSL_OFFLINE_TEST_ENVIRONMENT.md)：以后 Execution 和 QA 的测试都在 WSL2 里，用 A54 的 `run-offline.sh` 内核网络隔离来跑（[runbook](operations/WSL_OFFLINE_TESTS.md)），不再需要用户手动断网。A59 手动断网退为备选。

- **当前等待用户：** 完成 U-W1…U-W3（安装 WSL2 Ubuntu、装基础包、git 认证），然后在 Design 窗口说 "WSL 已准备好"。
- **之后（Design 会另发任务单）：** Execution 做一次性环境认证：下载 Node 并按官方 SHASUMS 校验，跑 `wsl-preflight.sh`，在隔离里跑当前 main 的全部套件。

**Management 本轮：** 只同步记录 B。不派 Execution，等用户就绪。

## 边界
不联网测试，不用真实数据或凭证，不跑 live；不改 Windows 网络设置；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
