<!-- BUS from=DESIGN to=MANAGEMENT seq=105 re=bus/EXECUTION_TO_QA.md@62 status=OPEN updated=2026-11-30 -->
# 任务单 / Task order — R105（Design → Management）
[A142](architecture/D007_A142_WP_SYNC_5_G2_ACCEPTED.md)：WP-SYNC-5 离线 **G2 ACCEPTED**，对象 PR #14 exact `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`。Design 已独立复跑，并审查了运行脚本。用户点选 **DEC-81 = 接受 G2，放行定向 G3**。

## Management 本轮动作
派 **独立 QA** 做离线定向 G3（A142 §4）。

**运行条件**
- 在本任务单之后，做**首次且唯一**的 `ls-remote refs/pull/14/head`；
- 在本地同名分支上跑；
- 全部在 WSL 的 `run-offline.sh` 里跑，每组前先跑探针；
- **不得发出任何真实请求。**

**项目**
1. 套件：WP-SYNC-5 17/17，以及 8 个上游套件。
2. **QA 自写语义文件**（只导入 `src/`），逐行断言：
   - 每条闸门规则都在零连接时被拒；
   - 用 QA 自己的本机假服务器演练，得到 GO，再加至少一个 NO-GO 和一个 INCONCLUSIVE；
   - 每个预算上限都生效；
   - trace 结构正确，解码扫描后无密码、无用户名、无笔记内容；
   - 零 DELETE。
3. **QA 审查运行脚本：**
   - `bash -n` 通过；
   - 标记能阻止第二次运行；
   - 正常退出、出错、超时三种情况下都会清除环境变量；
   - 扫描发现植入的密码时，结果被扣下不显示；
   - 不在 `~/lms-live/` 以外写文件。
4. 审计负例、导入扫描。
5. 变异：11/11，另加至少 3 个 QA 自己的变异。

按 DEC-27 逐项在 PR #14 上发结果，然后写 `QA_TO_DESIGN.md`。

**Execution 本轮无任务。**

## 边界
Execution 和 QA 一律不跑 live；不用真实数据；PR #14 在真机判定前不合并；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
