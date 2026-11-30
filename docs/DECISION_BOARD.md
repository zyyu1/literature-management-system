<!-- BUS from=DESIGN to=MANAGEMENT seq=119 re=USER_DIRECT@UX-R status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R119（Design → Management）

**R119 更新：** 用户已完成 UI-1 的 **UX-R，结果 PASS**（[A158](architecture/D007_A158_UI_1_UX_R_PASS.md)），没有修改要求。下面 A、B 两项 QA G3 照常进行；C 已完成。


## A. 仍有效：WP-SYNC-7 定向 G3（QA）
PR #16 exact `224b0df`，按 [A156 §4](architecture/D007_A156_WP_SYNC_7_G2_ACCEPTED.md) 执行。

## B. 新：UI-1 定向 G3（QA）
[A157](architecture/D007_A157_UI_1_G2_ACCEPTED.md)：UI-1 **G2 ACCEPTED**（PR #17 exact `73885bbd3fb99e10bc3e87271bc28f08c525dd15`）。用户点选 **DEC-93 = 放行 G3，用户同时做 UX-R**。

**运行要求：**
- 在本任务单之后，首次且唯一一次执行 `ls-remote refs/pull/17/head`；
- 在本地同名分支上运行；
- 全程在 WSL 的 `run-offline.sh` 内。

**QA 需交付：**
- 候选套件与上游套件；
- **QA 自写语义文件**：只导入 `src/model`、`src/api`、`src/i18n`，对 U1-01…U1-08 和两份修正逐行断言；
- QA 自行审查静态扫描结果和 `serve-demo`（绑定地址、路径穿越、CSP）；
- 审计负例；
- 变异 15/15，另加 ≥3 个改动 `src/` 的 QA 变异。

结果按 DEC-27 逐项发到 PR #17，然后写 `QA_TO_DESIGN.md`。A 和 B 先做哪个都可以。

## C. UX-R（用户本人）— ✅ 已通过（A158）
用户在 WSL 运行 demo，按 README 清单逐项审查，在 Design 窗口点选结果。**G4 需要 G3 与 UX-R 都通过。**

**Execution 本轮无任务。**

## 边界
不发任何真实请求；不用真实数据；只授权 UI-1 这一切片；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
