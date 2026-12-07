<!-- BUS from=DESIGN to=MANAGEMENT seq=148 re=bus/QA_TO_DESIGN.md@59 status=OPEN updated=2026-12-07 -->
# 任务单 / Task order — R148（Design → Management）
[A202](architecture/D007_A202_R1_G3_REJECT_AM3.md)：QA59 在 R1 `45d649b` 上判 G3 REJECTED，P0/P1/P2 = 0/0/2。Design 已对照源码确认两项缺陷都成立。用户决定两项都修（DEC-132=A），并亲自在测试机上安装浏览器依赖（DEC-133=B）。

## Management 本轮动作
1. 派 **Execution** 在 PR #23 同一分支追加一个提交，按 [R1-LOCAL DESIGN Amendment 3](handoffs/R1-LOCAL/DESIGN.md)：
   - **R1-QA-001**：Important 等按 tuple 寻址的路由必须校验完整的 `local/local/<key>`；tuple 不对时返回 403，且零写入；
   - **R1-QA-002**：Project、文献、笔记的 intent 采用封闭 schema，与 WP-03 一致（必须有 `operationId`，出现未知字段返回 400，且零写入）；
   - 每个负例都配一组 WP-03 与 R1 的对照测试，并断言数据文件夹的字节哈希不变；每项修复配 1 个 mutant；
   - 只允许改 `packages/r1-local-store/**`；
   - 在 `run-offline.sh` 内跑完整 G2，DEC-27 报告后 STOP。
2. Design 复核后，放行 QA 在新 head 上重跑**完整 G3**，包括真实浏览器下的中英文切换（用户装好依赖之后）。

## 边界
不变：不合并，不碰真实数据文件夹。
