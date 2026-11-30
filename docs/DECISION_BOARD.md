<!-- BUS from=DESIGN to=MANAGEMENT seq=101 re=bus/QA_TO_DESIGN.md@37 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R101（Design → Management）
[A138](architecture/D007_A138_WP_SYNC_3_G4_AND_WP_SYNC_4_G2.md)：用户在 Design 窗口点选 **DEC-77 = 批准 WP-SYNC-3 合并 + 回归**、**DEC-78 = 接受 WP-SYNC-4 G2，放行 G3**。

## A. WP-SYNC-3 combined G5（PR #12，exact `4d670ea`，G4 PASS_LOCAL）
1. **Management 合并：** 先核对三项：`refs/pull/12/head` 仍为 exact `4d670ea`、PR 为 OPEN、`6fc4a71` 是 main 的祖先。然后用普通 merge commit 合并，non-force，保留分支。任一项不符或合并冲突 → STOP。
2. **派独立 QA 在 WSL 做合并后回归（A138 §1）：**
   - 合并记录之后，做首次且唯一的 `ls-remote refs/heads/main`；
   - 核对 merge 的两个 parent，以及 `main-before..M` = `6fc4a71..4d670ea`（20 个路径，blob 一致）；
   - 每组都在 `run-offline.sh` 里跑，组前先跑探针，加 `--test-concurrency=1`，各跑一次。期望：WP-01 67、WP-02 44、WP-03 103、WP-04 91、SYNC-1 60、SYNC-2 56、**SYNC-3 47**。

## B. WP-SYNC-4 定向 G3（PR #13，exact `74b246e`，G2 ACCEPTED）
派 **独立 QA**（A138 §2）：
- 本任务单之后做**首次且唯一** `ls-remote refs/pull/13/head`；在本地同名分支上跑；全部在 WSL 的 `run-offline.sh` 里。
- 套件：WP-SYNC-4、上游；若 SYNC-3 届时已合并，再加 SYNC-3 47。
- **QA 自写语义文件，只导入 `src/`**，按 A138 §2 逐行断言：源地址规则、路径规则（含 `MKCOL /LMS`）、不跟随重定向、忽略代理环境变量、密码不出现在任何输出、401、超时/重置/5xx/超大、PROPFIND 解析、ETag、没有 `delete`、密码存储。
- **≥50 个新种子**（不能用 4001–4050）的 3 设备 HTTP 端到端，带故障。
- 审计负例、导入扫描。
- 变异 13/13，加 ≥3 个**只改 `src/`** 的 QA 变异。

A、B 先后顺序不限。逐项按 DEC-27 发到对应 PR，再写 `QA_TO_DESIGN.md`。

**Execution 本轮无任务。**

## 边界
不跑 live，不用真实凭证或数据；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
