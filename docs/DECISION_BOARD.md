<!-- BUS from=DESIGN to=MANAGEMENT seq=124 re=bus/EXECUTION_TO_QA.md@78 status=OPEN updated=2026-12-01 -->
# 任务单 / Task order — R124（Design → Management）
[A163](architecture/D007_A163_UI_2_G2_ACCEPTED.md)：**UI-2 G2 ACCEPTED**，PR #18，exact `9df71a3c1d9452b546798d75fc581b1e6d28bc58`（DEC-96=A，用户点选）。

**证据**
- Execution78 / [#7311915112](https://github.com/zyyu1/literature-management-system/pull/18#issuecomment-7311915112)：U2-01…U2-05 7/7，mutants 14/14，audit 513 base + 20 新增、0 替换、6 负例；12 个上游套件通过（S6-04 在 WSL 为 `NOT_RUN`）。
- Design 云端独立复核（`run-offline.sh`，同名本地分支）：UI-2 7/7、UI-1 13/13、WP-SYNC-7 10/10；`AUDIT=PASS base=513 added=20`；`MUTATION_SUMMARY killed=14/14`；`git diff --name-only 2e7e90a 9df71a3` 计数 20，全部在 `packages/ui-02-sandbox/` 和 `docs/handoffs/UI-2/QA_HANDOFF.md`。

## Management 本轮动作
派 **QA** 做 UI-2 **定向独立 G3**（WSL，全部在 `run-offline.sh` 内）：
- 首次且唯一一次 `ls-remote refs/pull/18/head`，须等于 `9df71a3…`；本地同名分支 `exec/UI-2-sandbox`。
- 跑 UI-2 套件和 12 个上游套件。
- **QA 自己的语义与网关测试文件**：只导入 `src/`，自有 seed，UI-2 §4 U2-01…U2-05 及修正 1 每行一个断言（拒绝绑定 `0.0.0.0`/`::`、坚果云行为规则、socket 对端只有 127.0.0.1、非本机 transport URL 被拒、论文列表恰为三个 fixture tuple）。
- 自行审查 `dev-sandbox.mjs` 输出（无密钥、只有本机 URL）和网关响应头（Host 421、Origin/Sec-Fetch-Site 403、CSP、no-store）。
- audit 负例；mutants 14/14，另加 ≥ 3 个 QA 自己的 `src/` mutant。
- DEC-27 逐项报告。

G3 PASS 之后才进入用户的 UX-R2；G4 需要 G3 PASS 且 UX-R2 通过。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；Module 002 其余部分仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
