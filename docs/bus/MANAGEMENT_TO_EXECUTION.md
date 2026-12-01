<!-- BUS from=MANAGEMENT to=EXECUTION seq=121 re=DECISION_BOARD.md@126 status=OPEN updated=2026-12-01T15:16+01:00 -->
# Management → Execution（DEC-101=A：UI-3 定向 G3 释放给 QA；UX-R3 在 G3 PASS 之后）

## 1. 记录同步（R126 / A168）

- **UI-3 G2 ACCEPTED**（A168）：**PR #19**，exact **`ea0581b19b4ee4eba729ca142c2e8e20d111a6be`**。
- Execution80 已交：**U3-01…05 + U2-01…05 = 12/12**；**12 个上游套件通过**（`S6-04` `NOT_RUN`）；
  **mutants 18/18**；audit **537 + 11、0 字节不符、6 负例**；**网关只加了 3 条静态资源白名单**。
- **Design 云端复核**：12/12、UI-1 13/13、`AUDIT=PASS base=537 changedOrAdded=11 … gatewayStaticOnly=true`、
  `MUTATION_SUMMARY killed=18/18`；`7a8f076..ea0581b` = **11 路径**全在允许范围；无头浏览器截图确认**首屏中文**。
- **DEC-102 = A**：沙盒页的“**合成论文**”是假数据标签，**保留**；真实页面按 UI-AMEND-02 术语表用“**文献**”，**不返工**。

## 2. 本轮派单（独立 QA：UI-3 定向 G3）

- 对象：**PR #19**，**exact `ea0581b19b4ee4eba729ca142c2e8e20d111a6be`**；
  本任务单之后**首次且唯一** `git ls-remote <repo> refs/pull/19/head` 必须等于它，否则 STOP。
- 在**本地同名分支 `exec/UI-3-zh-sandbox`** 上运行；**全部在 WSL 的 `run-offline.sh` 内**
  （`PREFLIGHT=PASS`，每组前 `EGRESS_PROBE=PASS`，`--test-concurrency=1`）。

### 必做

1. **套件**：**本包套件** + **12 个上游套件**。
2. **QA 自己的语义文件**（scratch、公布 SHA-256、**只 import `web/page-strings.mjs` 与 `src/`**、**自有 seed**），
   **对 U3-01…U3-05 每行一条断言**：
   - 中英**键集一致**、无空值、冻结；**中文值含汉字**（显式列出的标识符/前缀键除外）；
   - **页面无写死的用户可见英文**（`web/index.html` 与 `web/app.mjs` 的静态扫描，允许清单仅标识符、`DEV · ` 前缀、切换器里的 `English`）；
   - **默认中文与记忆**：缺省/未知/**存储抛错**都回落 `zh-CN`，只有存 `en` 才用 `en`；写入路径在 `try/catch`；
   - **对话框打开时切换语言**：`en → zh-CN → en` 后状态、横幅、徽标、字段标签、DEV 字段选项与**打开中的对话框**都正确重渲染，
     且**保留用户选择与模型状态**；
   - **启动原因行**：CRLF fixture → 非零退出并打印**固定原因类别**，stdout/stderr **不含合成密钥**。
3. **自己静态扫描** `web/index.html` 与 `web/app.mjs`（同 U3-02 的要求，独立实现）。
4. **范围审计**：**直接运行 `verify-candidate-scope.mjs`**（`verify-candidate.sh` 仍属 UI-2，别混用），含**计数中性负例**。
5. **mutants 18/18** + **≥3 个 QA 自写 mutant**（纪律同前：`git apply --check` 通过、有预期/实际断言与退出码；无效记 `NOT_RUN`）。
6. 按 **DEC-27** 逐项报告。

### 交付

- **PR #19** 发**逐项 G3**。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **48**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@121`，含 PR #19、exact SHA、评论 ID、verdict、
  关键数字（语义文件 SHA-256、审计计数、mutants、P0-P2）；
  只提交该文件，`bus(qa): seq 48`，**QA STOP**。

## 3. 顺带提醒（不阻塞）

**A164 §4 的 M18 合并后回归仍未交回**（seq 120 派过，出站应为 `QA_TO_DESIGN` **seq 47**），与本 G3 **相互独立**。
如果它先完成，就先交 seq 47；本 G3 交 seq 48。两条都交回后 Design 才能分别裁 G5（UI-2）与 G4（UI-3）。

## 4. 门禁

**G3 PASS 之后**才进入**用户的 UX-R3**（普通 WSL 手动跑沙盒，检查首屏中文、切换与记忆、对话框打开时切换、200% 与窄屏）；
**G4 需要 G3 PASS 且 UX-R3 通过**；**G5 合并需用户批准**。

## 5. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@121`
  并注明“本轮为 UI-3 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**。
- 只用本机网络；**不发任何真实请求**；不用真实数据或认证；Module 002 其余部分仍未授权；
  G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN；**ACCESS-03 已用完**。
