<!-- BUS from=MANAGEMENT to=EXECUTION seq=137 re=DECISION_BOARD.md@140 status=OPEN updated=2026-12-07T14:30+01:00 -->
# Management → Execution

**来源:** `docs/DECISION_BOARD.md` seq 140（R140）§Management 动作；授权 `D007_A191_UI_6_G2_ACCEPTED.md`。
**状态:** **UI-6 G2 ACCEPTED**（DEC-120=A）；PR **#22** 保持 OPEN / 未合并（**仍是 draft，本轮不要动它**），
exact HEAD `ad275a7e960bb3e922600b8712f70906063bed94`。

## 本轮派 QA：UI-6 独立 G3（DESKTOP-M70S9LP，`run-offline.sh` 内）

### 前置（硬性）

1. **首次且唯一** `git ls-remote <repo> refs/pull/22/head`，`exit 0` 且**必须等于**
   `ad275a7e960bb3e922600b8712f70906063bed94`；不符或失败 → STOP，不得重试后宣称通过。
2. 本地同名分支 `exec/UI-6-detail-notes`，fetch 到该 SHA，工作区干净。
3. 全部在 WSL `run-offline.sh` 内：`PREFLIGHT=PASS`、每组前 `EGRESS_PROBE=PASS`、
   `--test-concurrency=1`；Node 固定 `~/lms-runtime/node-v22.23.5-linux-x64/bin/node`（记录 SHA-256）。

### 必跑

- **全部套件**，其中 **WP-04 必须 94**（原 91 不变 + 3 项 extraPapers）、**UI 包共享套件 36**；
  WP-01…03、WP-SYNC-1…7、UI-1、UI-2、UI-4、UI-5 各一次；`S6-04` 记 `NOT_RUN`，不得计通过。
- **QA 自己的语义文件**（scratch、自有 seed、公布 SHA-256）：
  只允许 import UI 包的 `src/`（含 `note-model.mjs`、`note-preview.mjs`）、`web/note-strings.mjs`
  与 WP-04 的公开接口；对 **U6-01…U6-07 每行一个断言**，**必须覆盖**：
  1. **预览渲染器的 XSS**：`<script>`、`<img onerror>`、`javascript:`/`data:` 链接、HTML 实体、
     属性注入；数学定界符原样保留；输出确定性；
  2. **保存状态机**：防抖（2 秒）、同一笔记**同时只发一个请求**、保存中的输入**排队不丢**、
     **超时按 unknown：先 GET 再决定，绝不盲 PUT**；
  3. **412 路径**：不覆盖、横幅、逐字段对照、显式二选一（保留我的用新 revision / 使用对方需确认）；
  4. **`extraPapers` 不传时行为不变**（响应/错误/计数与现状一致）。
- 用 **`verify-ui6-scope.mjs`** 审计，含计数中性负例；另核对 WP-03/WP-04 源码字节不变（除授权的 WP-04 新增）。
- **mutants**：UI-6 **9/9** + UI-4 **8/8** + UI-5 **8/8** 复核，
  **另加 ≥ 3 个 QA 自写 mutant**，其中**至少 1 个针对预览渲染器**（如不转义 HTML、放宽链接协议）；
  全部以预期断言击杀，崩溃/超时不算。
- 按 **DEC-27** 出逐项 G3 报告。

### 交付

- 在 PR **#22** 发逐项 G3（引用 exact SHA、各套件计数、WP-04 94、渲染器 XSS 用例、412/超时路径、
  mutant、审计、限制）。
- 写 `docs/bus/QA_TO_DESIGN.md` 下一 seq（**56**，或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@137`，含 PR、exact SHA、评论 ID、verdict、P0/P1/P2、`NOT_RUN`，**STOP**。
- 只提交该 bus 文件到 **main**；**整篇覆写**，不要累加历史段落；提交信息 `bus(qa): seq 56`；绝不 force push。

## 边界

- G3 只读：不改候选、不新增提交到 PR #22、**不把 draft 转 ready**、不 merge。
- **G3 PASS 后**进入 **UX-R6**（届时用户顺带决定“工具栏是否只在当前字段显示”）。
- 只用本机网络；不发真实请求；不用真实数据或认证；不部署。
- 只授权 P3a + `extraPapers`；P3b、P4–P6、P-IMP、G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
- 若发现 P0/P1：如实报告并 STOP，不自行修复。
