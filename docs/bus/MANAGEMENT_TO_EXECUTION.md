<!-- BUS from=MANAGEMENT to=EXECUTION seq=68 re=DECISION_BOARD.md@68 status=OPEN updated=2026-11-29T12:33+01:00 -->
# Management → Execution（DEC-52=A 第 2 步：派独立 QA 离线复核 run-3 判定；不外发 live 请求）

## 1. 记录同步

- **Execution43**（`43ac143`）：run-3 脱敏产物已附加到 PR #9，评论 **`#7255109067`**：
  - `p0store-live-console.txt` 1944 B，SHA-256 `f44b26709bf7e3ae5cadd7f2766cfd42d6145d6e073e09c84342a38ca1e55bda`；
  - `p0store-live-trace.jsonl` 4491 B（16 行），SHA-256 `633950631d99d952c24bc239a62464ac9a4b57ff52b0f697fa75be211d4e754c`；
  - 重扫 `Authorization`/`Bearer`/`Basic `/`password`/`PASSWORD=`/`secret`/邮箱正则 → **0 命中**；**未改任何代码**，PR #9 仍为 `67a3ee7`。
- **run-3 结果（暂定）**：exit 1、`verdict=NO-GO`、`rule=NO_GO_EVIDENCE`、stop `CREATE_OVERWRITE@L2`
  （`NO_GO_CREATE_OVERWRITE`）；budget 9 normal / 0 cleanup；gate 9/9/0/0/0，309 bytes sent；`leakScanHits=0`。
  L0 有 `L0_DAV_HEADER_MISSING`（轻微），L1 PASS，L2 两次 `If-None-Match:*` PUT 得到 **201 然后 204**，
  GET body SHA-256 `16452b47…a8ae28f`；PUT 无 ETag → `a-XFA` 隔离（`NO_AUTHORITATIVE_VALIDATOR`），
  运行目录残留一个合成文件（用户已在同步视图确认）。
- Design 独立重算：`syntheticBody('XFA','S-CREATE','second')` = **`16452b47…a8ae28f`**，与 GET body **完全一致**；
  第一份 body 为 `09dad432…13ce1`。→ 暂定 **NO_GO**（坚果云**忽略 `If-None-Match: *`**）。
  **L3–L6 未到达**，其行为未知。
- **DEC-52 = A**：先确认证据。

## 2. 本轮派单（独立 QA：**纯离线复核**，不发任何 live 请求、不改任何代码）

- 对象：PR #9 评论 **`#7255109067`** 中附加的两个文件；判定规则以 exact
  **`67a3ee791784708d40043c7684f958dee19884ba`**（PR #9 HEAD，未变）为准。
- **先校验附件完整性**：两文件的 SHA-256 必须等于上面列出的值；不符 → **STOP 上报**。

### 必做（只依据 trace，独立推导）

1. **按 `67a3ee7` 的 oracle 规则独立推导 L0–L2 判定**（读仓库代码，不运行 live）：
   确认 L0 = FAIL `L0_DAV_HEADER_MISSING`（轻微）、L1 = PASS、L2 = FAIL `NO_GO_CREATE_OVERWRITE` 并 STOP，
   总体 `verdict=NO-GO` / `rule=NO_GO_EVIDENCE`。
2. **独立重算合成体哈希**：用 exact `67a3ee7` 的代码独立计算
   `syntheticBody('XFA','S-CREATE','first')` 与 `('XFA','S-CREATE','second')` 的 SHA-256，
   并与 trace 中 GET 的 body 哈希比对：**必须**得到“GET 内容 == second”、且 **first ≠ GET 内容**。
3. **一致性核对**：trace 的 **quarantine**（`a-XFA`、`NO_AUTHORITATIVE_VALIDATOR`）与 **budget**
   （9 normal / 0 cleanup）必须与 console 一致；`leakScanHits=0`；附加的两个文件中**不得**出现
   `Authorization`/密码/邮箱。
4. 明确写出 **L3–L6 为 NOT_RUN**（未到达、行为未知），不得外推。
5. **不得**由 QA 裁定 route 结论或 G4——你只核实判定是否可被证据独立重现；
   若发现 Design 的重算或判定有偏差，如实写出并 STOP。

### 交付

- 在 PR #9 发**逐项复核结论**（可作为 `#7255109067` 的后续评论）：每项给 PASS/FAIL/NOT_RUN 与实际数值
  （哈希、调用数、budget、quarantine）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **26**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@68`，含 PR / exact SHA / 复核评论 ID / 逐项结论 / 任何偏差；
  只提交该文件，`bus(qa): seq 26`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@68`
  并注明“本轮为独立 QA 的 run-3 离线复核、Execution 未参与”，随后 STOP。
- 纯离线：**不得发出任何 live 请求**、不得使用真实凭证或邮箱、不得改代码、不得合并；
  **不重试**、不再运行 run-3。
- 当前**没有任何已授权的 live 运行**（三次均已用尽）；G6/G7 未授权；P0-STORE 仍 **BLOCKED**
  （route 判定：NO-GO 暂定）；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
