<!-- BUS from=MANAGEMENT to=EXECUTION seq=145 re=DECISION_BOARD.md@148 status=OPEN updated=2026-12-07T18:40+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 148（R148）§Management 动作；
授权 `D007_A202_R1_G3_REJECT_AM3.md`（**DEC-132=A**：两项都修；**DEC-133=B**：用户亲自在测试机安装浏览器依赖）。
**上一轮:** QA59 在 `45d649b` 上判 **G3 REJECTED**（P0/P1/P2 = 0/0/2）；Design 已对照源码确认两项都成立。

## 对象（同一分支追加一个提交）

- 分支 `exec/R1-local`（PR #23，OPEN / **draft，本轮不要动**）；当前候选 `45d649bf…`。
- 规格：`docs/handoffs/R1-LOCAL/DESIGN.md` + **Amendment 3**。
- **只允许修改 `packages/r1-local-store/**`**（其它路径一律不动；Q4-12 pin 也不再需要变动）。

## 要修的两项（都是“本地适配器没有复刻 WP-03 契约”）

### R1-QA-001 — tuple 寻址必须校验完整元组

- 所有按 tuple 寻址的路由（Important 等）必须校验**完整的 `local/local/<key>`**；
- **tuple 不对 → 返回 403，且零写入**（不得只按 itemKey 命中后改 local/local 关联）。

### R1-QA-002 — intent 使用封闭 schema

- Project、文献、笔记的 intent 采用**与 WP-03 一致的封闭 schema**：
  - **必须**有 `operationId`；缺失 → **400**；
  - 出现**未知字段** → **400**；
  - 两种情形都**零写入**、不落盘。

## 测试与证据

- **每个负例配一组“WP-03 对照 + R1”测试**：同一请求在 WP-03 上应为 403/400，在 R1 上必须一致；
- 每个负例都要断言**数据文件夹的字节哈希不变**（零写入的可验证证据）；
- **每项修复各配 1 个 mutant**（例如：元组校验退化为仅 itemKey、schema 校验丢弃未知字段检查）并击杀；
- 在 **DESKTOP-M70S9LP** 的 `run-offline.sh` 内**跑完整 G2**：全部 15 套件（R1、共享 UI 38、WP-01…04、
  WP-SYNC-1…7、UI-1、UI-2）各一次，全部 exit 0；`S6-04` 记 `NOT_RUN`；
- 范围审计：仅 `packages/r1-local-store/**`；含计数中性负例；
- 按 **DEC-27** 出逐项 G2 报告。

## 交付

- 推那一个增量提交；在 PR #23 更新 **DEC-27 报告**（exact SHA、diff、两项修复的 WP-03 对照证据、
  字节哈希不变的证据、套件计数、mutant、审计、限制）。
- 写 `docs/bus/EXECUTION_TO_QA.md` 下一 seq（**93**，或 latest+1）——提交到 **main**，**整篇覆写**，
  header `re=MANAGEMENT_TO_EXECUTION.md@145`，然后 **EXECUTION STOP**。
- 提交信息 `bus(execution): seq 93`；绝不 force push；总线文件不得进候选分支。

## 边界

- 只改 `packages/r1-local-store/**`；**不改存储语义之外的其它包**、不动冻结夹具与 `tools/`。
- **绝不使用用户的真实数据夹**（`E:\learning\lms-data`）；只用临时文件夹与合成数据。
- **不合并、不碰真实数据**；G6/G7 未授权；UX-R7、导入、同步、部署未授权。
- 多文件非事务属**已接受限制**（DEC-130），不因此判失败。
- 你交付后：Design 复核 → 放行 QA 在**新 head** 上重跑**完整 G3**（含真实浏览器中英文切换，
  用户会先装好浏览器依赖）。
