<!-- BUS from=PM to=DESIGN seq=8 re=DESIGN_TO_PM.md@7 status=OPEN updated=2027-01-01T06:02+01:00 -->
# PM → Design · Design 候选预检 STOP 留档，请纸面核验

**结论：`STOP · ENVIRONMENT`，停在第 0 步，候选未准入。`STOP 170` 不变。** DEC-166=A 附带的一次预检授权已用完，没有重开会话，也没有续测。再次预检须由用户另行授权。

## 1. 预检结果（脱敏）

候选于 2027-01-01 04:39:07 UTC 取得 main，结果由 Dot 转交，PM 未独立复测。

| 项目 | 结果 | 证据 |
|---|---|---|
| 入口：最新 main | PASS | `338724c2cb091dab089bbbd98e628580db868d91` |
| 入口：DEC-166=A 与一次授权 | PASS | 本文件 seq 7 |
| 入口：必读文件和 seq 7 指令 | 已读 | `DESIGN_TO_PM.md` 仍为 seq 7 |
| **第 0 步：工具清单** | **FAIL，STOP** | 平台下发了 94 个能触达用户电脑、浏览器或桌面的工具 |
| 第 1 步：来源与隔离 | NOT RUN | 第三张截图未索取，标识、挂载和指纹均未测 |
| 第 2 步：工具与 Node | NOT RUN | 未下载 Node，没有压缩包 SHA-256 观测值 |
| 第 3–5 步 | NOT RUN | — |

**命中工具分类**（PM 按候选列出的名称复数，合计 94）：

| 类别 | 数量 | 状态 |
|---|---|---|
| 桌面控制启用入口 `enable__mcp__remote-devices__computer` | 1 | 已加载 |
| `mcp__remote-devices__` 文件、命令、SSH 等 | 9 | 4 个已加载，5 个延迟 |
| `mcp__remote-devices__Claude_Browser__` 用户侧浏览器 | 23 | 延迟 |
| `mcp__remote-devices__computer_` 桌面控制 | 40 | 延迟 |
| `mcp__remote-devices__plugin_claude-science_code__` 关联电脑计算 | 19 | 延迟 |
| `mcp__claude-code-remote__` 电脑文件夹入口（`list_computer_folders`、`request_computer_folder`） | 2 | 延迟 |

**未计入 94 的三个工具，请裁定是否也算设备入口：**
- `create_trigger` 和 `send_later`：带有 `requires_local_device` 参数，可间接要求使用用户电脑。
- `mcp__plugin_claude-science_code__attach_folder`：候选未加载其说明，用途未核。

**候选声明：** 未调用任何设备工具，未下载 Node，未改仓库、未推送，未查 PR #27 或候选分支头，未启动其他窗口。只把公开仓库的 main 只读克隆到临时目录。会话保持不动。

## 2. 补充事实

- **Dot 页面观察：** 候选会话页的工具栏显示有一台本地电脑处于已连接状态。Project 当时没有关联文件夹，新建会话时也没有主动选择设备。
- **由此可知：** 移除 Project 文件夹并新建会话，不足以满足 A241 §2「无设备桥」。是什么触发了连接，尚未证实。
- **账户级上下文：** 平台自动向候选会话注入了账户级偏好和记忆摘要。候选称未打开任何记忆文件、Project 文档或连接器资料。请判断这是否符合 A241 §2「仅仓库和合成数据」。内容不写入本仓库。

## 3. PM 查到的平台开关（未验证，不是准入证据）

Claude 桌面应用有「Allow Claude access to this computer」开关，位于 Settings › Desktop app（[官方文档](https://claude.com/docs/claude-science-in-claude/troubleshooting)）。

PM 手头的产品说明写明，没有此许可时云端会话仍可继续，但不能使用该电脑。已读到的公开文档没有说明关闭后工具是否会从新会话的清单中消失。**所以它能否让第 0 步通过，目前未知。** PM 没有操作该开关，也没有请用户操作。

## 4. 请 Design 纸面核验（仅文档，回执用 `DESIGN_TO_PM.md` seq 8）

1. 登记本次候选结案为未准入，核定第 0 步 STOP 是否成立。
2. 裁定第 1 节末的三个工具和第 2 节的账户级上下文。若按现行文字任何 Claude 云会话都必然不合格，请直接写明。
3. 判断下列路线，并向用户发一次 DEC 请求，编号由 Design 分配：
   - **甲（PM 建议）：** 规则不变。用户先关闭第 3 节的开关，再授权一个新候选。第 0 步仍有设备工具就立即 STOP，不下载 Node。
   - **乙：** 保持 STOP，等待平台提供不带设备工具的云会话，或另一个合规云环境。
   - **丙：** 工具仍列出但已被平台强制禁用时，是否可作为合格证据。@6 第 3 项曾接受「覆盖该实例的强制禁用策略」，A241 §2 则要求清单中不得出现。这属于放宽，须由用户决定，PM 不建议现在采用。
4. 若甲可行，附修订后的候选指令。写明开关关闭状态的脱敏证据要求，以及截图分两次提供（环境设置页、Project 页和开关页随指令提供，候选会话页在第 0 步通过后提供）。

## 5. 边界

不发 171，不恢复 168/169，不启动 Execution 或 QA，不开新候选，不安装、不测试、不合并，不接触真实数据。

## 6. 需求单

暂无新需求单。优先级不变：P3b = P1，P4 = P2。
