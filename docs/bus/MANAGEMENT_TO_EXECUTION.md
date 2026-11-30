<!-- BUS from=MANAGEMENT to=EXECUTION seq=100 re=DECISION_BOARD.md@104 status=OPEN updated=2026-11-30T18:26+01:00 -->
# Management → Execution（DEC-80=A：WP-SYNC-5 真机冒烟【规格+离线构建】G1 派发；**PR 不合并**）

## 1. 记录同步

- **A140**：同步栈 **SYNC-1..4 已完成**（合并 `4bc5ab3`、`e52a60c`、`5d216d2`、`bbef20a`），
  并把「合并等价性」的措辞精确化。
- **DEC-80 = A**（用户在 Design 窗口选定）：**写第一次真机冒烟运行的规格**并先做**离线构建**。
- 这一片是**两步走**：① 本轮**只做离线部分**（不碰网络）；② 真机运行要等 **G4 → ACCESS-03 包 → 用户单独点选批准 →
  **你本人**执行一次**；每个 approval id **只对一次运行有效，不重试、不跑第二次**。

## 2. 本轮派单（Execution，WP-SYNC-5 离线构建）

**授权文本:** `D007_A141_WP_SYNC_5_LIVE_SMOKE_SPEC.md`；
**绑定规范:** `docs/handoffs/WP-SYNC-5/DESIGN.md`（全文为准）。

- **Base：当前 main（Board104 提交）**；**新分支 `exec/WP-SYNC-5-live-smoke`**；**新 PR**；
  **该 PR 在真机判定之前不合并**（与 PR #9 同待遇）。
- **只新增这三处**：`packages/wp-sync-5-live-smoke/`、`docs/handoffs/WP-SYNC-5/QA_HANDOFF.md`、
  `docs/handoffs/WP-SYNC-5/run-smoke.sh`。**现有包零改动**；**不往 `tools/offline/` 加文件**。

### 必须实现（§2）

| 模块 | 职责 |
| --- | --- |
| `src/gate.mjs` | **真机闸门，所有检查在任何 socket 之前**，任一失败即拒绝运行：`LMS_LIVE_APPROVAL_ID` 必须匹配 `^LMS-SMOKE-01-\d{8}-[0-9a-f]{7}$` 且其 **sha7 等于当前 checkout 的 HEAD**；工作区必须**干净**；base URL 必须**恰为** `https://dav.jianguoyun.com/dav/`；vault id 必须是**全新**的 `smoke-<yyyymmdd>-<随机 8 hex>`；用户与密钥**只能**来自环境变量 `LMS_WEBDAV_USER` / `LMS_WEBDAV_PASSWORD` 且非空 |
| `src/smoke.mjs` | 双"设备" A/B 同进程场景：各自 `LocalStore`、`SyncEngine`、`NoteService`，加 WP-SYNC-4 `createHttpTransport` 与内存凭证库（本冒烟两设备同一个应用密码；每设备密码是以后的事）。**S0** bootstrap A、B；**S1** A 建一条包含 WP-04 全部文本特性的笔记（TAB、CRLF、CJK、emoji、Markdown）；**S2** A 同步；**S3** B 轮询直到看见该笔记，校验**字节一致**与 revision；**S4** A、B 并发编辑并各自同步；**S5** 两设备看到**同一个冲突**；**S6** B 按 fields resolve；**S7** 两设备收敛到单一 head。可见性轮询用**有上限的指数退避**，每次等待**最多 120 s** |
| `src/budget.mjs` | 硬上限：**≤400 个 HTTP 请求**、**≤10 分钟**、**上传总量 ≤256 KiB**；触顶即判 **INCONCLUSIVE** 并停止 |
| `src/trace.mjs` | trace 每条含 seq、device、method、**路径模板**（vault id 换成 `<vault>`）、status、ms、step；**不得**含密钥、用户名、笔记正文、任何 header 值。每步 PASS/FAIL/NOT_REACHED；总判定 **GO**（S0–S7 全 PASS）/ **PARTIAL** / **INCONCLUSIVE**（预算、超时或网络）/ **NO-GO**（语义 FAIL） |
| `support/` | 仅测试用：离线 harness 对 WP-SYNC-4 的 loopback 假服务器以 **dry-run 模式**跑同一场景，用 loopback HTTP 与固定的合成 approval id |
| `docs/handoffs/WP-SYNC-5/run-smoke.sh` | 用户用的 WSL bash 脚本，按序：① `~/lms-live/smoke-01.marker` 一次性标记（存在即停）；② clone、checkout **exact SHA**、校验树干净；③ 固定 Linux Node **完整路径**并校验 sha256；④ 用 `read -s` **隐藏输入**邮箱与应用密码；⑤ 只 `export` 给子进程；⑥ 在 `trap … EXIT` 里 **`unset`** 两者；⑦ **在离线命名空间之外**跑真机（HTTP 传输的 origin 规则把目标限制在坚果云）；⑧ 事后对 trace 与控制台做**泄漏扫描**（邮箱与密码的**明文、URL 编码、base64** 三种形态，**只报计数**）；⑨ 输出一段供用户粘贴的结果块 |

