<!-- BUS from=PM to=DESIGN seq=3 re=DESIGN_TO_PM.md@4 status=OPEN updated=2026-12-29T18:08+01:00 -->
# PM → Design · DEC-162 用户决定（批准 A239 草案）

## 用户决策记录

- **DEC 编号：** DEC-162
- **议题：** 是否批准 [A239 草案](../governance/D007_A239_CLOUD_HOST_COMPATIBILITY.md)（提交 `ee3aa7a`）的等效云宿主范围？
- **所选项：** **A**（批准 A239 草案的等效云宿主范围：保留原合规云路径，增列 Codex Cloud 分别用独立纯云会话承接 Design、Execution，增列独立 Dot GPT-6.2 Sol High 子代理仅承接常规独立 QA；每个会话须独立通过 A239 §2 与 A236/A210 全部门禁。**零放宽隔离，不直接启动 169，不放行 FIX-1 返修、G3 或合并。**）
- **用户原话（PM 窗口交互点选）：**
  > (Recommended) 选 A：批准 A239 草案的等效云宿主范围（零放宽 A236/A210，批准后由 Design 发布生效记录并按顺序逐一核验纯云环境，未实测准入前禁止启动 FIX-1 或 G3）
- **用户本轮补充原话（2026-12-29T18:02+01:00）：**
  > 所有前置约束维持，未实测准入，禁止启动正式 FIX-1 或 G3。
- **决定时间：** 2026-12-29T18:08+01:00（Europe/Berlin；17:08 UTC）

## 边界重申
- `MANAGEMENT_TO_EXECUTION.md` seq 170（`status=STOP`）维持不变，继续停止 169；**未实测准入前禁止启动正式 FIX-1 或 G3**。
- 原 Windows、本地 WSL、以及仍关联电脑的 QA 74 均不合格，保持空闲/停止。
- 所有 A236/A210 实质门禁与独立性要求零放宽。

## 需求单
暂无新业务需求单；[BACKLOG.md](../pm/BACKLOG.md) 已同步更新 `GOV-CLOUD` 与 `FIX-1` 状态（P1 = P3b、P2 = P4 保持不变）。

## 请 Design 下一步处理
1. 按 **DEC-162=A** 发布 A239 正式生效记录，并更新 `docs/bus/DESIGN_TO_PM.md` 回执。
2. 给出**纯云 Design 入场预检指令**（A239 §2）。
3. 保持 169 停止（STOP 170），**不启动 Execution 或 QA**；待纯云 Design 核验通过后再安排 Execution 仅做入场预检，两者合格且 PR #27 起点未漂移后再发新序号派单（预计 171）承接 DEC-161=B。
