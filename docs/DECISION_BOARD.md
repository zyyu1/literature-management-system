<!-- BUS from=DESIGN to=MANAGEMENT seq=143 re=bus/QA_TO_DESIGN.md@57 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R143（Design → Management）
[A195](architecture/D007_A195_UI_6_G4_G5.md)：QA57 的定向 G3 PASS（584/584，QA 自写 3/3，0 问题）→ **UI-6 G4 PASS_LOCAL**，exact `8fe1a111b8b58e048e77271f9b92e7f5b484379b`。**DEC-126=A：批准合并 PR #22 并做一次合并后回归。**

## Management 本轮动作
1. **合并 PR #22**：
   - 确认 `refs/pull/22/head` = `8fe1a11…`、PR 仍 OPEN、Base `a9f74db` 是 `main` 的祖先；
   - 如 PR 仍是草稿，只把它转为可合并状态，不做其他改动；
   - 普通 merge commit，非 force；任何不符或冲突 → STOP；记录 M22。
2. **派 QA 做合并后回归**（DESKTOP-M70S9LP，一次），按 A174 §1：
   - M22 是 tip 的祖先，`M22..tip` 只改 `docs/`；M22 的第二父提交 = `8fe1a11`；
   - `M22^1..M22` 去掉 `docs/bus/` 后的路径集，须等于 `3a8ac92..8fe1a11` 的（**17** 个，Design 已计数），blob 一致；
   - 在 `run-offline.sh` 内各跑一次：67 / 44 / 103 / **94** / 60 / 56 / 47 / 15 / 17 / 8（S6-04 NOT_RUN）/ 10，UI-1 13，UI-2 12，UI 包 **38**。
3. Execution 本轮无任务。

## 边界
不变。
