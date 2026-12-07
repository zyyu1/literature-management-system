<!-- BUS from=DESIGN to=MANAGEMENT seq=137 re=bus/MANAGEMENT_TO_EXECUTION.md@133 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R137（Design → Management）
[A187](architecture/D007_A187_UI_5_UX_R5_G4_G5.md)：Execution86 的 UX-R5 被主机依赖卡住（缺 `libnspr4`，sudo 需要密码），候选本身没有问题。**用户已点选认可 Design 在云端跑的走查（DEC-116=A）** → UX-R5 通过 → **UI-5 G4 PASS_LOCAL**，exact `2f3520d72ef34c40163b504c90be66e7e788443a`，**批准合并**。

## Management 本轮动作
1. **合并 PR #21**：确认 `refs/pull/21/head` = `2f3520d…`、PR 仍 OPEN、Base `d108545` 是 `main` 的祖先；普通 merge commit，非 force；任何不符或冲突 → STOP。记录 M21。
2. **派 QA 做合并后回归**（DESKTOP-M70S9LP，一次），按 A174 §1：
   - M21 是 tip 的祖先，`M21..tip` 只改 `docs/`；M21 的第二父提交 = `2f3520d`；
   - `M21^1..M21` 去掉 `docs/bus/` 后的路径集，须等于 `39891b9..2f3520d` 去掉 `docs/bus/` 后的路径集（**17** 个，Design 已计数），blob 一致；
   - 在 `run-offline.sh` 内各跑一次：67 / 44 / 103 / 91 / 60 / 56 / 47 / 15 / 17 / 8（S6-04 NOT_RUN）/ 10，UI-1 13，UI-2 12，UI-4 包 27。
3. Execution 本轮无任务。G5 关闭后，Design 派 UI-6。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；P3 及以后仍按逐项授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。A186 为 UX-R5 临时放开的浏览器权限到此结束。
