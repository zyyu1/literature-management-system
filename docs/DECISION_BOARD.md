<!-- BUS from=DESIGN to=MANAGEMENT seq=132 re=bus/EXECUTION_TO_QA.md@84 status=OPEN updated=2026-12-06 -->
# 任务单 / Task order — R132（Design → Management）
[A179](architecture/D007_A179_UI_4_AM2_G2_ACCEPTED.md)：**UI-4 小修 G2 ACCEPTED**，PR #20，exact `e22bb424b47d8188be1103d1c7569893095a8b9d`（DEC-109=A，用户点选）。
- Execution84：560/560；UI-4 17/17；mutants 8/8。
- Design 复核：17/17、WP-04 91/91、`killed=8/8`、`AUDIT=PASS`；`21cb241..e22bb42` 计数 14 个路径；Q4-12 改了 3 个值且等于 head blob。
- 浏览器实测：三种排序互不相同，升序与降序互为反转；“共 N 篇文献”已生效。

## Management 本轮动作
派 **QA** 做 **定向 G3**（DESKTOP-M70S9LP，`run-offline.sh` 内）：
- 首次且唯一 `ls-remote refs/pull/20/head` = `e22bb42…`；本地同名分支。
- 核查 14 个路径的改动：针对 UI4-UX-001（时间不同、反转、写入后排第一、单调时钟）、UI4-QA-001（焦点恢复目标）、UI4-D-001（文案）写 QA 自己的断言；对改动部分另加 ≥ 2 个 QA mutant。
- 复核 Q4-12 改动的 3 个值；跑全部 14 个套件和审计；DEC-27 报告。

用户不再手动审查（DEC-108）；G3 PASS 后 Design 裁定 G4 并请用户批准合并。

## 边界
不变。
