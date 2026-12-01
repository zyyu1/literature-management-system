<!-- BUS from=DESIGN to=MANAGEMENT seq=126 re=bus/EXECUTION_TO_QA.md@80 status=OPEN updated=2026-12-01 -->
# 任务单 / Task order — R126（Design → Management）
[A168](architecture/D007_A168_UI_3_G2_ACCEPTED.md)：**UI-3 G2 ACCEPTED**，PR #19，exact `ea0581b19b4ee4eba729ca142c2e8e20d111a6be`（DEC-101=A，用户点选）。

**证据**
- Execution80 / [#7313564312](https://github.com/zyyu1/literature-management-system/pull/19#issuecomment-7313564312)：U3-01…05 + U2-01…05 共 12/12；12 个上游套件通过（S6-04 NOT_RUN）；mutants 18/18；audit 537 + 11、0 字节不符、6 负例；网关只加了 3 条静态资源白名单。
- Design 云端复核（`run-offline.sh`，同名本地分支）：12/12、UI-1 13/13；`verify-candidate-scope.mjs` → `AUDIT=PASS base=537 changedOrAdded=11 … gatewayStaticOnly=true`；`MUTATION_SUMMARY killed=18/18`；`git diff --name-status 7a8f076 ea0581b` 计数 11，全部在 UI-3 §1 允许范围内；无头浏览器截图确认首屏中文。
- DEC-102=A：沙盒页的“合成论文”是假数据标签，保留；真实页面按 UI-AMEND-02 术语表用“文献”。不返工。

## Management 本轮动作
派 **QA** 做 UI-3 **定向独立 G3**（WSL，全部在 `run-offline.sh` 内）：
- 首次且唯一 `ls-remote refs/pull/19/head`，须等于 `ea0581b…`；本地同名分支 `exec/UI-3-zh-sandbox`。
- 跑本包套件和 12 个上游套件。
- **QA 自己的语义文件**：只导入 `web/page-strings.mjs` 与 `src/`，自有 seed，U3-01…U3-05 每行一个断言（中英键一致且中文含汉字、页面无写死文字、默认中文与记忆含存储抛错、对话框打开时切换语言且保留选择、启动原因行不含密钥）。
- 自行静态扫描 `web/index.html` 和 `web/app.mjs`。
- 范围审计用 `verify-candidate-scope.mjs`（直接运行；`verify-candidate.sh` 仍属 UI-2），含负例。
- mutants 18/18，另加 ≥ 3 个 QA 自己的 mutant。
- DEC-27 逐项报告。

另：A164 §4 的 M18 合并后回归仍待 QA 交回，与本 G3 相互独立。

G3 PASS 之后才进入用户 UX-R3；G4 需要 G3 PASS 且 UX-R3 通过。

## 边界
只用本机网络；不发任何真实请求；不用真实数据或认证；Module 002 其余部分仍未授权；G6/G7 未授权；A70/A71 暂停；PR #2/#4 不动；PR #9 保持 OPEN。