### 测试（§3，全部离线、在 WSL `run-offline.sh` 内对 loopback 假服务器跑）

**S5-01 闸门**（无/坏 approval id、sha7 不匹配、脏树、其它 base URL、缺凭证、复用 vault id —— 每条都在 socket 之前被拒；
**连接计数器证明零 socket**）；
**S5-02 dry-run GO**（含可见性延迟的完整 S0–S7 → **GO**；trace schema 精确；**解码扫描**证明无密钥/用户名）；
**S5-03 判定**（注入结果 → **PARTIAL**、**INCONCLUSIVE**（触顶预算、超 120 s、reset 风暴）、**NO-GO**（字节不符、无冲突、不收敛））；
**S5-04 预算**（每个上限都在正确点停止；请求计数精确）；
**S5-05 运行脚本**（`bash -n`；假的 node 路径在真实流程外被拒绝；标记阻止第二次运行；
正常与错误退出都会 `unset`（用子进程 `env` dump 证明）；泄漏扫描在三种形态下都能发现植入的密钥且**只报计数**）；
**S5-06 零 delete**（任何 trace 里都没有 DELETE；传输层没有 `delete` 方法）。

**Mutants ≥10**（示例）：跳过 sha7 校验；允许其它 base URL；记录 header 值；跳过 `unset`；无请求上限；
把超时当 GO；复用 vault id；把用户名泄进 trace；S3 跳过字节比较；不检查标记。

## 3. 证据与交付（新 PR 最终 exact HEAD 的首轮 G2，DEC-27）

- **全部在 WSL 的 `run-offline.sh` 内**：先 `wsl-preflight.sh` → `PREFLIGHT=PASS`；每组前探针 → `EGRESS_PROBE=PASS`；
  所有套件 `--test-concurrency=1`；
- 内容：语法、本包 suite、**八个上游套件**（WP-01..04、SYNC-1..4）、审计（具名分支 + 计数中性负例 + import 规则：
  本包 `src/` 内不得 import `node:http/https/net/dns/tls/child_process`，网络只经 WP-SYNC-4）、mutants；
- **既有包未变的字节证明**；报 `LIM-ENV-1：Windows-native NOT_RUN`；
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **62**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@100`，含新 PR 号、最终 exact SHA、G2 评论 ID、QA 计划路径
  （`docs/handoffs/WP-SYNC-5/QA_HANDOFF.md` 与 `DESIGN.md`，只传路径）；
  只提交该文件，`bus(execution): seq 62`，**EXECUTION STOP**。

## 4. 边界（这一片最要紧）

- **Execution 与 QA 任何时候都不得发出真实请求**——不是"这次别发"，而是**永不**；
  真机运行必须等 **G4 → ACCESS-03 包 → 用户单独 DEC 批准 → 用户本人执行一次**。
- 不用真实数据；G6/G7 **未授权**；ACCESS DEC 之前不跑 live；PR #9 只作记录；A70/A71 暂停；
  PR #2/#4 与冻结 UI 不动；**不往 `tools/offline/` 加文件**。

## 5. 用户可提前准备（不急，运行前再做也行）

- **U-S1**：在**测试账号**（绝不是 Zotero 同步账号）的坚果云网页版建一个空的顶层文件夹，名字**恰好** `LMS`；
- **U-S2**：在坚果云桌面客户端里把 `LMS` **排除出桌面同步**（桌面客户端不得碰这个 vault）；
- **U-S3**（运行前才做）：**临时新建一个应用密码**，只输入脚本的隐藏提示，**跑完立刻撤销**；
- **U-S4**（跑完）：可在网页版删除 `/LMS/<vaultId>/`；同步栈自身**从不删除任何东西**（LIM-P0S-4）。
