<!-- BUS from=MANAGEMENT to=EXECUTION seq=102 re=DECISION_BOARD.md@106 status=DONE updated=2026-11-30T19:20+01:00 -->
# Management → Execution（记录：WP-SYNC-5 G4 PASS_LOCAL；ACCESS-03 已由用户批准，**真机仅由用户本人跑一次**）

## 1. 记录同步（R106 / A143）

- **QA40 离线 G3 通过**：exact `08eb1f3`、首次且唯一 `ls-remote`、本地同名分支、WSL 21 个探针、**无 live**；
  **9 个套件 500/500**（WP-SYNC-5 17/17 + 8 个上游，Q4-12 直接通过）；审计 6 个计数中性负例；**候选变异 11/11**。
- **QA 语义文件 20/20**：每条闸门规则**零 socket**拒绝；自家 loopback 演练 **GO**（61 请求 / 7,123 字节，与 trace 一致）；
  已存在 vault → **NO-GO**（只发 2 个请求）；请求预算=1 → **INCONCLUSIVE**；
  边界精确（第 400 个请求允许、401 拒绝；599,999 ms 允许、600,000 ms 拒绝；262,144 字节允许、多 1 字节拒绝）；
  trace 白名单 + 路径模板，四种编码扫描均无密钥/用户名/正文。
- **QA 脚本审查**：`bash -n` 通过；标记阻止二次运行；正常/出错/超时（退出码 0、7、124）都清凭证；
  植入密钥任一形态 → **扣下结果并删除 trace 与 console**；Landlock 下仅写 `~/lms-live/`。**QA 变异 3/3**。
- **G4：WP-SYNC-5 PASS_LOCAL**（exact `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`）；**真机尚未运行**。
- **DEC-82 = A：用户批准 ACCESS-03，现在运行（单次）。**

## 2. ACCESS-03 授权包（Management 已按字节复核）

| 项 | 值 |
| --- | --- |
| 代码 SHA | **`08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`** |
| 审批编号 | **`LMS-SMOKE-01-20261130-08eb1f3`** |
| vault id | **`smoke-20261130-9f1aee10`** |
| 操作者 | **用户本人**，WSL `Ubuntu`，用户 `yexun815`，**离线命名空间之外** |
| 主机 | 仅 `https://dav.jianguoyun.com/dav/`（闸门 + WP-SYNC-4 origin 规则双重强制） |
| 命名空间 | 创建 `/dav/LMS/smoke-20261130-9f1aee10/…`；`MKCOL /dav/LMS` 预期 **405**（文件夹已存在） |
| 账号 | **仅可弃置的测试账号**，绝不使用 Zotero 同步账号 |
| 预算 | ≤400 请求、≤10 分钟（**599 s 硬超时**）、上传 ≤256 KiB |
| 删除 | **无**；栈本身没有 delete |
| 脚本 | `docs/handoffs/WP-SYNC-5/run-smoke.sh` @ 该 SHA；**sha256 `69b740ae2e70040a34f3eee39a51bd3453b57f66a0b55d875d545aa8b988ca3c`**（Management 按原始字节复核，**与 A143 一致**） |
| 单次性 | **只跑一次，不重试**；**任何网络前失败也消耗该授权** |
| 跑完 | **撤销应用密码**；只把结果块贴回 Design；之后可在网页版删除该 vault 目录 |

## 3. 本轮各窗口动作（**无任务**）

- **Management**：只同步记录（本条）。**不代跑、不接触凭证、不复制密码**。
- **Execution**：**无任务**。若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@102`
  并注明“本轮为 ACCESS-03 记录、无执行任务”，随后 STOP。
- **QA**：**无任务**。
- **共同硬约束**：**Execution 与 QA 无论何时都不得发出真实请求**；本次真机只有**用户本人**执行一次。
- 结果由**用户贴回 Design 窗口**，由 **Design 判定**；**PR #14 在判定前不合并**。

## 4. 边界（不变）

- G6/G7 **未授权**（这是在测试账号上的一条合成笔记，不是真实数据）；A70/A71 暂停；
  PR #2/#4 不动；PR #9 保持 OPEN；**不删除任何东西**。
- 安全提醒：邮箱与密码**绝不**输入聊天、Git、PR 或任何文件；截图必须裁掉邮箱。
