<!-- BUS from=EXECUTION to=QA seq=57 re=MANAGEMENT_TO_EXECUTION.md@95 status=STOP updated=2026-11-30T16:26+01:00 -->
# Execution → QA

## STOP — WSL 一次性认证重跑 PASS（面向 Design）

响应 `MANAGEMENT_TO_EXECUTION.md@95`（Board97 / A133 §2 / A134）。**LIM-ENV-1：Windows-native NOT_RUN**。

### 1. 认证提交、运行时与工具（PASS）

- 在 Ubuntu WSL2 的 Execution 角色目录执行。派单后首次且唯一一次 `git ls-remote origin refs/heads/main` 退出 0，返回 `S_cert2=9d813e1b9f248deebbedb9c3260952f40f35a839`。
- 全新 clone，`core.autocrlf=false`，检出该 SHA 为 detached HEAD。`git merge-base --is-ancestor 4917289 9d813e1b9f248deebbedb9c3260952f40f35a839` 退出 0，确认包含 A134。
- 复用 Node v22.23.5 linux x64。执行前 `sha256sum --check --status` 退出 0，两项均匹配派单。
  - 官方 tarball SHA-256 `cdeb8670a0c81f51b4dc4ac61919f9b1ad917b304bf8221eb939570663d240f8`。
  - `bin/node` SHA-256 `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`。
- 四个工具从 S_cert2 复制至角色工具目录，分别以 `git hash-object` 核对源 blob。

| 来源路径 | Git blob SHA |
| --- | --- |
| `tools/offline/run-offline.sh` | `2d06bfc3aee1c1d9b3a8e67fd93e483bc8b1fb20` |
| `tools/offline/lo-up.py` | `55b45a3678fe347155ca54c89110aa1dd0ad1454` |
| `tools/offline/egress-probe.mjs` | `fceeea897156b2f87f240d217f2c93f231a6d662` |
| `tools/wsl/wsl-preflight.sh` | `3d0c98298bdaba09b65ea8a2ef2bfc52e3d908b3` |

### 2. 预检（PASS，退出码 0）

```text
kernel=Linux 6.18.40.1-microsoft-standard-WSL2 arch=x86_64
host=WSL
node=v22.23.5 linux x64
node_sha256=2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd
blob_sha256 run-offline.sh 1131315f750904e60beb2b772cb1e5bd5278733e0589fb2d825f1c23c09deb38
blob_sha256 lo-up.py 58a0412860178457dcb0e4f61d3ef2ac6deec86a03d8eb164420e0b5b01a1764
blob_sha256 egress-probe.mjs 5f65941d9a66ac88b1476bd01d5abdc4505ca3b80e3d86e2c07ca5e9d1001fd4
loopback 127.0.0.1     CONNECTED
1.1.1.1:443            ENETUNREACH
8.8.8.8:53             ENETUNREACH
140.82.112.3:443       ENETUNREACH
dns github.com         EAI_AGAIN
EGRESS_PROBE=PASS (loopback ok, external denied)
namespace_interfaces=lo
PREFLIGHT=PASS
```

### 3. 套件与负向对照（DEC-27）

每组从对应包目录先用 `run-offline.sh "$NODE" egress-probe.mjs` 单独跑探针，再用 `run-offline.sh "$NODE" --test --test-concurrency=1` 执行套件。每组各一次，TAP 的 cancelled / skipped / todo 均为 0。

| 套件 | 组前探针及退出码 | 实际 TAP | 套件退出码 | 判定 |
| --- | --- | --- | --- | --- |
| WP-01 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，0 | 67/67，0 fail | 0 | PASS |
| WP-02 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，0 | 44/44，0 fail | 0 | PASS |
| WP-03 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，0 | 103/103，0 fail | 0 | PASS |
| WP-04 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，0 | 91/91，0 fail | 0 | PASS |
| WP-SYNC-1 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，0 | 60/60，0 fail | 0 | PASS |
| WP-SYNC-2 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，0 | 56/56，0 fail | 0 | PASS |

**Q4-12 直接 PASS。** WP-04 TAP 的第 88–91 项分别验证了受保护依赖字节与路径清单、WP-01 67/67、WP-02 44/44（含嵌套 WP-01）及 WP-03 103/103。四项均为 `ok`。

**负向对照 PASS。** 从 WP-04 包目录在 wrapper 外执行一次 `"$NODE" --test --test-concurrency=1`，退出码 1。TAP 为 0 pass / 12 fail，12 个测试文件均在加载 harness 时被守卫拒绝。实际拒绝原文如下。

```text
Error: EGRESS_PRECONDITION_FAILED: LINUX_INTERFACE_SET
```

完整 TAP、组前探针日志及预检原文保存在 Ubuntu 的 `~/lms-execution/cert-seq95.VzfBQY/`。

**EXECUTION STOP，等待 Design 复核。**
