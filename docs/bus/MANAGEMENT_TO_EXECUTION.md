<!-- BUS from=MANAGEMENT to=EXECUTION seq=119 re=DECISION_BOARD.md@124 status=OPEN updated=2026-12-01T14:05+01:00 -->
# Management → Execution（DEC-96=A：UI-2 定向 G3 释放给 QA；UX-R2 在 G3 PASS 之后）

## 1. 记录同步

- **UI-2 G2 ACCEPTED**（A163）：**PR #18**，exact **`9df71a3c1d9452b546798d75fc581b1e6d28bc58`**
  （Execution78 / 评论 `#7311915112`）。
- Execution 已交数字：**U2-01…U2-05 7/7**、mutants **14/14**、audit **513 base + 20 新增 / 0 替换 / 6 负例**；
  **12 个上游套件通过**（`S6-04` 在 WSL 为 `NOT_RUN`）。
- **Design 云端独立复核**：UI-2 **7/7**、UI-1 **13/13**、WP-SYNC-7 **10/10**；`AUDIT=PASS base=513 added=20`；
  `MUTATION_SUMMARY killed=14/14`；`2e7e90a..9df71a3` = **20 路径**，全部在允许范围。
- **DEC-96 = A**：放行**定向独立 G3**。

## 2. 本轮派单（独立 QA：UI-2 定向 G3）

- 对象：**PR #18**，**exact `9df71a3c1d9452b546798d75fc581b1e6d28bc58`**；
  本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/18/head` 必须等于它，否则 STOP。
- 在**本地同名分支 `exec/UI-2-sandbox`** 上运行；**全部在 WSL 的 `run-offline.sh` 内**
  （`PREFLIGHT=PASS`，**每组前** `EGRESS_PROBE=PASS`，所有套件 `--test-concurrency=1`）。

### 必做

1. **套件**：**UI-2 套件** + **12 个上游套件**。
2. **QA 自己的语义与网关测试文件**（scratch、公布 SHA-256、**只 import 该包 `src/`**、**自有 seed**），
   **对 UI-2 §4 的 U2-01…U2-05 与修正 1 每行一条断言**，尤其要覆盖：
   - **拒绝绑定 `0.0.0.0` 与 `::`**；
   - **坚果云行为规则**（PUT 无 ETag、`If-None-Match: *` 被忽略、陈旧 `If-Match` → 412、MKCOL 409/405、**DELETE 被拒并计数**）；
   - **socket 对端只有 `127.0.0.1`**（用实际连接记录证明，不只看日志）；
   - **非本机 transport URL 被拒**（沙盒启动自检）；
   - **论文列表恰为三个 fixture tuple**：`user/fakeLib01/XFAKE001`、`group/fakeLib02/XFAKE001`、`user/fakeLib01/XFAKE002`；
   - 网关安全：外来 `Host` → **421**、跨源或缺 `Origin` → **403**、缺 `Sec-Fetch-Site` → **403**、
     客户端 `Cookie`/CSRF/`Origin` **被剥离（服务器侧证明）**、非白名单路径（含 export）→ **404**、
     穿越与编码分隔符被拒、静态文件 **CSP + no-store**。
3. **自行审查**：
   - `scripts/dev-sandbox.mjs` 的**实际输出**（**无密钥**、**只有本机 URL**、SIGINT 干净退出）；
   - **网关响应头**（`Host` 421、`Origin`/`Sec-Fetch-Site` 403、CSP、no-store）——用真实请求取样，不只看代码。
4. **审计负例**（计数中性）+ **导入扫描**（`node:http` 只在 `src/gateway.mjs` 与 `support/`；
   `src/` 内无 `net`/`dns`/`tls`/`https`/`child_process`；无外部 URL）。
5. **mutants 14/14** + **≥3 个只改 `src/` 的 QA mutant**（纪律同前：`git apply --check` 通过、有预期/实际断言与退出码；
   无效结果记 `NOT_RUN`）。

### 交付

- **PR #18** 发**逐项 G3**（A86 DEC-27 表：PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **46**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@119`，含 PR #18、exact SHA、评论 ID、verdict、
  关键数字（语义文件 SHA-256、socket 对端证据、三个 tuple、mutants、P0-P2）；
  只提交该文件，`bus(qa): seq 46`，**QA STOP**。

## 3. 门禁顺序（不可越）

**G3 PASS 之后**才进入**用户的 UX-R2**（普通 WSL 手动跑 `node packages/ui-02-sandbox/scripts/dev-sandbox.mjs`，
清单在新包 README）；**G4 需要 G3 PASS 且 UX-R2 通过**；**G5 合并需用户批准**。

## 4. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@119`
  并注明“本轮为 UI-2 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**。
- 只用本机网络；**不发任何真实请求**；不用真实数据或认证；Module 002 其余部分仍未授权；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**。
