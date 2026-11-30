<!-- BUS from=MANAGEMENT to=EXECUTION seq=89 re=DECISION_BOARD.md@93 status=OPEN updated=2026-11-30T14:25+01:00 -->
# Management → Execution（DEC-73=A：WP-SYNC-3 笔记接入同步层 G1 派发；新分支、新 PR）

## 1. 记录同步

- **A129**：**WP-SYNC-2 combined G5 VERIFIED**（merge `e52a60c`；六套件回归 5 项精确 + WP-04 的 Q4-12 按 A103 沿用）。
- **A130**：总体进度约 **50%**——WP-01..04 已合并、按设备路线 **GO**、WP-SYNC-1/2 已在 main。
- **DEC-73 = A**（用户在 Design 窗口选定）：**WP-SYNC-3：把研究笔记接入同步层**。

## 2. 本轮派单（Execution，WP-SYNC-3）

**授权文本:** `D007_A130_WP_SYNC_3_DISPATCH.md`；
**绑定规范:** `docs/handoffs/WP-SYNC-3/DESIGN.md`（全文为准）；
输入：WP-04 笔记契约（`packages/wp-04-research-notes-r1/README.md`：五字段 schema、文本规则、已保存版本导出）、
WP-SYNC-1（`packages/wp-sync-1-oplog-core/`）、WP-SYNC-2（`packages/wp-sync-2-sync-cycle/`）、
`P0STORE2_PER_DEVICE_MODEL.md` §7、`P0STORE2_SYNC_LAYER_DESIGN.md` §5–§7 与 §11。

- **Base：当前 main `6fc4a71`**（先 `git ls-remote origin refs/heads/main` 核实并落盘）；
  **新分支 `exec/WP-SYNC-3-notes-bridge`**；**新 PR 到 `main`**（PR #9 只作记录，**不要动**）。
- **约束**：无网络、无真实坚果云、无真实数据/凭证、**不起 HTTP 服务**、无 UI；
  Node **v22.23.5**、仅内置模块；对 WP-02 / WP-04 / WP-SYNC-1 / WP-SYNC-2 只做**只读相对 import**；
  **对所有既有包零改动**——确有需要 → **STOP 上报 Design**。

### 允许新增（穷尽）

**只新增** `packages/wp-sync-3-notes-bridge/` 与 `docs/handoffs/WP-SYNC-3/QA_HANDOFF.md`。

包内模块：

| 模块 | 职责 |
| --- | --- |
| `src/note-id.mjs` | 论文元组 `(ownerScope, libraryType, libraryId, itemKey)`，用 WP-02 `catalog.mjs` 的正则校验 → `noteId = "rn:" + sha256(canonicalJson(tuple)) 前 40 hex`；**确定性**、每设备一致、匹配 WP-SYNC-1 的 `NOTE_ID_RE` |
| `src/note-body.mjs` | body 编解码 `{schema:"lms.research-note.v1", paper:{四元组}, fields:{五键按 WP-04 顺序}}`；**封闭 schema**；WP-04 文本规则在**创建 op 之前**执行（恰好五键、字符串、无孤立代理、无 U+0000、单字段 ≤16 KiB 且合计 ≤48 KiB UTF-8、**字节保真不做归一化**）；每条规则独立原因码。来自其它设备且不符合本编解码的 body **不渲染为笔记**，而是报为“不可读版本”（§3） |
| `src/note-service.mjs` | 基于一个 `SyncEngine` 的 `NoteService`（§3） |
| `src/export.mjs` | 已保存版本的 Markdown 导出：**import 复用** WP-04 的 `buildResearchNoteMarkdown` 与 `exportFilename`（**不复制**）；元数据取自 WP-02 fixture 目录 |
| `scripts/verify-candidate-scope.mjs`、`scripts/mutation-check.mjs` | 审计（分支 `exec/WP-SYNC-3-notes-bridge`，含计数中性负例）与变异测试 |

### Note 服务语义（规范，§3）

- **`read(tuple)`** 返回三者之一：`{exists:false}`（无笔记，或唯一 head 是无冲突的删除）；
  `{exists:true, fields, revision}`（`revision` 为不透明 versionId）；
  `{exists:true, conflict:true, fields, revision:null, versions:[…]}`——此时 `fields` 与 `default` 遵循
  **WP-SYNC-1 默认 head 规则（编辑胜过删除）**；`versions` 列出**每个 head** 的
  `versionId` / `kind`（edit|create|resolve|delete）/ 其 fields（删除为 `null`）/ 产生者 `deviceId` 与 `hlc` /
  编解码失败的 `readable:false`；**顺序确定且每设备一致**。
