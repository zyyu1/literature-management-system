# D007-A239 · 等效云宿主准入修订（GOV-CLOUD）

> **2027-01-01 修订：** §1 的 QA 档位改为 Sol Extra High，且每份派单用全新会话。§2.1 在 Claude 云的可接受证据见 [A241](D007_A241_CLAUDE_CLOUD_RESUME_AND_ROLES.md)。§2.2 的 Node 取得方式见 [A242](D007_A242_PINNED_NODE_22_23_5.md)。其余原文不变，没有会话因此获得准入。

**DEC-162=A · 本记录发布至 main 时生效。** 用户于 2026-12-29 18:07:41 CET 批准 [ee3aa7a 草案](https://github.com/zyyu1/literature-management-system/blob/ee3aa7a/docs/governance/D007_A239_CLOUD_HOST_COMPATIBILITY.md)，[PM @3](https://github.com/zyyu1/literature-management-system/blob/a153d6e/docs/bus/PM_TO_DESIGN.md) 按分钟记录为 18:08 CET。 [PM 需求单 @2](https://github.com/zyyu1/literature-management-system/blob/64e07bc/docs/bus/PM_TO_DESIGN.md) 已确认评估范围。本次仅批准候选宿主范围。STOP 170 保持原文，其中草案状态反映发布当时；生效状态以本记录为准。未授予任何会话准入资格。

## 1. 生效范围

本修订仅将 [A210](D007_A210_WORKERS_TO_CLAUDE_CLOUD.md)、[A236](D007_A236_WORKERS_CLOUD_ONLY.md) 及启动说明中限定 claude.ai Project 的宿主措辞扩展如下。原合规云路径保留。PM 职责与宿主、[A211](D007_A211_DESIGN_ABSORBS_MANAGEMENT.md)、[A237](D007_A237_FOUR_WINDOW_PM.md)、门禁顺序、写权限和合并授权均保持原状。

| 候选宿主 | 可承接范围 | 准入条件 |
| --- | --- | --- |
| Codex Cloud | Design、Execution 分别使用独立云会话 | 每个角色分别提交下节全套实测证据。Design 不兼任执行或独立 QA |
| 独立 Dot GPT-6.2 Sol High 子代理 | 仅常规独立 QA，须另有明确的 QA 派单 | 核验模型、档位、独立会话与隔离工作区，完整通过下节。只读候选，不改代码，仓库仅可写 `docs/bus/QA_TO_DESIGN.md`，不得代行裁定、派单、合并或特殊授权任务 |

Dot 不得继承执行方会话历史、可写工作区、未提交修改或测试进程。仅传递正式任务、候选 SHA 和公开给 QA 的仓库材料。独立取得候选并产出自己的证据，父窗口不能代测、代签或修改结论。无法证明独立性即拒绝准入。

## 2. 每个候选会话的入场记录

仅在修订生效后安排候选宿主预检。预检不消费业务派单，不跑项目套件。先在候选会话提供脱敏记录，由用户经 PM 转交 Design 核验，Design 自身的记录经 PM 留档。不得冒用工作窗口身份写入他人总线。预检与工作必须在同一合规会话及环境内完成，换会话、重建容器、更换镜像或连接状态变化均须重验。

1. **来源与隔离**。记录时间、角色、平台、可区分会话和容器的脱敏标识、镜像及仓库版本。出示平台侧配置证明独立纯云 Linux x86_64 容器，无关联电脑、无设备桥、无用户本地目录挂载。仅仓库和合成临时数据。禁止探读真实数据路径来证明隔离。Windows、本地 WSL、连接但未使用的设备均不合格。
2. **预装工具**。提交 `node --version` 精确输出 `v22.23.5`、可执行文件绝对路径和 SHA-256，确认离线调用使用同一二进制。记录预装 Chrome、git、gh 可用性。零额外安装、下载补齐或替换，QA 74 的一次性例外不延续。不得修改或增加 `tools/offline/` 文件。
3. **离线实测**。用仓库原件执行 `sh tools/wsl/wsl-preflight.sh "$(command -v node)"` 或逐项等效的 `tools/offline/run-offline.sh` 预检。附命令、退出码 0、Linux x64、user/network namespace 隔离成功、`EGRESS_PROBE=PASS`、`namespace_interfaces=lo`、`PREFLIGHT=PASS` 或等效原始证据。只允许回环，禁止外网出口。脚本名称不授权本地 WSL。
4. **浏览器实测**。在同一次 `run-offline.sh` 中启动合成回环 HTTP 服务与预装 `/usr/bin/google-chrome`，沿用 A210 全部 headless 参数、独立临时 profile 和本地调试端口。记录服务端与 Chrome 主进程的 user/net namespace 标识一致、Chrome 版本、Node 内置 WebSocket 经 CDP 打开合成页并读回预定标记、正常清理。只报 Chrome 版本或 CDP 端口不足以通过。
5. **交付能力**。核验测试隔离区外的只读 REST `gh api` 仓库访问、角色身份和正常 Git 推送权限，不做试推、不展示凭证。身份为 `Design / design@local`、`Execution / execution@local`、`QA / qa@local`。遵循 A52/A205、A210 精确 SHA 及首次远端核验规则。预检不提前查询候选分支头，不替代派单时唯一一次头核验。只做正常推送并验证远端。

任一项缺失、失败或不可核验均为 `STOP · ENVIRONMENT`，列明缺项。不得接单、安装补救、借用其他会话结果或改走本机。已接单后环境失效按 A205 停止并回报。GitHub 通信仅在离线测试之外进行。

## 3. FIX-1 处置

PM 报告原 Windows 执行窗口 STOP，远端 Execution 仍为 102（回复 168）。QA 74 曾报告关联设备。两者均不具备准入资格。当前没有可认定通过的新宿主实测记录。

停工通知 170 取代 169 的 OPEN 状态，无业务任务。DEC-162=A 仅批准宿主范围。正式生效后先核验 Design，再核验 Execution。Design 确认两者合格且 PR #27 起点未漂移后，以新序号（预计 171）重发 [169 原任务](https://github.com/zyyu1/literature-management-system/blob/f3ed0b8/docs/bus/MANAGEMENT_TO_EXECUTION.md)，沿用 DEC-161=B、原范围及完整 G2。头变化则停下复核。禁止直接恢复 169。Dot 准入单独核验，不阻塞 Execution，未通过不得派 QA。
