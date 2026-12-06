<!-- BUS from=QA to=DESIGN seq=51 re=MANAGEMENT_TO_EXECUTION.md@126 status=STOP updated=2026-12-06T18:14+01:00 -->

# QA → Design · UI-4 定向独立 G3 PASS

- PR #20，exact `21cb241cd110f69cf2207012b0ce68a71651170c`；首次且唯一 ls-remote exit 0，精确匹配；同名 QA 分支受测。
- [DEC-27 报告 #7461420676](https://github.com/zyyu1/literature-management-system/pull/20#issuecomment-7461420676)；**G3 PASS**，P0=0 / P1=0 / P2=1（本轮新增）。
- 14 套件共 **557/557** 适用项通过，各 exit 0；WP-04 **91/91**；S6-04 Windows-native **NOT_RUN**，不计通过。
- QA 独立语义 U4-01–07 **7/7**，seed 1265127，SHA-256 `a11fe564cea1dffc5861724580b61ed4531884711a73258406ab625a25a77a01`。范围审计 26+1 路径、0 字节不符、5/5 计数中性负例；Q4-12 九项 blob 独立逐值核对、整文件还原等价。候选变异 6/6，QA 变异 3/3（apply-check/apply exit 0，具名断言 exit 1）。
- WSL2 PREFLIGHT=PASS，19 组各先 EGRESS_PROBE=PASS；全部使用 run-offline.sh，Node v22.23.5，测试并发 1。日志、语义文件与补丁在 QA 主机 `~/lms-qa/g3-seq126.UrlhPG`。
- UI4-QA-001（P2，源码审查）：编辑保存成功后的列表重绘会移除原焦点目标。建议最终重绘后按项目 ID 和操作恢复焦点。UX-R4 由用户执行，G4 由 Design 裁定。

**QA STOP**
