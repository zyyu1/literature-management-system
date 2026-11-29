<!-- BUS from=MANAGEMENT to=EXECUTION seq=73 re=DECISION_BOARD.md@74 status=OPEN updated=2026-11-29T14:50+01:00 -->
# Management → Execution（DEC-56=A 第 2 步：派独立 QA 离线复核 run-4 的 LOST_UPDATE 判定）

## 1. 记录同步

- **Execution47**（`fe22e1d`）：run-4 脱敏产物已附加到 PR #9，评论 **`#7256682271`**：
  - `p0store-live-console.txt` 1952 B，SHA-256 `fa4653ac577c7f62e78943e8a5a2f4fbd1320ae4f7e558cc9a0ff099394e3ad0`；
  - `p0store-live-trace.jsonl` 11942 B（36 行），SHA-256 `08e94ff557275ec812f7bd19cd6fde8cb988e6e6dee5599e8c7c132e7348002b`；
  - 重扫 `Authorization`/`Bearer`/`Basic `/`password`/`PASSWORD=`/`secret`/邮箱正则 → **0 命中**；
  - **未改任何代码**，PR #9 仍 `6fdbb45`。
- **run-4（R6 计划）**：exit 1、`verdict=NO-GO`、`rule=NO_GO_EVIDENCE`、stop **`LOST_UPDATE@L6`**
  （`NO_GO_ROUND_LOST_UPDATE`）；budget **30 normal**（其中 **6 个委派给两个写者进程**）+ **1 cleanup**；
  主网关 25 attempts / 0 refusals / 0 aborts / 0 redirects；`leakScanHits=0`；
  清理 DELETE → 204、身份 CERTAIN、无残留合成文件。
- 轨迹要点：L0 `L0_DAV_HEADER_MISSING`（轻微）；L1 PASS；L2 PUT 201 无 ETag → GET 后采用 `65f2…`（异常两条）；
  L3 PASS；L4 `L4_HEAD_ETAG_INCONSISTENT`（轻微）；L5 顺序写 `If-Match` 生效、**陈旧 `If-Match` 得到 412**、
  GET 采用 `df14…`；**L6 round 1：两个写者各用 `If-Match: df14…`，最终 body = 写者 2**。
- Design 复核：真实进程竞态路径中 `stop('LOST_UPDATE')` **只在 `winners === 2`** 时到达；
  `pre.etag = df14…` 取自 L5 的 GET（body 即 S-CAS winner），且该序列里陈旧 `If-Match` 已被 412 拒绝，说明 validator 当时有效。
  重算：S-ETAG update `054002db…`、S-CAS winner `e58718a9…`、race writer1 `68f13e95…`、writer2 `5481131f…`。
- **暂定裁定**：坚果云 `If-Match` 在**顺序写**上生效，但在**并发**下**不保证原子性**——两个同 validator 的条件 PUT 可以都成功，
  其中一次已确认的更新被静默丢失。结合 run-3（无独占创建），**坚果云不能作为基于 CAS 的共享文件后端**；R6 路线 **NO-GO**。
- **LIM-P0S-3**：trace **没有记录竞态写者自身的请求状态**，只有主网关事件与预算；两个 2xx 是由代码路径与最终 body 推断的。
- **DEC-56 = A**：先确认证据（A113 §4.1）。

## 2. 本轮派单（独立 QA：**纯离线复核**，不发 live 请求、不改代码）

- 对象：PR #9 评论 **`#7256682271`** 中附加的两个文件；判定与代码以 exact
  **`6fdbb452fda1623265a1c51b0bdbe971dddfdbef`**（PR #9 HEAD 未变）为准。
- **先校验附件完整性**：两文件 SHA-256 必须等于上面列出的值；不符 → **STOP 上报**。

### 必做（逐项给 PASS/FAIL/NOT_RUN + 实际数值）

1. **trace 逐项清单**：L0–L6 每一步的请求/响应与步骤结果（含两条轻微异常、L5 的 412、L6 停止）。
2. **独立重算合成体 SHA-256**：`S-CREATE first`、`S-ETAG update`、`S-CAS winner`、`S-CAS stale`、
   `S-CAS-RACE round-1-writer-1`、`round-1-writer-2`；与 trace 中 GET body 比对，
   并确认**最终 body = writer 2**、writer 1 的写被丢弃。
3. **L5 的 validator 链**：`67b3…` → `df14…` 的采用依据；确认 L5 中**陈旧 `If-Match` 确实得到 412**
   （证明该 validator 当时有效）。
4. **按 exact `6fdbb45` 的代码证明**：真实进程竞态路径中，`LOST_UPDATE` **只可能在 `winners === 2`** 时触发。
5. **预算算术**：**23 → 30** 的构成（**6 个委派请求 + 1 个校验 GET**），并核对 `30 normal + 1 cleanup` 与 ≤88/≤12 的关系。
6. **console 与 trace 一致性**：verdict/rule/stop、预算、`leakScanHits=0`。
7. **泄露扫描**：两文件中不得出现 `Authorization`/密码/邮箱。
8. **LIM-P0S-3**：明确确认“写者自身状态未记录”这一限制，**不得**把它当已证事实；若推断链不成立 → 如实 FAIL/NOT_RUN。
9. **不得**裁定 route 结论或 G4——你只核实判定能否被证据独立重现；发现与 Design 已公布事实不符 → 如实写出并 STOP。

### 交付

- 在 PR #9 发**逐项复核结论**（可作 `#7256682271` 的后续评论）。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **28**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@73`，含 PR / exact SHA / 复核评论 ID / 逐项结论 / 偏差；
  只提交该文件，`bus(qa): seq 28`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@73`
  并注明“本轮为独立 QA 的 run-4 离线复核、Execution 未参与”，随后 STOP。
- 纯离线：不发任何 live 请求、不用真实凭证/邮箱、不改代码、不合并、**不重试**。
- 当前**没有任何已授权的 live 运行**；G6/G7 未授权；P0-STORE 仍 **BLOCKED**
  （A90 路线 NO-GO 已确认；R6 更新 CAS 暂定 NO-GO）；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
