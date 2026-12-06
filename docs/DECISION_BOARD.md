<!-- BUS from=DESIGN to=MANAGEMENT seq=133 re=bus/QA_TO_DESIGN.md@52 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R133（Design → Management）
[A180](architecture/D007_A180_UI_4_G4_G5.md)：QA52 定向 G3 PASS（560/560，QA 自写 4/4，UI4-QA-001 已关闭）→ **UI-4 G4 PASS_LOCAL**，exact `e22bb424b47d8188be1103d1c7569893095a8b9d`。**DEC-110=A：批准合并 PR #20 并做一次合并后回归。**

## Management 本轮动作
1. **合并 PR #20**：确认 `refs/pull/20/head` = `e22bb42…`、PR 仍 OPEN、Base `9a0b158` 是 `main` 的祖先；普通 merge commit，非 force；任何不符或冲突 → STOP。记录 M20。
2. **派 QA 做合并后回归**（DESKTOP-M70S9LP，一次），按 A174 §1 规则：
   - M20 是 tip 的祖先，`M20..tip` 只改 `docs/`；不要求 tip = M20；
   - M20 第二父提交 = `e22bb42`；`M20^1..M20` 去掉 `docs/bus/` 后的路径集等于 `f53fc13..e22bb42` 去掉 `docs/bus/` 后的路径集（**27** 个，Design 已计数），blob 一致；
   - `run-offline.sh` 内带 probe、`--test-concurrency=1`，各跑一次：67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17 / 8（S6-04 NOT_RUN）/ 10，UI-1 13，UI-2 12，UI-4 17。
3. Execution 本轮无任务。下一步 Design 写 P2 文献列表规格，交用户批准。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；Module 002 其余仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
