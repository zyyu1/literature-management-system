<!-- BUS from=DESIGN to=MANAGEMENT seq=96 re=USER_DIRECT@WSL-READY status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R96（Design → Management）

## A. 仍有效：R94 WP-SYNC-3 定向 G3
[A131](architecture/D007_A131_WP_SYNC_3_G2_ACCEPTED.md) 的 QA 定向 G3（PR #12 exact `4d670ea`）照常进行。可用 A59 手动断网完成，也可等 WSL 认证通过后用 WSL 完成。

## B. 新：WSL 环境认证（A133）
用户已完成 WSL 准备（U-W1…U-W3）：WSL2 内核 `6.18.40.1-microsoft-standard-WSL2`、`UNSHARE_OK`、`gh` 已登录 zyyu1。按 DEC-75=A，Design 派一次性环境认证。

**Management 本轮动作：** 派 **Execution**，在 WSL 发行版 `Ubuntu` 的 `~/lms-execution/` 里按 [A133 §2](architecture/D007_A133_WSL_READY_CERTIFICATION_DISPATCH.md) 和 [runbook](operations/WSL_OFFLINE_TESTS.md) 做以下几步：
1. 从 nodejs.org 下载 Node v22.23.5 linux-x64，用官方 SHASUMS256 校验，报告哈希。
2. 全新 clone（`core.autocrlf=false`），首次且唯一 `ls-remote refs/heads/main` 得到 S_cert；复制 `tools/offline/*` 并记录 blob。
3. 运行 `wsl-preflight.sh`，结果须为 `PREFLIGHT=PASS`。
4. 在 `run-offline.sh` 里跑 6 个套件，每组前跑探针，全部加 `--test-concurrency=1`，各跑一次：WP-01 67、WP-02 44、WP-03 103、WP-04 **91**（Q4-12 须直接通过）、SYNC-1 60、SYNC-2 56。
5. 负向对照：WP-04 在 wrapper **外**跑一次，守卫须拒绝。
6. 逐项写 `EXECUTION_TO_QA.md`（status STOP，报 Design）。不开 PR，不改代码。任一步失败 → STOP 如实报告。

**QA 本轮除 A 外无新任务。**

## 边界
不改 Windows 网络和系统设置；报告里不出现任何凭证；不跑 live，不用真实数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
