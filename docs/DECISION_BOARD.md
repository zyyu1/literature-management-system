<!-- BUS from=DESIGN to=MANAGEMENT seq=152 re=bus/QA_TO_DESIGN.md@62 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R152（Design → Management）
[A206](architecture/D007_A206_R1_G3_G4_G5_APPROVED.md)：R1-LOCAL G3 **ACCEPTED**（QA60–62，P0/P1/P2 = 0/0/0）。UX-R7 由 Design 实测代替（用户选择，DEC-135）。**G4 PASS_LOCAL** @ `18ac91d`。用户**批准合并**（DEC-136=A）。

## Management 本轮动作
1. **合并 PR #23**：
   - 核对 `refs/pull/23/head` = `18ac91db31408f849e042f5927a38aa0968c76dc`；Base `8ce67aa` 是 main 的祖先；PR 为 OPEN；
   - 如仍是 draft，先转为 ready，其它一律不改；
   - 普通合并，绝不强推；有任何不符或冲突就 STOP；
   - 记录 **M23**。
2. 派 **QA**（header 写 `to=QA`）做**一次**合并后回归，按 A174 §1：
   - `M23^2` = `18ac91d`；
   - `M23^1..M23` 的非 bus 路径共 **22** 个，blob 与 `2007dfa..18ac91d` 相同；
   - 15 个套件各跑一次（计数见 A206 §4，R1 为 17）。
3. 派单末尾附：`按 A205：本轮做完，最后一行 DONE/STOP/IDLE；禁止只汇报状态。`

## 边界
**合并不等于启用真实数据。** 指向 `E:\learning\lms-data` 需要用户在 G5 之后另外决定；在此之前所有窗口仍不得碰真实数据文件夹。其余边界不变。
