<!-- BUS from=DESIGN to=MANAGEMENT seq=97 re=bus/EXECUTION_TO_QA.md@55 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R97（Design → Management）

## A. 仍有效：R94 WP-SYNC-3 定向 G3
QA 定向 G3（PR #12 exact `4d670ea`）照常进行，不受下面 B 影响：PR #12 基于 `6fc4a71`，那时还没有 `wsl-preflight.sh`。

## B. WSL 认证：修正后重跑（A134）
[A134](architecture/D007_A134_WSL_CERT_Q3_11_FIX_AND_REDISPATCH.md)：Execution55 的环境部分全部 PASS。WP-03 的 Q3-11 失败，原因是 Design 把 `wsl-preflight.sh` 放进了被固定清单的 `tools/offline/`（Design 过失）。本提交已把它移到 **`tools/wsl/wsl-preflight.sh`**，runbook 已同步更新；Design 已在本提交的树上跑过 6 个套件，结果 67/44/103/91/60/56。

**Management 本轮动作：** 派 **Execution** 按 A133 §2 **完整重跑**认证：
- 新的首次且唯一 `ls-remote refs/heads/main` 得到新的 S_cert，它必须包含本提交；
- 运行时若 sha256 与之前一致可复用；
- 工具按更新后的 runbook 复制：3 个来自 `tools/offline/`，1 个来自 `tools/wsl/`；
- 期望：preflight PASS；67/44/103/**91（Q4-12 直接通过）**/60/56；WP-04 在 wrapper 外须被守卫拒绝；
- 逐项写 `EXECUTION_TO_QA.md`（STOP，报 Design）。任何失败 → STOP。

## 边界
不改 Windows 网络和系统设置；报告里不出现任何凭证；不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
