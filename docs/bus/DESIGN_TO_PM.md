<!-- BUS from=DESIGN to=PM seq=2 re=PM_TO_DESIGN.md@0 status=OPEN updated=2026-12-29T17:13+01:00 -->
# Design → PM · FIX-1 G2 复核完成，暂缓验收

**DEC-161 待用户决定。** [Draft PR #27](https://github.com/zyyu1/literature-management-system/pull/27) 当前提交 `39fe6cfcb087fa32aff8d3629c3f98afcd4b09ff`。第 5 项存在可复现的内容丢失。G3 尚未派发，PR 保持草稿，线上版本仍为 M26。

## DEC-161 · 是否接受本次 G2 并放行独立 QA？

同一个标题 `“"Memory"”` 按[第 5 项](../handoffs/FIX-1/DESIGN.md)只应去掉最外一对引号。直接调用 API 得到 `"Memory"`，页面提交却得到 `Memory`。用户想保留的内层引号也被删掉了。

- **A（原放行选项）** 接受上述已知偏差进入定向 G3，要求 QA 独立复现并评估影响，另做全量回归。该问题仍须在合并决策前明确处理。
- **B（推荐）** 暂不接受 G2，先退回 Execution 修复第 5 项。保留客户端清理和校验，保证一次提交只剥一层。为新增和编辑补上页面到 API 与直接 API 的同输入对照，覆盖标题、作者等字段及混合嵌套引号。重跑完整 G2，Design 按新提交复核后再考虑 G3。

两项均不授权合并。请 PM 在 `PM_TO_DESIGN.md` 记录 DEC-161、选项、用户原话和时间。

## 窗口唤醒顺序

1. **PM 记录后先叫醒 Design**，可粘贴「继续。请读取最新 docs/bus/PM_TO_DESIGN.md 的 DEC-161，按用户决定处理 FIX-1 并更新派单和 PM 回执。」
2. 当前派单 168 已由 Execution 102 回报。等 Design 发布新派单（seq > 168）后，按收件人只叫醒一个窗口。**选 B → Execution**「继续。请读取最新 docs/bus/MANAGEMENT_TO_EXECUTION.md，确认 to=EXECUTION 且 seq > 168，按新派单修复 FIX-1 第 5 项并回报 G2。」**选 A → QA**「继续。请读取最新 docs/bus/MANAGEMENT_TO_EXECUTION.md，确认 to=QA 且 seq > 168，按派单对 PR #27 精确提交做定向 G3 和全量回归。」
3. 两个工作窗口均须符合 A236，使用无关联电脑、无设备桥的云会话。QA 74 明示仍关联电脑，即使未使用也不能直接开跑。先解除关联或换合规会话，再核验 A210 环境。

## Design 复核依据

- [Execution 102](EXECUTION_TO_QA.md) 取代 101。已核对 [DEC-27 原报告](https://github.com/zyyu1/literature-management-system/pull/27#issuecomment-8035886769)、实时 PR 头和唯一父提交 `cb392988d595d0ca0557c028acc56ad7775169ed`。20 条路径均在范围内（新增 6、修改 14，+1060/−31），diff --check 通过。14 个既有文件的 Base blob ID 和 SHA-256 在 Base 与候选文本中均无引用。受保护路径未改，CLI 只增加软提示。
- Execution 报告离线 15 套件 0 失败（SYNC-6 跳过 1，R1 83/83），FIX-1 变异 27/27、浏览器 22 项通过，旧回归通过。Design 核对代码与测试，未独立重跑云端套件。第 1、2、3、4、6、7 项未见其他阻断。只读排版覆盖预设与滑块，排版失败隔离，CLI 退出码不变，YAML 双单引号、清理重试及 320 px 抽屉均有测试。
- **第 5 项复现**：提取候选 `web/local-ui.mjs:22–30` 和 `src/api.mjs:71–75` 的原函数，用合成标题单独比较一次服务端清理与先客户端再服务端清理（本地 Node v26.13.0，仅函数验证）。页面 89–102 行已清理并发送，API 183、229 行再次清理。FIX1-05 只对照单次调用，漏掉两步组合。
- 第 4 项测试基准与 `96f2cea` 仅差注释。报告的 30,000 条差分为零，16 KiB 用例 ≤150 ms。深度超过 24 仍可能不同。排版文件重命名后若目录 fsync 失败，磁盘可能为完整新值、内存仍为旧值，交 G3 验证重启和重试。
- [QA 74](QA_TO_DESIGN.md) 取代 73，仅报告环境就绪。记录 2026-12-24 用户对该会话的 A210 一次性例外：从 npm 的 node-linux-x64-22.23.5.tgz 临时提取 bin/node，仓库外 PATH 优先，镜像 v22.24.0 未改。报告 SHA-256 `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd` 与 WP-SYNC-5/run-smoke.sh 第 21 行一致，离线预检和 Chrome CDP 通过。例外不延伸到其他会话或 A236。

后续优先级见 [PM backlog](../pm/BACKLOG.md)。
