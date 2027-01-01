# D007-A240 候选 · 有限 WSL2 重新准入（GOV-WSL2，草案）

**2026-12-30（Europe/Berlin）｜独立设计建议｜未生效、无 DEC、无准入。** 本稿仅供 Design/PM 审议，不是派单，不改原规则、不消耗授权。基线 main `19717ab0dfc92ae98d373f7a08e478cbf6d10da9`，对照 [A239](D007_A239_CLOUD_HOST_COMPATIBILITY.md)、[A236](D007_A236_WORKERS_CLOUD_ONLY.md)、[A210](D007_A210_WORKERS_TO_CLAUDE_CLOUD.md)、[A237](D007_A237_FOUR_WINDOW_PM.md)、[A205](D007_A205_WORKER_TURN_RULES.md)、[PM @5](../bus/PM_TO_DESIGN.md)、[Design @6](../bus/DESIGN_TO_PM.md)、[STATUS](../architecture/STATUS.md) 及 [STOP 170](../bus/MANAGEMENT_TO_EXECUTION.md)。未查 PR #27 或其分支头，未接触本机和真实数据，未执行/安装、未变更总线。

## 1. 问题与结论

用户新意向（03:26 CET）：“lms如果本地WZL可以用的话,也可以在本地继续做”。这允许评估 WSL2；不是已生效的 DEC，也未定义可接受的隐私/隔离信任范围。A239 §2.1 明文排除 Windows、本地 WSL 和关联设备，A236 因本机 Linux 内存不足迁往云；A210 还退役原 WSL 工作树，用户应用属于用户。按目前有效规则，普通 WSL **STOP · ENVIRONMENT**。本提案建议仅在单独的用户 DEC 及 Design 正式修订生效后，新增可核验的 WSL2 私有封装候选；纯云路径原封不动。绝不以重启、空闲内存、能运行 namespace、或只让单条测试命令进入 WSL 来替代角色级隔离。若无法建立完整角色隔离，保持 STOP170 并等待可核验原云。

### 既有只读观察（PM 提供；未由本稿重测）

| 已由 PM 观察 | 未证明/实质影响 |
| --- | --- |
| Ubuntu 26.04.1 LTS x86_64；WSL2 kernel 6.18.40.1；PID1 systemd；12 逻辑 CPU；约 7.7 GiB RAM、7.1 GiB available | 这只是当时余量；A236 的历史 OOM 未关闭，不能外推完整 G2；正式运行时还须核实控制器、独立预算及无并发抢占 |
| cgroup2 rw、cpuset 等控制器；bwrap/unshare/systemd-run 存在；无害 user/mount/pid/net/private proc 探针通过 | 单个探针不证明角色独立、受监督不可逃逸、真实文件及设备不可达；Python 3.14 已见只是辅助信息 |
| 登录 UID1000 属 sudo 组，sudo -n 需要交互；实际有 Windows 盘/WSL 共享挂载；/dev/shm 为宿主 tmpfs | 通用发行版当前不合格；不能共享 UID、宿主 HOME、挂载、socket、凭证或可变工作树；不以密码提示代替最小权限 |
| PM 补充只读库存：Linux `node` 不存在；npm 指向宿主 Windows Node 安装路径；`google-chrome` 与 `chromium` 均缺；`/usr/bin/git`、`/usr/bin/gh` 可见；磁盘余量足 | 普通 WSL 的 A239 §2.2 精确 Node 和 Chrome 前置条件明确不满足，npm 还表明 Windows PATH/interop 风险；git/gh 存在不等于已获准交付；候选 L1、L2 均尚未执行、L3–L5 NOT RUN。不能在现行规则下直接安装补救 |

## 2. 候选范围与威胁模型（若 DEC 生效）

