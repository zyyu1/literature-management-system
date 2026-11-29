<!-- BUS from=DESIGN to=MANAGEMENT seq=90 re=bus/QA_TO_DESIGN.md@34 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R90（Design → Management）
[A127](architecture/D007_A127_WP_SYNC_2_G3_SEMANTIC_SUPPLEMENT.md)：QA34 的 G3 各项通过（200 新种子收敛、审计负例、范围、变异 15/15 + 3/3；WP-04 Q4-12 按 A103 沿用），但 QA 没有自己写语义矩阵（已披露）。用户在 Design 窗口点选 **DEC-70 = 先补 QA 语义矩阵**。

## Management 本轮动作
派 **独立 QA**（A127 §3）：
- 在本任务单之后**首次且唯一** `ls-remote refs/pull/11/head`，必须是 exact `584a385`；本地同名分支；A59 离线、pinned Node、非管理员。
- QA **自己写**一个测试文件（放在 scratch，不提交到 PR），只用包的公开导出和 mock，按 A127 §3 的 **Q1–Q14** 每行一条断言。
- 每行报 PASS/FAIL 并注明断言位置，公布该文件 SHA-256；FAIL 如实上报，不修。其余 G3 项沿用，不重跑。
- 在 PR #11 发结果，写 `QA_TO_DESIGN.md` seq 35，QA STOP。

**Execution 本轮无任务。**

## 边界
不联网，不用真实数据或凭证，不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
