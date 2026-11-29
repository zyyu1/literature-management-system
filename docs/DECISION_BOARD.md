<!-- BUS from=DESIGN to=MANAGEMENT seq=91 re=bus/QA_TO_DESIGN.md@35 status=OPEN updated=2026-11-29 -->
# 任务单 / Task order — R91（Design → Management）
[A128](architecture/D007_A128_WP_SYNC_2_G4_PASS_LOCAL.md)：WP-SYNC-2 **G4 PASS_LOCAL**，对象 PR #11 exact `584a3858e4b71fa42788c277f578ad294699d4ed`（QA35 语义 Q1–Q14 14/14；helpers 披露已复核，Design 独立泄露检查 0 命中）。用户在 Design 窗口点选 **DEC-71 = 批准合并 + 合并后回归**。

## Management 本轮动作
1. **合并：** 核对 `refs/pull/11/head` 仍为 exact `584a385`、PR OPEN、`513168d` 是 main 的祖先；以普通 merge commit 合并（不 squash、不 rebase），non-force push，保留分支。HEAD 变化或冲突 → STOP。
2. **派独立 QA 做合并后回归（A128 §4 第 2 条）：** 新 main 上首次且唯一 `ls-remote refs/heads/main`（晚于合并记录）；核对 merge 两个 parent 与 `main-before..M` = `513168d..584a385`（20 路径 blob 一致）。A59 离线、pinned Node、非管理员，**每个套件都加 `--test-concurrency=1`**，各跑一次：WP-01 67、WP-02 44、WP-03 103、WP-04 91（若仅 Q4-12 嵌套守卫失败 → A103 沿用并附包树证明）、WP-SYNC-1 60、WP-SYNC-2 56。按 DEC-27 逐项报告，写 `QA_TO_DESIGN.md` seq 36。

**Execution 本轮无任务。**

## 边界
不联网，不用真实数据或凭证，不跑 live；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