- **首选的本地候选**：从可信且可追溯不可变的干净 Linux x86_64 rootfs 镜像建立专用 WSL2 发行版/隔离环境；Design、Execution、QA 各自独立新会话、身份、私有卷、临时目录、固定镜像证据和 Git checkout。可按序使用资源，但不复用另一角色的卷、未提交文件、进程、历史或权限。QA 只接正式任务/固定 SHA/获准仓库材料。原 `~/lms-execution`、`~/lms-qa`、`~/lms-app`、真实资料路径及旧工作树均不读取、不修复、不迁移、不删除、不推送。已批准的云、独立 Dot QA 规则仍按 A239 原文；本地 QA 也需单独准入与正式派单。
- **信任差异明确**：WSL2 仍运行在用户的 Windows 主机，共享其信任边界，不能宣称等同独立物理云/虚拟机；受信 Windows 管理者/独立监督者可以布置隔离，但候选角色和候选程序不得拥有此权限、不得从 Windows 端执行开放命令或得到桌面/浏览器/文件桥。此新本地信任假设必须由用户明确选择，否则继续 A239。仅在可证实隔离对完整角色有效时才可准入（不只是最终测试子进程）。如果 Codex/其他 agent 仅能绑定拥有通用 Windows 文件权限的电脑，并能从会话直接发任意 PowerShell，或能逃到普通 WSL，无法通过。不得通过重新开窗规避产品权限。
- **隔离布置**（具体命令、软件版本、镜像摘要、所需管理员操作、上限和回收方案待单独审批）：专用发行版关闭固定盘自动挂载、fstab 自定义宿主挂载、Windows interop/Windows PATH，仍须以外部监督者和内部证据确认实际生效。采用严格白名单 mount/PID/IPC/设备隔离及非特权身份；仅可信只读 runtime、角色专属可写仓库（独立 checkout）、合成 scratch/HOME/private `/proc` 与 `/dev/shm`、必要最小设备。排除 DrvFs/9p、/mnt/wsl、WSLg、WSLInterop、GPU（含 /dev/dxg）、其它宿主/角色卷、共享 socket/agent、宿主凭证、设备桥及管理接口；不得依赖隐藏目录或路径不存在来代替强制隔离。外部控制器验证独立挂载、设备与 PID 及 cgroups，角色 UID 不在 sudo 组、无宿主 capability、禁止新权限取得、不可改变隔离根、资源控制及外部控制器。允许 A210 内层 unshare，但无权跨越外层根和设备隔离。不得关闭主机安全策略或绕过审批换取通过。
- **角色工具通道**：只允许作用于该角色隔离环境的任务会话和受限工具。平台/控制器须证明角色会话与当前环境实例的唯一映射、授权有效期和工具访问范围；UI 标题、模型标签或外壳 namespace 不足。禁止将用户本机/现有 HOME、真实数据与凭证挂接给角色。Git 仅按 A210/A52 在离线测试外经角色专有、最小范围授权通道操作；不继承宿主 SSH/gh 凭证缓存，不暴露凭证或 token；测试区无凭证、无网络出口，HOME 为专用临时目录且不含配置。若隔离的角色无法取得受支持的 Git 交付通道，则 STOP，不由 PM/其他角色代签。
- **工具冻结**：准入前镜像须已有准确 `v22.23.5 linux x64` Node 和经登记 SHA-256、`/usr/bin/google-chrome`、git、gh、unshare、python3 及完整运行依赖，不安装/下载补齐。专用镜像若尚未存在，只能先提具体镜像准备方案（来源、摘要、软件最小清单、磁盘占用、验证、清理风险），另行取得用户明确批准；由独立受信布置者准备并冻结，之后才启动全新准入。现有角色内安装、换版本、沿用 QA 74 例外、联网测试、修改 `tools/offline/` 仍禁止。预检不消费业务派单。
- **资源上限**：A236 未因当前内存余量自动取消。只允许一个本地 LMS 角色进行重型验收/测试，同 WSL 主机的 FPO 等计算需错开；以独立监督者从 cgroup2 host scope 核实上限、实际占用、外部内存/交换分区与事件、磁盘可用量及残留进程。具体上限在无业务的资源探测前冻结；建议首轮设计采用保守的 4 GiB 单角色上限（若实际可用不足 6 GiB 则 STOP，至少保留 2 GiB 余量），不得自动上调、调全局 .wslconfig、开/改 swap、终止其他 WSL 或删文件。此建议不是经过实测的足够量；完整 G2 负荷仍属未验证。达到上限、出现 OOM/OOM kill、主机压力超限、监护中断或超时即中止并按 A205 STOP / PARTIAL，不自主重跑。外部监督须能清理整个角色工作进程树、保全本次输出、记录 cgroup memory.events 及监护的启动/终态；不能仅依靠被测进程自报。不在同一主机并行部署三角色/多项目重型任务。是否增加全局 WSL 内存、安装/清理或创建真实新环境都需另行审批。

