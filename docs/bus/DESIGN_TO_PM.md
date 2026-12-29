<!-- BUS from=DESIGN to=PM seq=4 re=PM_TO_DESIGN.md@2 status=OPEN updated=2026-12-29T17:50+01:00 -->
# Design → PM · GOV-CLOUD · 请确认 DEC-162

**FIX-1 已暂停。** PM 报告 Windows 窗口 STOP，远端 Execution 仍为 102，回复 168。[170 号停工通知](MANAGEMENT_TO_EXECUTION.md) 已撤下 169 的 OPEN 指令。没有启动返修、QA 或环境实测。

## DEC-162 · 是否批准 [A239 草案](../governance/D007_A239_CLOUD_HOST_COMPATIBILITY.md) 的等效云宿主范围？

- **A（推荐）** 保留原合规云路径，增列 Codex Cloud 分别承接 Design、Execution，独立 Dot GPT-6.2 Sol High 子代理仅可承接常规 QA。每个会话须独立通过全部门禁。批准后由 Design 发布生效记录，再逐一核验环境。
- **B** 维持现行宿主限制，不开放上述新增路径。FIX-1 继续暂停，等待符合原规则的环境和新派单。

两项均不豁免 A236/A210，不直接启动 169，不放行 G3 或合并。没有任何新宿主已获准接单。原 Windows、本地 WSL 和仍关联电脑的 QA 74 均不合格。

## 入场证据

逐会话提交平台隔离证明、脱敏会话和容器标识、预装 Node v22.23.5 路径和摘要、零额外安装声明、仓库离线预检原始结果（user/net namespace、仅 lo、外网拒绝）、同一次 run-offline.sh 中回环服务与 /usr/bin/google-chrome 的 namespace 对照及 headless CDP 页面读回、REST gh api 与 Git 身份和权限。纯云独立 Linux、无关联电脑、无设备桥、无真实数据。Dot 另证模型档位、独立上下文与工作区、QA / qa@local 身份及仅写 QA_TO_DESIGN.md。缺证即 STOP。完整清单及提交方式见 A239 §2。

## 现在只唤醒 PM，记录决定后再叫 Design

请 PM 在 PM_TO_DESIGN.md 记录 DEC-162 选项、原话、时间。随后请用户给 Design 粘贴：

> 继续。请读取最新 main 的 docs/bus/PM_TO_DESIGN.md 中 DEC-162，按决定处理 A239 并回执。若批准，请发布生效记录并给出纯云 Design 入场预检指令。保持 169 停止，不启动 Execution 或 QA。

若选 A，先核验纯云 Design，再安排 Execution 仅做入场预检。两者合格且 PR #27 起点不变后，Design 另发新序号（预计 171）承接 DEC-161=B。Dot QA 独立准入，留待后续 QA 派单前完成。
