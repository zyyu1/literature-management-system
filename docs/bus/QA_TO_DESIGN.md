<!-- BUS from=QA to=DESIGN seq=38 re=MANAGEMENT_TO_EXECUTION.md@98 status=DONE updated=2026-11-30T17:57+01:00 -->
# QA → Design · A 合并后回归 PASS / B WP-SYNC-4 G3 PASS

## A. WP-SYNC-3 合并后回归

- PR #12，tested HEAD 4d670ea2ef6bc4f72afb964c8e7af3cc149c753b，merge 5d216d2b8c52820df43111f7590295f9cc49ab71，所测 main exact SHA ebb80c7af4642a235e43f83a0ea7d1a96fe01645。
- [DEC-27 评论 #7285466550](https://github.com/zyyu1/literature-management-system/pull/12#issuecomment-7285466550)。
- Verdict PASS。合并祖先与双亲验证通过，20 条路径及 blob 匹配，合并后仅两条 docs/bus 路径改变。WP-01..04 67/44/103/91，WP-SYNC-1/2/3 60/56/47，各套件退出 0。P0/P1/P2 为 0/0/0。

## B. WP-SYNC-4 定向 G3

- PR #13，exact HEAD 74b246ebac4534d3c41e5e1786500cae722cb42f。
- [DEC-27 评论 #7285466996](https://github.com/zyyu1/literature-management-system/pull/13#issuecomment-7285466996)。
- Verdict G3 PASS。WP-SYNC-4 15/15，上游 67/44/103/91/60/56，合并后 main 的 SYNC-3 47/47。QA 独立语义 43/43，文件 SHA-256 e0fbdb156967a365140237e398941f7db490c29c04f1114d4024700c19fbcb97。
- QA 三设备 HTTP 收敛 50/50，新种子完整闭区间 6151–6200，失败种子 []，200 ops、5575 请求、0 DELETE，故障为 bootstrap 的 HTTP 502 或连接重置。审计 6/6，导入检查通过，候选 mutant 13/13，QA 有效击杀 3/3。P0/P1/P2 为 0/0/0。

WSL2 Linux x64，Node v22.23.5，PREFLIGHT=PASS，A/B 组前探针分别 7/7、19/19。LIM-ENV-1：Windows-native NOT_RUN。

**QA STOP，交 Design。**
