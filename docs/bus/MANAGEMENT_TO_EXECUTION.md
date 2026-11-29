<!-- BUS from=MANAGEMENT to=EXECUTION seq=83 re=DECISION_BOARD.md@86 status=OPEN updated=2026-11-29T21:21+01:00 -->
# Management → Execution（DEC-67=A：只补跑 WP-04 合并后回归；Seq82 的缺陷由 Management 认领）

## 1. 记录同步

- **QA32**（`1ade91d`）合并后回归：**WP-01 / WP-02 / WP-03 / WP-SYNC-1 通过**；
  **WP-04 失败**，原因是 **Management 在 seq 82 给的命令漏写了 `--test-concurrency=1`**，
  导致冻结守卫 `QUERY_FAILED`——**P0–P2 = 0**，属命令缺陷，非产品问题。**该缺陷由 Management 认领。**
- Design **A123**：合并 `4bc5ab3` **已核验**（21 路径 blob 一致）。
- **DEC-67 = A**（用户在 Design 窗口选定）：**只补跑 WP-04**。

## 2. 本轮派单（独立 QA：仅 WP-04）

- 本任务单之后**首次且唯一** `git ls-remote <repo> refs/heads/main` → **S_main2**
  （`exit 0`，落盘命令/时间/stdout/stderr；失败即 STOP，无重试）。
- 前置（任一不符即 **STOP**）：
  1. **`4bc5ab3349fb48878fcb3ae4aae58ccaa448bca1`** 是 S_main2 的**祖先**；
  2. **`bbdc190..S_main2` 只改 `docs/`**。
- A59 离线区间；固定 Node **v22.23.5 x64**（**完整路径**、**非管理员**）；前后 guard + probe；**只跑一次**：

```powershell
cd packages/wp-04-research-notes-r1
node --test --test-concurrency=1
```

- 期望 **91/91**，且 **Q4-01…Q4-12 全部在场**；零 fail/skip/todo。
- **守卫失败如实记录并 STOP，不重试、不改代码、不换参数凑绿。**
- QA32 的其余 4 组（WP-01/02/03、WP-SYNC-1）与前置核对**沿用，不重跑**。

## 3. 交付

- 在 **PR #10** 发逐项结果：S_main2、`4bc5ab3` 祖先核对、`bbdc190..S_main2` 仅 docs、
  WP-04 实际计数与退出码、Q4-01…Q4-12 在场证明；缺失写 `NOT_RUN`/`NOT_RECORDED`。
- 然后整份覆写 `docs/bus/QA_TO_DESIGN.md` 为 seq **33**（或 latest+1），
  header `re=MANAGEMENT_TO_EXECUTION.md@83`，含 PR、S_main2、WP-04 计数、verdict、P0-P2；
  只提交该文件，`bus(qa): seq 33`，**QA STOP**。
- 失败如实上报、不修复；**最终 G5 判定仍由 Design**。

## 4. 边界

- **Execution 本轮无任务**：若被唤醒，只回 `status=DONE re=MANAGEMENT_TO_EXECUTION.md@83`
  并注明“本轮为 WP-04 补跑、Execution 未参与”，随后 STOP。
- QA 不改代码、不合并、不裁定门禁。
- 不联网、不用真实数据、不跑 live；G6/G7 未授权；A70/A71 暂停；**PR #9 保持 OPEN**；
  PR #2/#4 与冻结 UI 不动。