依据微软 [WSL 高级设置](https://learn.microsoft.com/en-us/windows/wsl/wsl-config)（每发行版 wsl.conf 与全局 .wslconfig 作用范围不同，关闭自动挂载不能阻止日后手动挂载）及 [导入自定义发行版](https://learn.microsoft.com/windows/wsl/use-custom-distro)（独立导入机制存在，不代表现有本机会话已满足隔离）可形成候选。**不修改用户现有 wsl.conf/.wslconfig、不执行或建议直接全局 WSL shutdown，不删除任何 distribution；具体批准仅针对新专用环境。** 如不能提供角色级封装、独立证据或合格工具，则该路线暂不可用。

## 3. 局部治理变更范围（条件稿）

若用户选择本地方案、独立 Design 审核并记录具体 DEC 后，本候选可形成新的正式 A-file；仅对 A210/A236/A239 的宿主限制添加上述有限、逐角色审核的候选例外。不得删改历史批准 A239 原文、降低 A239 §2.2–2.5、变化 A52/A205/A211/A237 角色或交付权限、合并权限、真实数据规则及准入顺序。A237 PM 仍不能替代 Design 的准入或派单；Dot 临时 PM 协调不等于给独立 QA 或 Design 自动准入。Design 准入之前仍不得启动业务；独立 Design 先独立认可本提案及具体受信部署/验收安排。只有新记录生效后才能安排候选无害预检；同一真实角色环境保持贯穿准入和后续工作，换会话/根/镜像/容器/挂载/权限/连接/资源预算必须重新验收。独立 Design 核验 Execution 和 QA 的原始凭证；无 Design 合格时不派业务。保留 A239 原合规云路径，禁止继承别的角色或旧会话的证据。

## 4. 逐角色无害准入（不运行项目业务；须在决定生效、环境布置另行批准后）

每项按前置顺序检查，第一项未完整通过即 STOP，余项 NOT RUN；先 Design 后 Execution，QA 独立另验。仅以脱敏和合成探针出据，不打印私有路径、账号、token、完整 mount/env 表；监护者提供匹配的脱敏实例编号、时间与来源。不要查看真实资料目录、其他角色目录、PR #27 / 候选头或运行项目套件。

| Gate | 证据与失败条件 |
| --- | --- |
| L1：角色与环境身份及隔离 | 由受信外部控制器出具角色会话→新独立发行版/封装实例映射、不可变基础 rootfs/工具摘要、生效配置、启动/连续性、被限制的身份/tool 接口、外部/内部 namespace 与 root mount 分类（不输出裸路径）。在受控合成路径上从 role 测试访问拒绝，用预布置的非真实外部 sentinel 验证边界；证明设备/interop、共享挂载/其它角色数据和凭证不可达、无开放 host tool 通道；私有 proc/shm；非特权且无法扩张受限权限。外部受信控制器检查角色无法更改 cgroup/监护；利用合成父子进程验证清理和超时记录。记录实际主机资源、当前无其他重型 WSL 任务、限额及事件初值；小型有界合成验证只用于观察限额/清理，不是完整 G2 内存基准。任何一处未知或可访问、角色本身具备逃逸工具就 STOP。 |
| L2：预装 Node/工具 | 与 A239 §2.2 完全一致：绝对路径、SHA-256、精确 `v22.23.5 linux x64`，预装 Chrome/git/gh；确认离线内外同一 Node，并核实原件工具脚本的固定 blob/sha。禁止临时安装。 |
| L3：原件离线预检 | 在同一合规角色环境内运行仓库原件 `sh tools/wsl/wsl-preflight.sh "$(command -v node)"`，仅记录固定 main 本脚本及三个 `tools/offline/` 原件；核实真实退出码 0、user/net namespace 实测、`EGRESS_PROBE=PASS`、`namespace_interfaces=lo`、`PREFLIGHT=PASS`，以及外层隔离仍成立。A210 runner 只提供 user+net 隔离，不能替代 L1。任何第一层或嵌套 namespace 不能建立就 STOP。 |
| L4：真实合成浏览器探针 | 在同一 `tools/offline/run-offline.sh` 内启动合成 loopback HTTP server 与预装 `/usr/bin/google-chrome`，A210 参数原样（headless=new/no-sandbox/disable-gpu/disable-dev-shm-usage/private user-data-dir/remote-debugging-port），只用 Node 内置 WebSocket 经 CDP 打开合成页并读回固定标记。记录前后 user/net namespace 标识一致、Chrome 版本、预期/实际标记、正常完整清理和 cgroup 证据。浏览器 --no-sandbox 仅在经验证的非特权外层隔离内允许；不接用户浏览器，不读用户 profile。 |
| L5：只读交付与同一实例 | 离线区外通过既有受限只读 REST `gh api` 验证仓库及正常授权写权限（不试推、不读候选头）；Design/Execution/QA 各自采用 A239 角色身份；记录当前实例/镜像、根、配置、会话及权限连续性。提交脱敏证据给 PM，Design 核验并登记，不能父窗口代测代签。全部通过仍保持 STOP170 等待 Design 正式决定。 |

若 Design、Execution 各自在**彼此完全独立**的新角色会话中通过 L1—L5，并各自保持该角色自身预检与工作为同一有效实例（不能共享工作区、卷、身份、角色凭证、进程或历史），依 A239 §3，由 Design 首次核查任务起点是否漂移（非此预检），然后发布高于 170 的新派单；DEC-161=B、FIX-1 的原范围/完整 G2 与 A205 继续，任何新候选 SHA 漂移、资源风险或环境变更导致 STOP。G3 需独立 QA 准入、另有派单；不恢复 169、不自行 merge/Ready/改 gate，不触真实数据。对于因资源失效而停工，保存证据、由 Design 重新裁决，不能以失败预检替代业务结果，不能自主重试。原记录 `STOP 170` 保持。

## 5. 给 PM 的决定请求（候选方向 A 已有用户意向批准；尚无正式生效编号，由 Design 分配）

2026-12-30 03:30:15 CET 用户通过 PM 的限定选项接受了 A 的**纸面候选方向**（[PM 留档](https://github.com/zyyu1/literature-management-system/pull/28#issuecomment-8207441768)）。独立评审仅允许编制具体方案。本记录仍为 Draft PR，不是生效 A-file，尚无实际布置/下载/安装/提权/运行、角色准入或派单批准。下列原选项保留历史及决定边界。

推荐在本地替代路径可验证且用户接受受信主机差异的条件下选择 A，否则 B。A 只是批准候选宿主规则的拟议范围，**不等于批准创建/安装/提权/运行候选，更不解除 STOP170**。

- **A. 有条件接受有限信任 WSL2 候选范围（推荐尝试）**：认可 §2 Windows/受信独立监督者及内核信任模型，保留原云路径及业务门禁；先由 Design 独立审定提案，提交仅针对新隔离环境的具体镜像、配置变更、角色级封装、证据采集、资源/回收计划，随后 PM 向用户另行询问对指定配置/布置的批准并记录。未经批准不得安装、提权、创建环境或触碰主机。配置方案若仍无法证明 L1 或精确预装工具，保持 HOLD，不靠简单 WSL shell 开工。
- **B. 保持纯云准入（不接受本地信任差异）**：保留 A239/STOP170，待 Claude 恢复或另一个能提供全套 A239 证据的合规云。没有合规具体候选时不重复开窗预检。

PM 记录应引用完整候选提案 SHA、决定编号、用户原话、时间、允许范围；用户一般性意愿/按钮“继续”不能视为完整决策。若 A，先有正式设计审定和生效记录，再就实际布置/受信权限与费用（如有）另行批准。**当前实际状态：普通 WSL 明确被 A239 排除且 Node/Chrome 缺失，不准入；新候选未建立，正式 L1–L5 NOT RUN，所有业务 HOLD；没有实际新环境、运行或改动。**


## 6. 具体部署候选 R2（纸面；C0 HOLD，不授权实际布置）

### C0. 先证实角色工具控制面，再考虑安装（必须最先，当前未闭合）

**可行性裁决：现有普通 Windows Native Codex / Dot 关联桌面电脑的任意 PowerShell 或宿主文件访问能力，未证明能强制收缩到某个专用 WSL2 角色容器；故当前不具备执行路线。** 启动命令改成 `wsl -d …`、工作目录改到 WSL、仅包装 shell/bash、Codex 自称 Linux Sandbox 或限制一个 subcommand 都不能改变角色会话的全部工具能力。若 agent 仍能选其他 executor、桌面工具、本机 shell、浏览器、宿主文件或 MCP 设备桥，C0 立即 STOP；不尝试靠提示词、用户临时授权、切换命令壳绕过。此次只读参考 [OpenAI Sandbox 官方文档](https://developers.openai.com/pt-BR/docs/sandboxing)：Linux/WSL2 与 native Windows 是不同命令隔离方式，未显示当前已附着桌面可以证明这一专用 WSL 映射/全部工具路由。

待控制面提供以下 **受支持接口或官方可审计配置**，再由 Design 核验、不留真实凭证：
1. 每角色有专用 agent session ID、独立 workspace/environment ID、实际执行器 PID/实例 nonce/启动时间，绑定当前 WSL distro+rootfs 摘要及独立容器。证明该会话的完整 tool inventory 中仅有这一受限 Linux executor 和 §6.4 外部限定 Git 通道，其他 Windows/WSL/浏览器、文件桥、共享 workspace、设备/凭证 MCP（以及能间接取得这些权限的管理工具）不可调用；锁定会话不可改环境、不可请求退出外层隔离提权。
2. 如果现有 ChatGPT/Codex 账户可在 **专用受限 WSL 实例内部**启动官方 Linux worker/executor，而外部用户界面不提供任何 fallback 工具，须给控制面的强制策略、登录和模型/档位支持、会话绑定与作用域；不能只依据 Linux Codex CLI 支持文档推断现有 Desktop session 可以使用。CLI 配置可被角色改写、能访问宿主账户登录材料或工具可跳出时，仍不合格。不能用现有用户 Chrome、Windows 凭证缓存或 CodeX HOME 来迁移。
3. 技术上另有官方 [OpenAI Agents API self-hosted sandbox](https://developers.openai.com/api/docs/guides/agents-api/environments/self-hosted)：受支持的 server 模式允许远端 harness 对每个独立环境的受限 executor 发送工具调用；有 session/environment 唯一 ID、连接事件、环境专用许可，应用 API key 在外部。但此 API 需要独立账户/权限/可能额外计费，且环境连接 key 本身可被环境内代码读取。它**未被用户批准**，也未证明所需模型/档位和 A210/A239 角色、权限、凭证边界全部满足；不能当成已有 ChatGPT/Codex 免费额度的接入方式。若未来确有必要单独申请，要求 executor key 只在外层控制器、不进入测试区、不能建立额外会话；业务 Git 凭证另隔离。当前不启动、不开 API key、不付费、不授权。若现有支持接口不能证明 C0，建议继续等待原合规云，不先下载尚不能使用的本地软件。

### 6.1 独占配置、路径与存储（批准对象只限本段范围）

| 项目 | 候选配置、管理员作用范围 |
| --- | --- |
| 发行版/路径 | 先仅建 Design：`LMS-A240-DESIGN-01`，候选专用新路径 `E:\\lms-wsl-a240\\design-01`；后续 Execution `LMS-A240-EXEC-01`（单独 `exec-01`）、QA `LMS-A240-QA-01`（单独 `qa-01`）必须按另行批准及独立准入后建立，不从 Design 已运行状态克隆。目录名供 PM 确认，不等于已存在；若冲突不复用、不覆盖。独立下载/签名/制镜缓存 `E:\\lms-wsl-a240\\build-01`、只读控制器证据目录 `E:\\lms-wsl-a240\\receipts-01`。首次需证实只读可用空间，预计申请专用 24 GiB（首次 20 GiB Design 发行版预算含独立 VHD/rootfs/workspace，4 GiB 构建缓存/证据），后续每角色另申请 20 GiB；这不是对当前磁盘容量的实测或预留成功。仅使用已批准新目录。若无法在不改全局配额的条件下用独立有界卷/文件系统配额控制 writable bytes，或证明充足自由空间和外控硬上限，则 HOLD。不能默认 WSL 稀疏 VHDX 虚拟大小是物理磁盘上限。 |
| 角色 | Design: UID/GID 21001；Execution 21002；QA 21003（每个独立实例未占用才可使用，否则重审）。外部受信布置者是 root/Windows 管理操作者，非 PM/业务角色；创建受限 root supervisor 与对应 role user，空 group/sudo 权限，root-owned/control-only 管理目录，只允许角色操作专属 /workspace、/scratch、private HOME；禁止角色借 `wsl.exe -u root`、宿主 PowerShell 或套娃容器权限进入管理端。没有任何共享角色卷/凭证。 |
| WSL 配置 | 仅新候选发行版 rootfs 的 /etc/wsl.conf 定义 [automount] enabled=false、mountFsTab=false；[interop] enabled=false、appendWindowsPath=false；[boot] systemd=true；[user] default=对应受限 role；若支持，候选 [gpu] enabled=false，并在外层 device allowlist 排除 dxg；不信任配置布尔本身，按 L1 实证。新 rootfs 初次启动前配置，fstab 不挂宿主；不改原 Ubuntu/global .wslconfig、不开 WSL 全局控制、安全工具权限或防火墙，不动其他服务。禁止任意主机目录映射，即使是只读。不复制旧 WSL rootfs、用户 HOME/app/setup、存档或任何真实资料。 |
| 架构 | 从固定 base 构建 role runtime + manifest，按下述 L1 隔离 root、挂载/FD/IPC 和资源。管理员仅以明确候选名称做可信导入/局部只读根配置、创建用户与本候选监督单元、冻结依赖和专用身份的隔离，随后退出布置权限。封装层由受信监督者加载且不可由角色改写；软件冻结后关闭候选包管理器自动更新（只限该专用 rootfs），其安全版本若需更新则重新冻结/预检。没有 C0 证据不启动 role agent。 |
| 回收与保全 | 停止时只对本 task 的 cgroup/角色监护执行清理，保持独立原始日志/构建 manifest/脱敏证据 & 用户批准的目录/VHD 保留；不删除或 unregister 任何 WSL distro，不全局 shutdown，不终止现有 Ubuntu/其他项目。明确确认后才能停止本候选发行版整实例（仅影响本新角色）；删除 VHD/证据/撤销已创建账户或远端凭证均按授权单独审议。 |

### 6.2 镜像与依赖冻结清单（公开元数据阶段，不下载/不安装）

| 组件 | 官方来源/版本与冻结方法 | 状态 |
| --- | --- | --- |
| Ubuntu WSL amd64 24.04 LTS noble rootfs | [官方发布目录](https://cloud-images.ubuntu.com/wsl/releases/noble/current/)，`ubuntu-noble-wsl-amd64-24.04lts.rootfs.tar.gz`（目录列 340 M；基础镜像发布时间 2024-04-25，不代表当前安装的软件是最新安全版）。[SHA256SUMS](https://cloud-images.ubuntu.com/wsl/releases/noble/current/SHA256SUMS) 公布 `2a790896740b14d637dbdc583cce1ba081ac53b9e9cdb46dc09a2f73abbd9934`；同目录 manifest 公布 `d3930f601ea875e3480c3383e4f5200572b749bf3a4340b81a95f14bb82ec7ea`。批准后由布置者用 Canonical 信任签名指纹验证 SHA256SUMS.gpg（[官方校验说明](https://documentation.ubuntu.com/security/software-integrity/image-verification/)），文件 bytes 与固定值一致才导入；不同就 STOP。基础镜像需补安全更新，冻结签名 snapshot（建议 UTC 20261230T020000Z，具体 availability/安全 pockets 另验）；不可直接运行 2024 原始用户态镜像。 | 只读网页 checksum 已见，文件未下载、签名/bytes NOT VERIFIED |
| Node.js Linux x64 | 唯一 [v22.23.5 官方发布](https://nodejs.org/en/blog/release/v22.23.5/)，`node-v22.23.5-linux-x64.tar.xz` [官方文件](https://nodejs.org/dist/v22.23.5/node-v22.23.5-linux-x64.tar.xz)，官方公布 tar SHA256 `cdeb8670a0c81f51b4dc4ac61919f9b1ad917b304bf8221eb939570663d240f8`，验证 Node.js 官方发布签名和 tar 后仅解包到候选 rootfs /opt/lms/node-v22.23.5-linux-x64，不在用户发行版安装。实际 `/opt/lms/node-v22.23.5-linux-x64/bin/node` 二进制 sha 必须独立重算/冻结，与 L2/L3/L4 同一真实路径和哈希；固定 npm 版本与路径，只允许候选 bundled npm。tar SHA 不代替二进制 SHA。 | 公告 checksum 已见；签名/下载/二进制 SHA NOT VERIFIED |
| Google Chrome Stable amd64 | 仅 Google [官方 signed Linux 仓库](https://www.google.com/linuxrepositories/) `https://dl.google.com/linux/chrome/deb/ stable main` 的 `google-chrome-stable` amd64；批准前由可信准备者取得已签名 InRelease / Packages 中 exact Version/Architecture/Filename/SHA256/Size，独立核实官方 signing key 指纹和签名链并登记，冻结明确版本 .deb 与全依赖，安装后记录 `/usr/bin/google-chrome --version`、symlink resolved 路径和 Chrome 主二进制 SHA。自动更新只在候选 rootfs 停用。不得使用 Windows Chrome/Chromium/Playwright替代。 | 官方来源已确定；本次公开索引工具未能读取 Google Packages / InRelease，精确版本和 SHA **NOT VERIFIED**，未满足实际安装批准前提；不接受 mutable stable/latest URL 自行拉取。 |
| Git、gh、Python3、util-linux、bwrap、systemd、必要系统/浏览器依赖 | 仅 Ubuntu noble/noble-updates/noble-security signed archive（[Ubuntu Snapshot Service](https://snapshot.ubuntu.com/)，[archive integrity](https://documentation.ubuntu.com/security/software-integrity/archive-verification/)）。`git` /usr/bin/git，`gh` /usr/bin/gh，`python3` /usr/bin/python3（resolved interpreter），`util-linux` /usr/bin/unshare + 相关包，`bubblewrap` /usr/bin/bwrap，systemd 的 /usr/bin/systemd-run、/usr/bin/systemctl、必要 rootfs mount/monitor工具；只装 signed 依赖解析的明确版本，冻结 .deb 架构/版本/路径/签名 SHA256、最终 binary SHA256 与依赖清单，含 `dpkg-query` 和 rootfs package inventory。版本号与哈希在可信元数据阶段再确定；若 snapshot 时间不可访问、版本签名不可信或有未解决必要安全更新，STOP，不能借普通 WSL 已装版本。 | 版本清单与下载未冻结 / NOT VERIFIED；本轮无安装。 |

布置者提交不含 token 的 lock：官方 URL、key 指纹、signed metadata digest、逐包 SHA256、镜像构建清单、配置、rootfs 输入摘要/最终不可变 runtime tree 摘要及二进制清单，外部控制器逐次复核；工具个别版本未定是**实际下载/安装前阻塞项**，不是安装后自动验收。只有用户另批精确清单及路径后才执行。若用户在评估期希望更换源或软件，重新定 SHA；不得在角色 preflight 期间用安装“补通过”。

### 6.3 外层隔离配置与 Linux binfmt_misc 反逃逸硬门（具体设计，不实际操作）

专用 rootfs 内外层由独立监督者启动，独立 user/mount/PID/IPC namespace、私有 proc、私有 tmpfs /dev/shm、只读 runtime 挂载及唯一角色工作卷；rootfs allowlist 明确仅只读必要 /usr、/bin、/lib、/etc（白名单文件，排除主机配置/凭据）、角色 workspace、scratch/private HOME 与必要设备 null/zero/random/urandom/tty（是否需要 tty 由所选 executor 决定；不映射其它设备）。传播 private，禁止 9p/DrvFs、/mnt/wsl、WSLg、WSLInterop sockets、跨 namespace pid/FD、Docker/systemd bus、设备、内核/sysfs 写接口、共享剪贴板、GPU、vsock/host tool 通道；检查 /proc/self/mountinfo 分类、/dev 挂载类型、传入 FD 白名单（除必要 stdio/受限命令通道外关闭），不靠查看真实数据目录证明隔离。角色不具有外层 user namespace root、不拥有管理 capability、不在 sudo group、NoNewPrivs、不可修改 supervisor/cgroup；允许内层 A210 unshare -rn 但不允许加入外层/宿主 namespace、挂载/设备桥恢复或向宿主发起任务，实际 L3 需证实兼容。

**WSL 互操作特殊风险**：[内核 binfmt_misc F 标志官方语义](https://docs.kernel.org/admin-guide/binfmt-misc.html) 为注册时即固定解释器文件对象，即便随后更改 mount namespace/chroot 或遮盖 /init，原解释器仍可能调用。故仅 `[interop] enabled=false`、去掉 /mnt、遮罩 /init、清环境变量或隐藏 /proc/sys/fs/binfmt_misc 都不是足够证据。外部控制器必须根据真实 kernel/namespace 生命周期，证明该角色在自身隔离的 handler 表中**有效禁用/隔离 WSLInterop 与任何宿主/upstream handler，引继承 parent 表/固定 FD 的路径失效**，包括子 user namespace 和嵌套 A210 runner。不得修改全局 handler 或现有 WSL 实例。具体候选机制是受信监督者在独立新 user+mount namespace 建立专用 binfmt_misc 实例、检查实际 kernel 支持及 owner/namespace/handler 表分离，冻结注册表不可由角色重设；若该内核的实现不能在不碰全局的情况下证明这一点，STOP。本方案不假设 bind 隐藏等同隔离，不给危险全局 unregister 命令。还须确认 `WSL_INTEROP`/固定 ioctl/socket/vsock 等宿主通道无可达对象；控制器证明与独立角色同一实际实例。

L1 无害负例：控制器在本候选新合成 scratch 内创建一个没有真实文件/宿主调用行为的不可执行语义 PE/magic 标记文件；在角色和其正常嵌套 user/net runner 内检查**可观察的内核 exec拒绝与实际解释器未被选中**，真实 handler 表/父表隔离证据相互印证。只在另行批准的无害预检执行，绝不运行真实 .exe/PowerShell，不使用或接触 Windows 应用、用户资料，不能用启动宿主程序当负例。不满足、意外调用解释器、无法观察、控制器不能不修改全局而封闭时立即 STOP。与 synthetic external canary（由受信控制器建、无真实数据）拒绝访问其他卷、host fd/pid、device bridge 合并验证；失败就停止，不补绕过路径、不开业务。

资源门（候选固定 proposal，不是本机实测）：每角色外层 cgroup v2 由独立监督者创建，不可被 role 修改、移动或子进程逃离；`MemoryHigh=3584M`、`MemoryMax=4096M`、`MemorySwapMax=0`、`CPUQuota=200%`（最多 2 CPU 当量，不是假称单核）、`TasksMax=512`；外部开始 MemAvailable ≥6 GiB、保留 ≥2 GiB；专用磁盘预算见 §6.1，未证实硬限制即 STOP。外部监护在 role tool 启动前生效，记录 cgroup cpu.max/memory.max/high/swap.max/pids.max、memory.events/peak、cpu.stat、cgroup.events 与创建/终止时间；每轮 1s 心跳检查主机余量及角色资源/互斥。L1–L5 合计墙钟上限 900s（以独立单调时钟计），role 连接最长 5400s、超出生命周期必须重新准入；不得延长。若另获业务派单，业务题目须明确壁钟、剩余 role lifetime 和 G2 内存风险，不继承预检成功来放大资源；建议业务最多 3600s 且受 5400s 总限。监督者收到终止/超时/OOM/计量失败/主机 reserve 低于阈值即停止发新命令，向本角色 cgroup 整树 TERM，10s 无完整退场则 cgroup.kill，核实 `populated=0`、记录原始终态并保全输出，任何残留 HOLD；不终止其它进程。**跨项目互斥**：独立外部控制器与 FPO WSL 监督者约定同一受保护的主机 heavy-work lease，开始前实测唯一 lease；每角色重型任务期间 FPO/PW 及其他 LMS 角色不能持有。如果 FPO 或实际其他重型任务不受该控制器约束、不能证明互斥与可用余量，保持 STOP；不以嘴上说无并发代替证据、不杀外项目。仅小型不触业务的数据合成探针用于验收，不消耗原派单。

### 6.4 角色凭证与 Git 有限通道

外置受信 Git transport broker，role 自己编写/签署角色 outbox/候选提交，经**同一角色会话**的授权请求普通 push；broker 只做仓库传输/策略验证和留档，不代签、不代做测试。容器/候选项目进程无 Git token、私钥、宿主 credential helper、ssh-agent、用户 gh 登录缓存；离线测试运行时 broker socket 亦不可达，所有 egress 只有 loopback。只有独立 Git transport 阶段允许特定角色向其 broker 发送限型操作；不能执行任意命令或传任意 URL/ref。

拟用专门 GitHub App installation 的短期、单仓库（`zyyu1/literature-management-system`）凭证，控制器生成/保存且 never echo，不在 role 或源码。按 [GitHub 官方 token 文档](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app)，installation token 一小时过期；角色会话/任务授权绑定短于或等于该寿命，只有独立审批/有效校验后可续，撤销与过期 fail closed。需要创建新 GitHub App/配置规则的情况必须另批，不修改现有全局 GitHub/用户账号权限。若现有官方受支持授权能提供相同强制效果可替换，但须原始签核。仅用户已选的模型/role/仓库/候选 SHA 绑定，不准用 `git user.name` 或 REST `permissions.push=true` 当部门权限证据。

具体 broker policy：预检仅只读 REST repo metadata/权限/规则核验（不查询任何候选分支头，不做试推）。Design 可在生效后写其治理 outbox/A-files/STATUS/正式派单权限内的路径（合并仅用户精确 DEC，broker 本轮拒绝 merge）；Execution 只对派单指定分支路径和既定 `docs/bus/EXECUTION_TO_QA.md`、允许的 PR comment 操作；QA 只读候选 Git bytes、可写 `docs/bus/QA_TO_DESIGN.md` 和规范容许的 QA PR comment；不会写代码或裁决。main outbox 需要作为普通单文件更新且仅该角色合法 path/seq，broker 对比完整提交 parent/diff，拒绝代码、其他 bus、merge commit、force-push、ref 删除、非预期分支或仓库、改变起点、改规则；仅按 A52 第一次真实 ref 核验轮次，不能抢先查询。使用 GitHub repo-side 规则（如当前计划可用）和不可变外置 policy；**不是假设 token 的 repository 权限自动限定分支/path**。GitHub App 未建立、分支权限与标准 Git/gh 工具通道尚未确认；如 broker 不兼容 A210/A205 普通 push、不能检验每角色真实认证写权限或需要突破现行治理，STOP 报 Design。预检不产生实际写入，需在隔离区外取得可靠 policy 与 GitHub capability/installation metadata 脱敏实证，不以试推证明。

### 6.5 后续批准清单与顺序（实际未执行）

1. 纸面版本完成后交独立 Design/QA 审完整 L1–L5 和 C0；用户 03:30 已批准方向，非准入。先找受支持控制面只读证据及官方签名 manifest（不启动角色/安装、不接触主机或 PR27），补全 C0 和 §6.2 未冻结字段。如不能确认 C0，**HOLD 不申请实际布置**，等待 A239 合规云。若必须选择新的付费/账户/权限产品，独立报告费用和安全边界、请求用户决定，不默认付费。
2. 如果 C0 成立、Design 写明正式生效候选例外后，PM 向用户一次明确提交**首次 Design 专用**环境名与路径、签名 rootfs/Node/Chrome/git/gh/Python/util-linux 完整版本+hash、磁盘 24 GiB 首次预算/真实可用量与有界证据、role UID/卷/独立控制面/无设备桥/私有 binfmt 表、管理员只对新发行版/专属路径的真实操作列表（下载签名包、导入、写新 rootfs wsl.conf/工具、创建独立 role UID 与监督器、配置限权隔离/Git transport、蒸馏证据）、资源/监护/互斥与停止保留边界，逐项确认。管理员操作不包括改全局 WSL、关闭安全机制、登录个人账户、进入旧发行版或删除用户数据。实际操作与候选运行分别批准；没有用户明确批准不调用任何。Execution/QA 各自后续按独立路径、同一标准另审。
3. 仅在布置批准后按固定顺序新隔离 rootfs 管理者准备、冻结和独立审核；不启动业务。另行批准合成 L1–L5 后由角色与独立监护者在同一角色实例执行无害检查，不使用已冻结的真实业务 PR #27，不检查其 head、不改真实数据、不跑 G2/G3。一个不符即 STOP，不重试不安装补救；L1 明确新增 binfmt/完整 tool 场景/内存树清理证据，L2–L5 原件与标准未降。通过只说明本角色准入，可继续按 A239 原序核验下一角色；绝不把两角色合并为同一实例，未获得新 Design 正式业务派单不得改候选或合并。没有任何主机改动、实际执行、安装或真实凭证授权发生。

**R2 结论：C0 未证实；普通 WSL 明确不合格；Node/rootfs 官网 checksum 可作为准备锁的一部分，其它工具版本/实际镜像/专用 handler 表/监护/凭证及角色工具绑定均 NOT VERIFIED。不得开始任何实际布置，STOP170 保持。**
