<!-- BUS from=MANAGEMENT to=EXECUTION seq=85 re=DECISION_BOARD.md@88 status=OPEN updated=2026-11-29T21:40+01:00 -->
# Management → Execution（DEC-68=A：WP-SYNC-2 同步周期 G1 派发；新分支、新 PR）

## 1. 记录同步

- **WP-SYNC-1 已完成**：combined **G5 VERIFIED**（A124，merge `4bc5ab3`）；main 上已有第一批同步代码。
- **DEC-68 = A**（用户在 Design 窗口选定）：**写 WP-SYNC-2 规格 / 实现同步周期**。

## 2. 本轮派单（Execution，WP-SYNC-2）

**授权文本:** `D007_A125_WP_SYNC_2_DISPATCH.md`；
**绑定规范:** `docs/handoffs/WP-SYNC-2/DESIGN.md`（全文为准）；
设计来源：`P0STORE2_SYNC_LAYER_DESIGN.md` §1/§2/§4/§7/§8/§11(Q5,Q6,Q7)、`P0STORE2_PER_DEVICE_MODEL.md`、
WP-SYNC-1（`packages/wp-sync-1-oplog-core/`）、runs 1–5 的坚果云事实（A109/A113/A114/A118/A119）。

- **Base：Board88 提交 `513168d`**（先 `git ls-remote origin refs/heads/main` 核实并落盘）；
  **新分支 `exec/WP-SYNC-2-sync-cycle`**；**新 PR 到 `main`**（PR #9 只作记录，**不要动**）。
- **约束**：无网络、无真实坚果云、无真实数据/凭证、无 UI、**无真实磁盘持久化**
  （“磁盘”= 一个能跨模拟崩溃存活的内存对象）；**Node v22.23.5、仅内置模块**；
  **按相对路径 import WP-SYNC-1**；所有异步都走**可注入时钟与调度器**，保证测试确定性。

### 允许新增（穷尽）

**只新增** `packages/wp-sync-2-sync-cycle/` 与 `docs/handoffs/WP-SYNC-2/QA_HANDOFF.md`。
**唯一例外**：若崩溃恢复确实需要，可在 `packages/wp-sync-1-oplog-core/src/replica.mjs`
**只追加一个方法**（如 `restoreLocal(ops)`，**已有行零改动**）并在 WP-SYNC-1 补测试；
此时 WP-SYNC-1 必须保持 **58/58 + 新测试**、mutants **14/14**。
**其他任何文件需要改 → STOP 上报 Design。**

包内模块：

| 模块 | 职责 |
| --- | --- |
| `src/transport.mjs` | 引擎使用的传输接口：`propfind(path, depth)`、`get(path)`→`{status, etag?, bytes?}`、`put(path, bytes, {ifMatch?, ifNoneMatch?})`→`{status, etag?}`、`mkcol(path)`。**不存在 `delete` 方法**（LIM-P0S-4）。凭证来自注入的 provider，**绝不出现在返回值/错误/日志**中 |
| `src/mock-nutstore.mjs` | 内存 WebDAV mock，带 **Nutstore 画像**（§2）与故障钩子（§3）；**记录每个请求**（method、path、条件头、status）供审计 |
| `src/local-store.mjs` | 设备本地持久存储（内存“磁盘”，崩溃后交给新引擎）：全部自有 op、已构建段（状态 `built → uploaded → verified → listed`）、自有已发布 HEAD、每个远端设备已抓取的段名、远端 HEAD ETag 缓存、`seen` 向量；**每条记录写入原子** |
| `src/sync-engine.mjs` | `bootstrap()`、`push()`、`pull()`、`syncNow()` 与触发前端（§4）；持有一个 WP-SYNC-1 `Replica`，崩溃后从本地存储恢复 |

### Mock 画像（规范，须与真实 runs 一致）

MKCOL 需父目录存在否则 **409**，对已存在集合 → **405**；PUT **不返回 ETag**，GET 有 ETag；
**`If-None-Match: *` 被忽略**（create 可能覆盖）；`If-Match` 对**顺序**请求强制执行（陈旧 → **412**），
但**并发**条件 PUT 可能都成功（丢更新）——引擎**绝不能依赖**它（每个装置只写自己的子树）；
**最终可见性**：可配置的延迟（以 mock tick 计），其间对其它设备新文件的 PROPFIND/GET 可能返回旧视图；
凭证被吊销时 **401**；PROPFIND Depth 1 只列子名；**mock 拒绝 DELETE，并把任何尝试计为审计失败**。

### 故障注入（种子化）

丢失响应（PUT 已生效但客户端收到错误/超时）；上传损坏（存储字节与发送字节不同）；瞬时 5xx/超时；
引擎崩溃点（segment PUT 后、GET 回验后、HEAD PUT 前、HEAD PUT 后但本地标记 `listed` 前、pull 中途）；
按设备/文件的可见性延迟。

### 引擎行为（规范，§4）

- **Bootstrap**：MKCOL 链 `/LMS/`、`/LMS/<vaultId>/`、`devices/`、`devices/<id>/`、`ops/`；
  `vault.json`（仅当不存在时写）与自有 `device.json` 各写一次；**幂等**；push/pull 遇到 409 → 重跑一次 bootstrap。
