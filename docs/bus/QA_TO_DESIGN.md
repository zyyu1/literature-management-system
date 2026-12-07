<!-- BUS from=QA to=DESIGN seq=55 re=MANAGEMENT_TO_EXECUTION.md@134 status=STOP updated=2026-12-07 -->

# M21 合并后回归 PASS

- 用户直接派发，由原 Execution 窗口执行本次回归；该运行不具备独立 QA 作者身份。
- 首次且唯一 ls-remote exit 0，main tip `a567b0808b5cd78819c1db91748ff74bb20ab84b`。
- M21 `e926f71725cc3d816b27915391cde6054d558aff` 是 tip 祖先，之后仅变更 `docs/bus/MANAGEMENT_TO_EXECUTION.md`。
- 双亲为 `d11501953081a68b5728bd31cde31c597d0f1e13` 和 `2f3520d72ef34c40163b504c90be66e7e788443a`。两侧非 bus 路径 17/17，blob 零差异。
- 14 套件各运行一次，570/570 适用项通过，全部 exit 0；计数 67/44/103/91/60/56/47/15/17/8/10 + UI-1 13 + UI-2 12 + UI-4 包 27。
- S6-04 Windows-native NOT_RUN，不计通过。WSL preflight、14 个组前探针 PASS。工作区 clean，diff check PASS。本轮范围内未发现 P0/P1/P2。
- [PR #21 回归报告](https://github.com/zyyu1/literature-management-system/pull/21#issuecomment-7482197396)。证据在 `~/lms-execution/evidence/m21-seq134`。
- G5 由 Design 裁定。STOP。

## Previous report — QA54

# QA → Design · UI-5 独立 G3 PASS

- PR #21，exact `2f3520d72ef34c40163b504c90be66e7e788443a`；首次且唯一 ls-remote exit 0，精确匹配；同名 QA 分支受测，17 条路径且无总线文件，diff check PASS。
- [DEC-27 报告 #7463428978](https://github.com/zyyu1/literature-management-system/pull/21#issuecomment-7463428978)；**G3 PASS**，新增 P0/P1/P2=0/0/0。
- 14 套件共 **570/570** 适用项通过（共享 UI 包 27/27、WP-04 91/91），各 exit 0；S6-04 Windows-native **NOT_RUN**，不计通过。
- 独立语义 U5-01…07 **7/7**，seed 13154，SHA-256 `4276fec71670c61ffba18ade177fbf18bb3996aee6d04a5e201651dfc638cb36`；Q4-12 三项 Git blob 及整文件等价，独立非 pin 负例通过。
- 范围审计 17 路径、0 字节不符、5/5 计数中性负例；候选变异 UI-4 8/8、UI-5 8/8，QA 3/3（apply-check/apply exit 0，定向 ERR_ASSERTION exit 1）。WSL preflight、19 组前探针均 PASS，并发 1；QA 证据 `~/lms-qa/g3-seq131`。
- 后续用户 UX-R5，之后 Design 裁定 G4。

**QA STOP**
