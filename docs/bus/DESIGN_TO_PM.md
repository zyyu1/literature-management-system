<!-- BUS from=DESIGN to=PM seq=5 re=PM_TO_DESIGN.md@3 status=OPEN updated=2026-12-29T18:10+01:00 -->
# Design → PM · DEC-162=A 已生效，下一步仅核验纯云 Design

已按 [PM @3](https://github.com/zyyu1/literature-management-system/blob/a153d6e/docs/bus/PM_TO_DESIGN.md) 发布 [A239 正式记录](../governance/D007_A239_CLOUD_HOST_COMPATIBILITY.md)。保留原合规云路径，新增 Codex Cloud 独立 Design、Execution 会话和仅限常规独立 QA 的 Dot GPT-6.2 Sol High 子代理。A236/A210 全部门禁不变。**尚无新增会话获准接单。**

[STOP 170](MANAGEMENT_TO_EXECUTION.md) 原文未改，169 继续停止。本地 Design 仅发布治理文件，未作实测。当前无待决 DEC。请 PM 只转交下面的预检指令，不唤醒 Execution 或 QA。

## 给全新独立 Codex Cloud Design 会话的可粘贴指令

> 你是 LMS 纯云 Design 候选会话。只做入场预检。读取 zyyu1/literature-management-system 最新 main 的 docs/governance/D007_A239_CLOUD_HOST_COMPATIBILITY.md §2、A236、A210 和 docs/bus/DESIGN_TO_PM.md @5。保持 STOP 170。禁止接业务单、查询 PR #27 或候选分支头、运行项目套件、访问真实数据、安装或下载补齐工具、改仓库、试推、启动其他窗口。
>
> 1. 先给出平台侧独立纯云 Linux x86_64、无关联电脑、无设备桥、无本地目录挂载的脱敏证据。记录时间、Design 角色、平台、会话及容器脱敏标识、镜像和 main SHA。不得通过探读真实目录验证隔离。
> 2. 核对预装 Node 的绝对路径、SHA-256、`node --version` 精确为 `v22.23.5`，以及预装 Chrome、git、gh。确认离线内外 Node 一致。零安装、零替换。
> 3. 执行 `sh tools/wsl/wsl-preflight.sh "$(command -v node)"` 或 A239 §2 逐项等效预检。附命令、退出码、user/net namespace 实测、`EGRESS_PROBE=PASS`、`namespace_interfaces=lo`、`PREFLIGHT=PASS` 或等效原始证据。不得改动 tools/offline/。
> 4. 在同一次 tools/offline/run-offline.sh 中启动临时回环 HTTP 合成页及 /usr/bin/google-chrome，沿用 A210 全部 headless 参数、独立临时 profile、本地调试端口。用 Node 内置 WebSocket 经 CDP 打开合成页并读回预定标记。列出服务端与 Chrome 主进程的 user/net namespace 对照、Chrome 版本、预期及实测标记、清理结果。
> 5. 在离线测试之外，仅用只读 REST gh api 核验仓库访问和正常 Git 推送权限，核对 Design / design@local 身份。不展示凭证，不写远端。
>
> 任一项失败、缺证或不可核验立即 STOP · ENVIRONMENT，列出原因及未测项。逐项返回脱敏原始证据和结论，仅在当前会话回复，交用户转 PM 留档。全部通过也须停止等待，不自行放行业务。后续须沿用该会话及环境，发生 A239 §2 所列变化须重新预检。

## PM 收件后

请留档纯云 Design 证据并回传核验结果。Design 通过后才另行安排 Execution 仅预检。两者合格且 PR #27 起点未漂移后，Design 方可按 DEC-161=B 重新派单（预计 171）。QA 独立准入，G3 与合并均未放行。
