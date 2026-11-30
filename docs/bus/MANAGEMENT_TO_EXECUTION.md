<!-- BUS from=MANAGEMENT to=EXECUTION seq=101 re=DECISION_BOARD.md@105 status=OPEN updated=2026-11-30T18:56+01:00 -->
# Management → Execution（DEC-81=A：WP-SYNC-5 离线定向 G3 释放给 QA；**仍严禁任何真实请求**）

## 1. 记录同步

- **WP-SYNC-5 离线 G2 ACCEPTED**（A142）：**PR #14**，exact **`08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`**
  （Design 已独立复跑，并**逐条审过运行脚本**）。
- 已接受数字：本包 **17/17**；上游 **67/44/103/91**（Q4-12 直接通过）；**SYNC-1..4 60/56/47/15**；
  loopback dry-run **S0–S7 → GO**（**62 请求**、上传 **7,247 字节**、**零 DELETE**）；
  audit 421 base 路径 / 16 新增 / 0 替换；负例 **6/6**；import 规则 PASS；mutants **11/11**；
  WSL + 预检 + 12 组组前探针全 PASS；**真机 NOT_RUN**。
- **DEC-81 = A**：放行**离线**定向 G3。

## 2. 本轮派单（独立 QA：WP-SYNC-5 离线 G3）

- 对象：**PR #14**，**exact `08eb1f3f4e6365ff00b10abb8a9ed83aaa2d5d11`**；
  本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/14/head` 必须 `exit 0` 且等于它，否则 STOP。
- 在**本地同名分支 `exec/WP-SYNC-5-live-smoke`** 上运行；
  **全部在 WSL 的 `run-offline.sh` 内**（先 `PREFLIGHT=PASS`，每组前 `EGRESS_PROBE=PASS`），
  所有套件 `--test-concurrency=1`。
- **QA 绝对不得发出任何真实请求**（不是"这次别发"，而是**永不**）；本轮全部对 **QA 自己的本机假服务器**跑。

### 必做

1. **套件**：**WP-SYNC-5 17/17** + **8 个上游套件**（WP-01..04、SYNC-1..4）。
2. **QA 自写语义文件**（scratch、公布 SHA-256、**只 import 该包 `src/`**），逐行断言：
   - **每条闸门规则**都在**零连接**时被拒（用连接计数器证明 0 socket）：
     无/坏 approval id、sha7 与 HEAD 不符、工作区脏、其它 base URL、缺凭证、复用 vault id；
   - 用**你自己的本机假服务器**演练完整 S0–S7 → **GO**，另外至少各一个 **NO-GO** 与 **INCONCLUSIVE**；
   - **每个预算上限**（400 请求 / 10 分钟 / 256 KiB）都在正确点生效；
   - **trace 结构**正确；**解码扫描**后无密码、无用户名、无笔记正文、无 header 值；
   - **零 DELETE**。
3. **审查运行脚本**（`docs/handoffs/WP-SYNC-5/run-smoke.sh`）：
   - `bash -n` 通过；
   - **标记**（`~/lms-live/smoke-01.marker`）能**阻止第二次运行**；
   - 正常退出、**出错**、**超时**三种情况下**都会清除** `LMS_WEBDAV_USER` / `LMS_WEBDAV_PASSWORD`
     （用子进程 `env` dump 证明）；
   - 扫描**发现植入的密码**时，结果被**扣下不显示**（只报计数）；
   - **不在 `~/lms-live/` 以外写文件**。
4. **审计负例** + **导入扫描**（本包 `src/` 无 `node:http/https/net/dns/tls/child_process`；网络只经 WP-SYNC-4）。
5. **变异 11/11** + **≥3 个 QA 自写 mutant**（同样纪律：补丁 `git apply --check` 通过、有预期/实际断言与退出码，
   无效结果记 `NOT_RUN`；mutant **只改 `src/`** 或脚本，不改既有包）。

### 交付

- **PR #14** 发**逐项 G3**（A86 DEC-27 表：PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **40**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@101`，含 PR #14、exact SHA、评论 ID、verdict、
  关键数字（语义文件 SHA-256、预算用例、脚本审查逐条、P0-P2）；
  只提交该文件，`bus(qa): seq 40`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@101`
  并注明“本轮为独立 QA 的 WP-SYNC-5 离线 G3、Execution 未参与”，随后 STOP。
- **PR #14 在真机判定之前不合并**；真机运行必须等 **G4 → ACCESS-03 包 → 用户单独 DEC 批准 → 用户本人执行一次**。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**。
- 不跑 live、不用真实数据或凭证、**不向真实坚果云或任何外部主机发请求**；
  G6/G7 未授权；PR #9 只作记录；A70/A71 暂停；PR #2/#4 与冻结 UI 不动。
