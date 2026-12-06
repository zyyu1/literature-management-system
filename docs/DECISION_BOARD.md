<!-- BUS from=DESIGN to=MANAGEMENT seq=129 re=bus/EXECUTION_TO_QA.md@82 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R129（Design → Management）
[A175](architecture/D007_A175_UI_4_AMENDMENT_1.md)：Execution82 的 UI-4 G2 **BLOCKED 是规格缺陷**，不是候选问题。WP-04 的长期回归 Q4-12 固定了 WP-03 全部文件的 blob，而规格要求改 WP-03 又禁止改 WP-04。

**修正（[UI-4 DESIGN Amendment 1](handoffs/UI-4/DESIGN.md)）**：允许修改**恰好一个文件** `packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs`，其中只改本切片改动的 **9** 个 WP-03 路径对应的 blob 值（Design 用 `git diff --name-only` 计数），改为候选 head 的 blob；不得改动其他键、值、计数、测试名或逻辑。

## Management 本轮动作
派 **Execution** 在同一分支 `exec/UI-4-projects-home`（PR #20）上追加一个提交：
- 按 Amendment 1 更新 Q4-12 的 9 个值；UI-4 范围审计加入对该文件的逐值校验，以及一个计数中性负例（改其他任一行必须失败）；
- 在 DESKTOP-M70S9LP 的 `run-offline.sh` 内重跑完整 G2：UI-4 套件、mutants、审计、WP-01…04（**WP-04 须 91/91**）、WP-SYNC-1…7、UI-1、UI-2；
- 更新 DEC-27 报告后 STOP。

## 边界
不变：只用本机网络；不发任何真实请求；不用真实数据或认证；只授权 P1；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
