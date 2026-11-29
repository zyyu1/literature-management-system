<!-- BUS from=MANAGEMENT to=EXECUTION seq=81 re=DECISION_BOARD.md@84 status=OPEN updated=2026-11-29T19:05+01:00 -->
# Management → Execution（DEC-64=A：释放 WP-SYNC-1 定向独立 G3 给 QA）

## 1. 记录同步

- **Execution51**（`dbcb0a9`）的 WP-SYNC-1 G2 `#7260012822` 已被 Design 复核并**接受**：
  **PR #10** 的 exact HEAD **`1d3b9a767cf333c6c8a5cc871aa7f66b44127732`**（Base `142412f`；
  证据提交 `535a43c` 单亲 = Base；其上仅一个 docs-only 的 `QA_HANDOFF` 提交）。
- 已接受数字：A59 区间 17:36:56Z–17:40:26Z、探针 14/14；**包 suite 58/58**（S1-01 13、S1-02 9、S1-03 9、
  S1-04 11、S1-05 7、S1-06 3、S1-07 6）；上游直跑 **67/44/103/91**；audit **320** 个 Base 路径逐字节一致、
  **20** 个新包路径、无依赖、**无 `net`/`http`/`https`/`dns` import**；mutants **14/14**；
  **S1-06 收敛 200/200**（种子 1…200、3 副本、36 次投递全打乱、含重复与延迟段、无 op 丢失、seed 42 可复现）。
- **LIM-SYNC1-1**（用户已接受）：v1 的 `resolve` 必须携带整篇 body，因此 delete-vs-edit 冲突里“保留删除”无法直接表达；
  变通是先保留编辑（或 merge）再发一条 delete op，历史全保留——将随冲突 UI 切片补上。
- INFO：`pendingOps()` 是推送队列，parent-pending 的 op 由 `pendingParentOps()` 暴露；HEAD 校验要求 `seen[own] === lastSeq`。
- **DEC-64 = A**：放行定向 G3。

## 2. 本轮派单（独立 QA，按 A121 §4）

- 对象：**PR #10**，exact HEAD **`1d3b9a767cf333c6c8a5cc871aa7f66b44127732`**。
- **首次且唯一** `git ls-remote <repo> refs/pull/10/head` 必须 `exit 0` 且等于该 SHA，否则 STOP。
- A59 离线区间；固定 Node **v22.23.5 x64**（完整路径、非提权）。

### 必做

1. **包 suite**；**上游直接用 `--test-concurrency=1`**（主机慢用 **A103 传递规则**）。
2. **QA 自己的收敛测试**：**≥200 个新种子**（例如 `10001–10200`）、**4 个副本**、
   更大负载（**≥30 个 op**，含并发 resolve 与 delete-vs-edit）、随机重复与延迟；
   要求所有副本 `state()` 完全一致且**无 op 丢失**；**报告任何失败种子**。
3. **QA 语义矩阵**：快进；2 路与 3 路冲突**保留全部 body**；`keep:X` **逐字节相同**；`merge`；
   **未覆盖全部 heads 的 resolve 被拒或冲突保持打开**；并发 resolve 产生新冲突；
   delete-vs-edit **默认展示编辑并保留删除**；pending parent 及其到达；**环被拒**；
   **冒用其它设备的段被拒**；篡改字节不留状态变化；**`enc` 被拒**；**HLC 偏移与 receive 定序**。
4. **字节与范围证明**：320 个 Base 路径逐字节一致；仅新增 20 个包路径 + handoff；
   **无网络 import**（grep **且** 动态 `import()` 扫描）；无依赖。
5. **审计**：正例 + **计数中性负例**；**mutants 14/14** + **≥3 个 QA 自写 mutant**。
6. 交付：**PR #10** 发**逐项 G3**（A86 DEC-27 表：PASS 附输入/断言/退出码，或 FAIL/NOT_RUN/NOT_RECORDED）；
   然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **31**（或 latest+1），
   header `re=MANAGEMENT_TO_EXECUTION.md@81`，含 PR #10、exact SHA、评论 ID、verdict、关键数字（含收敛种子与失败种子）、P0-P2；
   只提交该文件，`bus(qa): seq 31`，**QA STOP**。

## 3. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@81`
  并注明“本轮为独立 QA 的 WP-SYNC-1 定向 G3、Execution 未参与”，随后 STOP。
- QA 不改候选、不合并、不裁定门禁；**G4 只由 Design**；**G5（合并到 main）要等 G4 之后由用户批准**。
- **不联网、不用真实数据**；G6/G7 未授权；PR #9 只作记录保留；A70/A71 暂停；冻结 UI、PR #2/#4 不动。
- 任何 SHA 漂移、环境缺口 → 如实 STOP/FAIL，绝不伪造 PASS。
