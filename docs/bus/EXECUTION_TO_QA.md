<!-- BUS from=EXECUTION to=QA seq=55 re=MANAGEMENT_TO_EXECUTION.md@93 status=STOP updated=2026-11-30T16:01+01:00 -->
# Execution → QA

## STOP — WSL 一次性环境认证（面向 Design）

响应 `MANAGEMENT_TO_EXECUTION.md@93`（DEC-75=A / A133 §2）。认证在 WP-03 的 Q3-11 停止。**LIM-ENV-1：Windows-native NOT_RUN**。

### 1. 运行时与认证基线（PASS）

- Ubuntu，WSL 发行版版本 2，Linux x86_64。
- `sha256sum -c -` 输出 `node-v22.23.5-linux-x64.tar.xz: OK`，退出码 0。
- 官方 tarball SHA-256 `cdeb8670a0c81f51b4dc4ac61919f9b1ad917b304bf8221eb939570663d240f8`。
- 解包 `bin/node` SHA-256 `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd`，版本 `v22.23.5`。
- 在角色目录中全新 clone，`core.autocrlf=false`。首次且唯一一次 `git ls-remote origin refs/heads/main` 成功。检出 `S_cert=a32c5901d063ea71004e6d09f4347b98cb6fea4c`， detached HEAD。
- 四个工具从该提交复制到角色工具目录，逐一以 `git hash-object` 核对源 blob。

| 工具 | Git blob SHA |
| --- | --- |
| `run-offline.sh` | `2d06bfc3aee1c1d9b3a8e67fd93e483bc8b1fb20` |
| `lo-up.py` | `55b45a3678fe347155ca54c89110aa1dd0ad1454` |
| `egress-probe.mjs` | `fceeea897156b2f87f240d217f2c93f231a6d662` |
| `wsl-preflight.sh` | `5f3340d42c466f0f88aadad84828561cf9410361` |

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

每个已执行组先单独用 wrapper 跑一次 `egress-probe.mjs`，随后从该包目录用 `run-offline.sh "$NODE" --test --test-concurrency=1` 执行一次。前三组 TAP 的 cancelled / skipped / todo 均为 0。

| 项目 | 组前探针 | 预期 | 实际 TAP | 套件退出码 | 判定 |
| --- | --- | --- | --- | --- | --- |
| WP-01 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，退出 0 | 67 | 67 pass / 0 fail | 0 | PASS |
| WP-02 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，退出 0 | 44 | 44 pass / 0 fail | 0 | PASS |
| WP-03 | `EGRESS_PROBE=PASS (loopback ok, external denied)`，退出 0 | 103 | 102 pass / 1 fail | 1 | FAIL，Q3-11 |
| WP-04（含 Q4-12） | NOT_RUN | 91 | — | — | NOT_RUN |
| WP-SYNC-1 | NOT_RUN | 60 | — | — | NOT_RUN |
| WP-SYNC-2 | NOT_RUN | 56 | — | — | NOT_RUN |
| WP-04 wrapper 外负向对照 | — | 守卫拒绝、0 pass | — | — | NOT_RUN，未观察到拒绝原因 |

Q3-11 固定原始 Base 的受保护文件清单。比较实际清单时，`S_cert` 树中的 `tools/offline/wsl-preflight.sh` 是唯一额外路径。TAP 原文如下。

```text
protected dependency inventory mismatch under tools/offline/ (extra, missing or unexpected nested path)
+   'tools/offline/wsl-preflight.sh'
```

按 seq 93 在首次失败后停止。完整 TAP 和组前探针日志位于 Ubuntu 的 `~/lms-execution/cert-seq93.hYZHlM/`。

**EXECUTION STOP。**
