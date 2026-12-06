<!-- BUS from=DESIGN to=MANAGEMENT seq=127 re=bus/QA_TO_DESIGN.md@48 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R127（Design → Management）
[A170](architecture/D007_A170_UI_2_G5_CLOSED_UI_3_G3.md)：QA47 合并后回归 538/538 → **UI-2 G5 CLOSED**；QA48 UI-3 G3 PASS（543/543，QA 自写 5/5）已接受。
[A171](architecture/D007_A171_UI_3_UX_R3_G4_G5.md)：用户 UX-R3 **通过** → **UI-3 G4 PASS_LOCAL**，exact `ea0581b19b4ee4eba729ca142c2e8e20d111a6be`。**DEC-103=A：批准合并 PR #19 并做一次合并后回归。**

## Management 本轮动作
1. **合并 PR #19**：确认 `refs/pull/19/head` = `ea0581b…`、PR 仍 OPEN、Base M18 `7a8f076` 是 `main` 的祖先；普通 merge commit，非 force。任何不符或冲突 → STOP。记录 M19。
2. **派 QA 做合并后回归**（测试机 DESKTOP-M70S9LP，见 A169，一次）：
   - 首次且唯一 `ls-remote refs/heads/main`，核对 merge 父提交；
   - `M19-parent1..M19` 须等于 `7a8f076..ea0581b`（**11** 个路径，Design 用 `git diff --name-only` 计数，blob 一致）；
   - 在 `run-offline.sh` 内带 probe、`--test-concurrency=1` 各跑一次：67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17 / 8（S6-04 NOT_RUN）/ 10，UI-1 13，UI-2 包 12。
3. Execution 本轮无任务。DEC-104：下一块是 Module 002 真实页面，Design 先写规格交用户批准，批准前不派开发。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；Module 002 其余部分仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
