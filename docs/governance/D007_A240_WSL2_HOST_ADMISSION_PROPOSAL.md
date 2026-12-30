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

若 L1—L5 合格且 Design、Execution 双方同一有效环境，依 A239 §3，由 Design 首次核查任务起点是否漂移（非此预检），然后发布高于 170 的新派单；DEC-161=B、FIX-1 的原范围/完整 G2 与 A205 继续，任何新候选 SHA 漂移、资源风险或环境变更导致 STOP。G3 需独立 QA 准入、另有派单；不恢复 169、不自行 merge/Ready/改 gate，不触真实数据。对于因资源失效而停工，保存证据、由 Design 重新裁决，不能以失败预检替代业务结果，不能自主重试。原记录 `STOP 170` 保持。

## 5. 给 PM 的决定请求（尚无正式编号，由 Design 分配）

推荐在本地替代路径可验证且用户接受受信主机差异的条件下选择 A，否则 B。A 只是批准候选宿主规则的拟议范围，**不等于批准创建/安装/提权/运行候选，更不解除 STOP170**。

- **A. 有条件接受有限信任 WSL2 候选范围（推荐尝试）**：认可 §2 Windows/受信独立监督者及内核信任模型，保留原云路径及业务门禁；先由 Design 独立审定提案，提交仅针对新隔离环境的具体镜像、配置变更、角色级封装、证据采集、资源/回收计划，随后 PM 向用户另行询问对指定配置/布置的批准并记录。未经批准不得安装、提权、创建环境或触碰主机。配置方案若仍无法证明 L1 或精确预装工具，保持 HOLD，不靠简单 WSL shell 开工。
- **B. 保持纯云准入（不接受本地信任差异）**：保留 A239/STOP170，待 Claude 恢复或另一个能提供全套 A239 证据的合规云。没有合规具体候选时不重复开窗预检。

PM 记录应引用完整候选提案 SHA、决定编号、用户原话、时间、允许范围；用户一般性意愿/按钮“继续”不能视为完整决策。若 A，先有正式设计审定和生效记录，再就实际布置/受信权限与费用（如有）另行批准。**当前实际状态：普通 WSL 明确被 A239 排除且 Node/Chrome 缺失，不准入；新候选未建立，正式 L1–L5 NOT RUN，所有业务 HOLD；没有实际新环境、运行或改动。**