- **Push**（只推自有 op；一次 push 一个段）：
  ① 段名 `seg-<firstSeq>-<rand>.json`——因 `If-None-Match: *` 被忽略，**先 GET 该名**，除 404 外**换名**；
  ② PUT → GET 回验 → 比对 sha256；**不符或丢失响应 → 视为未上传，用新名重试**（坏文件留作孤儿，**不删除**）；
  ③ GET 自有 `HEAD.json`（取 ETag）→ 追加条目与当前 `seen` → 带 `If-Match` PUT（首个 HEAD：不存在则普通 PUT）；
  **412 → 重读重试**（只有本设备写它）；④ 本地把该段标记 `listed`。
  **崩溃后**：`built`/`uploaded`/`verified` 的段从第 ①–③ 步重检；已在远端 HEAD 列出的只标 `listed`；
  未列出的要么重验后列出、要么换新名替代。**不得丢 op、不得复用 seq。**
- **Pull**：① PROPFIND `devices/`；对每个其它设备 GET `HEAD.json`，ETag 与缓存相同则跳过；
  ② 用 WP-SYNC-1 的 `validateHead` 校验，非法 → 本周期跳过该设备；③ 按 **seq 顺序**抓取已列出但未抓的段，
  对照 HEAD 校验后经 `Replica.ingestSegment` 摄入；**某段缺失或不符 → 本周期停下该设备**（其后续段等待），
  **不得部分应用**；④ **仅在成功摄入后**更新 `seen` 向量与 ETag 缓存。未列入任何 HEAD 的文件（孤儿、冲突副本）**忽略**。
- **触发（Q5）**：保存（去抖）、定时器（可注入调度器）、手动 `syncNow()`；**单飞**（每设备最多一个周期同时跑）；
  周期中的触发**合并为一次后续周期**；离线/传输失败 → op 留在队列，**带上限退避**重试。
- **认证（Q6）**：401 → 状态 `AUTH_REQUIRED`，停止所有周期，**在重新调用 `setCredentialProvider()` 之前不重试**；
  凭证**绝不**写入本地存储、日志、错误或报告。
- **范围**：每个请求路径都在 `/LMS/<vaultId>/` 下；设备只写 `vault.json`（一次）、`devices/`、`devices/<ownId>/…`。

### 测试（§5，至少）

**S2-01 mock 保真**（§2 每条规则各一测：PUT 无 ETag、GET 有 ETag、`If-None-Match` 被忽略、陈旧 `If-Match` 412、
MKCOL 409/405、可见性延迟、DELETE 被拒）；
**S2-02 bootstrap**（空库 → 布局；二次运行幂等；409 恢复重跑一次）；
**S2-03 push**（段 + HEAD；GET 回验；损坏上传 → 换名；名字冲突 → 换名；丢失响应 → 换名；自身 412 → 重读重试；`seen` 写入）；
**S2-04 pull**（ETag 跳过；缺段时等待且无部分状态；哈希不符；非法 HEAD 跳过；可见性延迟后收敛；孤儿忽略）；
**S2-05 崩溃恢复**（§3 每个崩溃点 → 用同一本地存储起新引擎 → 不丢 op、不复用 seq、不重复列出、恢复后收敛）；
**S2-06 多设备收敛**（**3 设备、≥200 种子**：随机编辑、冲突、任意设备 resolve、delete-vs-edit、触发、§3 全部故障；
静默后（关故障、每设备同步两次）所有 `state()` 相同、每个 op 都在、冲突保留、
**写审计显示每设备只写自己子树**（加 bootstrap 文件）；报种子列表，失败种子可复现）；
**S2-07 触发**（保存/定时/手动合并；单飞；离线队列与退避；`stop()` 后不再运行）；
**S2-08 认证与安全**（401 → `AUTH_REQUIRED` 且不再请求；凭证不出现在 store/日志/错误/请求记录；
所有路径在 `/LMS/<vaultId>/` 下；**零 DELETE 请求**；**无 `net`/`http`/`https`/`dns` import**）。

**Mutants ≥12**（示例）：跳过 GET 回验；损坏后复用同名；先写 HEAD 再验证；信任 `If-None-Match`；
越过缺段应用后续段；摄入前更新 ETag 缓存；丢掉崩溃恢复重检；重启后复用 seq；写入其它设备子树；
为孤儿发 DELETE；401 后重试；并发跑两个周期。

## 3. 证据与交付（新 PR 最终 exact HEAD 的首轮 G2，DEC-27 逐项）

- diff 仅限 §1（含可选的 WP-SYNC-1 追加方法）；其余全部文件**字节证明**；
- 语法、本包 suite、**WP-SYNC-1 58/58（若有新测试则含）**、上游 **WP-01..04 直接跑并带 `--test-concurrency=1`**
  （主机守卫超时用 **A103 传递规则**）、**在具名分支上跑的审计（含计数中性负例）**、mutants；
- **S2-06 的种子列表与收敛摘要**；
- **A59 离线区间**。
- 然后整份覆写 `docs/bus/EXECUTION_TO_QA.md` 为 seq **52**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@85`，含**新 PR 号**、最终 exact SHA、G2 评论 ID、QA 计划路径
  `docs/handoffs/WP-SYNC-2/QA_HANDOFF.md` 与 `docs/handoffs/WP-SYNC-2/DESIGN.md`（只传路径）；
  只提交该文件，`bus(execution): seq 52`，**EXECUTION STOP**。

## 4. 边界

- **QA 本轮无任务**。不得发出任何 live 请求、不得使用真实数据或真实凭证；
  G6/G7 未授权；**PR #9 只作记录**；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
- 之后流程：独立定向 G3 → Design G4 → **G5 合并需用户批准**。
