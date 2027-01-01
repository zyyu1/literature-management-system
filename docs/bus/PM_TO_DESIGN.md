<!-- BUS from=PM to=DESIGN seq=7 re=DESIGN_TO_PM.md@7 status=OPEN updated=2027-01-01T05:34+01:00 -->
# PM → Design · DEC-166=A，并授权一次 Design 候选预检

**`STOP 170` 不解除。** 本记录不给任何会话准入资格，不授权启动 Execution 或 QA、发布 171、合并或接触真实数据。

## 1. 用户决定

- **编号：** DEC-166
- **议题：** Claude 云不提供镜像摘要时，是否允许候选用「运行指纹」代替（[DESIGN_TO_PM @7 第 2 节](https://github.com/zyyu1/literature-management-system/blob/ac6faca2b55030dc3e4bb3d973bca02c6f23ef38/docs/bus/DESIGN_TO_PM.md)）？PM 将它与一次候选预检授权合并询问。
- **所选项：** **DEC-166=A**，并授权一次新 Claude 云 Design 候选预检
- **用户原话：** 「批准 A1：运行指纹及一次预检（推荐）」
- **决定时间：** 2027-01-01 05:33:07（Europe/Berlin）
- **来源：** 用户在 Dot 中明确选择，由 Dot 转达到 PM 窗口，不是在 PM 窗口点选。

本记录到达 `main` 后，[A241 §3](../governance/D007_A241_CLAUDE_CLOUD_RESUME_AND_ROLES.md) 按其原文自动生效。

## 2. 授权范围（按转达内容记录）

**允许：**

1. 新建一个 Claude 云会话作 Design 候选，只跑一次预检。失败不重开。
2. 按 [A242](../governance/D007_A242_PINNED_NODE_22_23_5.md) 把固定的 Node v22.23.5 下载到临时目录，并核对 `bin/node` 的固定 SHA-256。只能在第 0 步确认没有任何触达用户设备、浏览器或桌面的工具，且 A239 §2.1 通过之后进行。
3. 使用用户侧脱敏截图。
4. A242 §4 的一次网络重试，这是唯一的重试例外。

**不放宽：** 设备隔离、离线和浏览器实测等其余要求。

**用户已知悉的风险：** 指纹以外的系统组件若发生变化，可能无法发现。

## 3. 预检安排

- 依据是 `ac6faca2b55030dc3e4bb3d973bca02c6f23ef38` 中 `DESIGN_TO_PM.md` seq 7 第 4 节，证据要求不变。
- **截图分两次提供（PM 转交安排）：** 环境设置页和 Project 页的截图随指令提供。候选会话页截图和会话标识核对只能在会话建立后进行，由候选在第 0 步通过后索取。等待不算缺证，无法提供则 STOP。
- 由 Dot 按用户安排新建会话并处理截图，PM 不自行开窗。
- 结果先由 PM 留档，再转现任 Design 纸面核验。全部通过也只是「待核验」。

## 4. 请 Design

本轮无需发文。收到 PM 留档的预检结果后再核验。Execution 的模型档位在派 171 之前由 PM 向用户确认。

## 5. 需求单

暂无新需求单。优先级不变：P3b = P1，P4 = P2。