- **`write(tuple, fields, {create:true} | {ifRevision})`**（WP-04 语义映射到 op）：
  create 要求当前无笔记（不存在或已删除），否则 `NOTE_EXISTS`；
  update 的 `ifRevision` 必须等于**唯一**当前 head，否则 `STALE_REVISION` 并给出 `currentRevision`；
  **冲突中任何写 → `NOTE_IN_CONFLICT`（不产生 op）**；字段非法 → 对应编解码原因码（不产生 op）；
  成功则**恰好产生一个** WP-SYNC-1 op 并调用 `engine.notifySave()`（Q5 保存触发）；返回 `{revision}`。
- **`resolve(tuple, {keep: versionId} | {fields})`**：可从**任何设备**发起（模型 §8）；
  `keep` 必须指向当前 head（本切片**不允许**保留不可读或删除 head，keep-delete 仍属 **LIM-SYNC1-1**）；
  `fields` 是经编解码校验的整篇合并；产生**一个** resolve op，之后该笔记只有一个 head。
- **`delete(tuple, {ifRevision})`**：在唯一当前 head 上产生删除 op；**远端删除只是墓碑，不删任何远端文件**（LIM-P0S-4）。
- **`conflicts()`**：所有处于冲突的笔记，顺序确定。
- **`export(tuple)`**：仅限单一可读 head；无 → `NO_SAVED_NOTE`；冲突 → `NOTE_IN_CONFLICT`；**永不写状态**。
- **`list()`**：所有存在笔记的 tuple 与 revision。
- **重启**：用恢复后的引擎（WP-SYNC-2 本地存储）新建 `NoteService` 状态相同；
  **不**继承 WP-04 的 ledger、隔离与故障控制（那些属后续 HTTP 层）。

### 测试（§4，至少）

**S3-01 note id**（跨设备确定；≥1000 随机元组无冲突；非法部分被拒；WP-02 fixture 论文映射到合法 id）；
**S3-02 body codec**（WP-04 全部文本规则含字节保真：TAB/CR/LF/Markdown/U+0001 保留；边界 ±1；封闭 schema；
畸形远端 body → 不可读版本，不崩溃也不渲染）；
**S3-03 本地写读**（create、update、`NOTE_EXISTS`、`STALE_REVISION`、delete、删除后再 create；
每次成功写恰好一个 op；失败写不产生 op）；
**S3-04 两设备同步**（A 写 → 同步 → B 读到相同 fields 与 revision）；
**S3-05 冲突**（A、B 并发编辑 → 同步后两设备都 `conflict:true`、两个版本、顺序与默认一致；写被拒 `NOTE_IN_CONFLICT`；导出被拒）；
**S3-06 任意设备 resolve**（C 上按 `keep` 与按 `fields` resolve → 同步后每设备单一 head；
两设备并发 resolve → 产生新的冲突（WP-SYNC-1 规则），之后仍可解决）；
**S3-07 delete vs edit**（默认显示编辑；删除版本 `fields:null`；keep-delete 被拒（LIM-SYNC1-1）；**无远端 DELETE 请求**）；
**S3-08 重启**（同步中途按 WP-SYNC-2 钩子崩溃并重启 → 恢复后 `read`/`list`/`conflicts` 相同）；
**S3-09 导出**（同一元数据与字段下与 WP-04 渲染器**逐字节相同**；拒绝情形按 §3）；
**S3-10 收敛**（**3 设备、≥200 种子**：随机笔记写、冲突、resolve、删除与同步，**开着 WP-SYNC-2 故障**；
静默后每设备的 `list()`、`conflicts()`、每 tuple 的 `read()` 完全一致，且**任何被接受的写都不丢失**）。

**Mutants ≥10**（示例）：非规范元组生成 noteId；跳过某条文本规则；归一化换行；允许冲突中写；
渲染不可读 body；版本顺序不确定；允许 keep-delete；导出冲突笔记；失败写仍产生 op；跳过 `notifySave`。

## 3. 证据与交付（新 PR 最终 exact HEAD 的首轮 G2，DEC-27 逐项）

- diff 仅限 §2，并**逐字节证明所有既有包未变**；
- 语法、本包 suite、**WP-SYNC-1 60/60**、**WP-SYNC-2 56/56**、**WP-01..04 直接跑且每个都加 `--test-concurrency=1`**；
- **在具名分支上跑审计（含计数中性负例）**；mutants；**S3-10 的种子列表**；
- **A59 离线区间**。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **53**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@89`，含**新 PR 号**、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/WP-SYNC-3/QA_HANDOFF.md` 与 `docs/handoffs/WP-SYNC-3/DESIGN.md`（只传路径）；
  只提交该文件，`bus(execution): seq 53`，**EXECUTION STOP**。

## 4. 边界

- **QA 本轮无任务**。不得发出任何 live 请求、不得使用真实数据或凭证；**不起 HTTP 服务**；
  G6/G7 未授权；PR #9 只作记录；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
- 之后流程：独立定向 G3（**QA 的语义文件不得 import 包内测试辅助文件**——A127/A128 教训）→ Design G4 →
  **G5 合并需用户批准**。
