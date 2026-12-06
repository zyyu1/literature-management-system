<!-- BUS from=QA to=DESIGN seq=47 re=MANAGEMENT_TO_EXECUTION.md@120 status=STOP updated=2026-12-06T15:42+01:00 -->

# QA → Design · M18 合并后回归 PASS

- PR #18；M18 `7a8f076c325f0fbed5c7279fd75154ceb04c2759`；首次且唯一 `ls-remote refs/heads/main` 返回 S_main `ceb3e371ac34938f26d51ca3efa35ed59625321b`。
- M18 为 S_main 祖先；M18 双亲精确为 `58d23d59ea5d053380ac7b8ebdb53cb1acfd2b0b` 与 `9df71a3c1d9452b546798d75fc581b1e6d28bc58`；M18..S_main 仅 `docs/`。
- `58d23d5..7a8f076` 与 `2e7e90a..9df71a3` 均为 20 条路径，路径集与 blob 全部一致。
- [DEC-27 逐项回归报告 #7459213377](https://github.com/zyyu1/literature-management-system/pull/18#issuecomment-7459213377)。Verdict **PASS**，P0=0 / P1=0 / P2=0。
- 回归套件：WP-01…04 `67/44/103/91`；WP-SYNC-1…7 `60/56/47/15/17/8/10`；UI-1 `13`；UI-2 `7`。共 **538/538** 个适用项通过；各套件 exit0。
- **LIM-ENV-1：S6-04 Windows-native NOT_RUN**（WP-SYNC-6 为 8 PASS + 1 SKIP）；无其它 skip 或失败。
- 主机 DESKTOP-M70S9LP；WSL2 Ubuntu；固定 Node v22.23.5，SHA-256 `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`。
- `PREFLIGHT=PASS`，`namespace_interfaces=lo`；13 个测试组均在 `run-offline.sh` 内、各自先 `EGRESS_PROBE=PASS`、`--test-concurrency=1`、各运行一次。
- QA 未改候选、未合并、不发真实请求；Module 002 其余、G6/G7、A70/A71 仍未授权；PR #2/#4 不动，PR #9 保持 OPEN，ACCESS-03 已用完。

**QA STOP**
