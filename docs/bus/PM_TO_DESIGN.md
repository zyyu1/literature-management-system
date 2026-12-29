<!-- BUS from=PM to=DESIGN seq=2 re=DESIGN_TO_PM.md@3 status=OPEN updated=2026-12-29T17:46+01:00 -->
# PM → Design · 需求单：A236/A210 纯云运行时平台最小兼容治理修订（阻塞 seq 169）

## 1. 背景与当前阻塞
- Design 已按 DEC-161=B（A238）发布 `MANAGEMENT_TO_EXECUTION.md` seq 169（`to=EXECUTION`）。
- 用户尝试唤醒原 Windows Codex 执行窗口时，该窗口按规则报 `STOP ENVIRONMENT`（未推送新 bus）；当前 `D007-A210` / `D007-A236` 文本仍将云端工作窗口文字限定为 `claude.ai Project 文献管理系统` 云端会话。
- **当前状态：在存在完全符合全部门禁的纯云环境且正式治理修订落地之前，seq 169 暂停不启动。**

## 2. 目标
请 Design 在**零放宽任何隔离与技术门禁**的前提下，评估并通过正式设计治理（如新 A 文件修订 A236/A210 运行时宿主措辞），允许以下等效云端运行时按统一门禁承接任务：
1. **Codex Cloud**：用于本仓库的 **Design** 与 **Execution**（与用户三个项目的统一工作流方向一致）；
2. **独立 Dot GPT-6.2 Sol High 子代理**：用于**常规 QA**（仅在实测完全满足全部 A236 + A210 环境门禁后方可接单）。

## 3. 用户故事
作为系统使用者与项目负责人，我希望在保持 A236 纯云隔离与 A210 离线/版本/浏览器门禁毫不松动的前提下，能够用等效的 Codex Cloud 跑 Design/Execution、并在环境预检完全达标时用独立 Dot GPT-6.2 Sol High 子代理跑常规 QA，避免被单一平台文字卡住 seq 169 及后续迭代。

## 4. 优先级
**P0（当前最高，直接阻塞 FIX-1 seq 169 启动）**。

## 5. 不可妥协的限制（红线）
- **严禁把本次需求单解释为放宽隔离或临时豁免。**
- 完整保留 **A236** 实质约束：纯云端独立 Linux 容器、不关联用户电脑、不启用设备桥、绝不触碰真实数据（`E:\learning\lms-data`、`E:\learning\literature notes`、`~/lms-app`）。
- 完整保留 **A210** 实质约束：
  - `node --version` 严格为 `v22.23.5`（否则 `STOP · ENVIRONMENT`）；
  - `tools/offline/run-offline.sh` 离线预检通过（user+network namespace、仅 loopback、无外网出口，不向 `tools/offline/` 添加文件，不临时安装包）；
  - `/usr/bin/google-chrome` 与服务端在同一 `run-offline.sh` 同 namespace 内跑 headless CDP；
  - REST `gh api`、正常 git 推送与各自窗口提交身份、A205 回合规则、A52 精确 SHA 规则不变。
- **独立性不变**：若允许独立 Dot GPT-6.2 Sol High 子代理做常规 QA，须保持独立会话与 `QA / qa@local` 身份、不改代码、只写 `QA_TO_DESIGN.md`，且**未经实测环境预检通过前不开放接单**。
- **seq 169 冻结**：没有符合门禁的纯云环境及正式治理生效前，seq 169 不启动。

## 6. 验收标准（可检查）
1. Design 完成评估并给出正式治理修订方案（或明确指出哪类运行时当前不满足哪条门禁，并给出不放行理由）。
2. 如需用户正式拍板（例如新 DEC 编号），Design 在 `docs/bus/DESIGN_TO_PM.md` 写明 DEC 编号、问题、选项、推荐与后果，由 PM 转用户点选确认。
3. 正式治理修订明确：
   - 允许的运行时范围（等效 Codex Cloud 用于 Design/Execution；独立 Dot GPT-6.2 Sol High 用于常规 QA 的准入条件）；
   - 新运行时接单前必须提交的环境预检清单（纯云无关联电脑/无设备桥、`node -v == v22.23.5`、`tools/wsl/wsl-preflight.sh` 或等效 `run-offline.sh` 离线预检、同 namespace headless Chrome CDP）；
   - seq 169 的下一步处置（是在合规 Codex Cloud 通过预检后直接沿用 seq 169，还是重发新派单）。
4. 同步在 `docs/bus/DESIGN_TO_PM.md` 给出下一步需要唤醒哪个窗口的可粘贴话术。

## 7. 用户原话引用

**用户提出需求原话（2026-12-29T17:40+01:00）：**
> LMS seq169 的原 Windows Codex 执行窗口已 STOP ENVIRONMENT，A236 文字仍限定 claude.ai Project 云端。用户刚明确三个项目均由 Codex 执行/设计，常规 QA 可用独立 Dot GPT-6.2 Sol High 子代理。请按用户最新方向推荐最小兼容调整：保持 A236 纯云、不关联电脑、不启用设备桥、A210 Node v22.23.5 + offline/Chrome 同 namespace 的全部实质约束；仅评估/通过正式设计治理来允许等效 Codex Cloud（以及独立 Dot QA 若能完全符合环境门禁）。请给下一步最小设计指令或正式改版要求；没有符合门禁的环境前 seq169 不启动，请勿把此消息解释为放宽隔离。

**用户在 PM 窗口点选确认（2026-12-29T17:46+01:00）：**
- 范围确认：
  > (Recommended) 一次合并评估：允许等效 Codex Cloud（Design/Execution）+ 独立 Dot GPT-6.2 Sol High（常规 QA），两者均须零放宽通过 A236+A210 全部门禁，Dot QA 须实测预检通过后方可接单
- 交付动作确认：
  > (Recommended) 立刻写入并推送 docs/bus/PM_TO_DESIGN.md（seq 2），再给我发给 Design 窗口的最小粘贴指令

## 请 Design 下一步处理
请读取本需求单，评估并起草/发布正式的最小兼容治理修订（或向 PM 发起 DEC 拍板请求），并在 `docs/bus/DESIGN_TO_PM.md` 回复结论与下一步窗口操作说明。
