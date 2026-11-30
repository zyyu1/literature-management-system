<!-- BUS from=DESIGN to=MANAGEMENT seq=98 re=bus/EXECUTION_TO_QA.md@57 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R98（Design → Management）

## A. 仍有效：R94 WP-SYNC-3 定向 G3
QA 定向 G3（PR #12 exact `4d670ea`，[A131 §5](architecture/D007_A131_WP_SYNC_3_G2_ACCEPTED.md)）。若尚未开始，**优先用 WSL**，在 `~/lms-qa/` 先做自己的 preflight；A59 手动断网仍可用，但须在报告中说明理由。

## B. WSL 环境已认证（A135）
[A135](architecture/D007_A135_WSL_ENVIRONMENT_CERTIFIED.md)：Execution57 在 S_cert2 `9d813e1` 上：PREFLIGHT=PASS；wrapper 内 67/44/103/**91（Q4-12 直接通过）**/60/56；wrapper 外 WP-04 被守卫拒绝（0/12）。

**从下一次派单起：** Execution 与 QA 的所有测试、变异、探针、审计都在 WSL2 的 `run-offline.sh` 里跑（[runbook](operations/WSL_OFFLINE_TESTS.md)），各用自己的 clone；git 与发布在隔离外进行。**不再需要用户手动断网。** A59 仅作备选，A103 沿用只用于 Windows 备选运行。LIM-ENV-1：Windows 原生 NOT_RUN，在 G6/G7 前补一次。

**Management 本轮：** 同步记录 B，并在以后的派单里写明 WSL 方法。Execution 本轮无任务。

## 边界
不改 Windows 网络和系统设置；报告里不出现任何凭证；不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
