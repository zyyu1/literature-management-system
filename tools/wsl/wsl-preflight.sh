#!/bin/sh
# D007-A132/A134: read-only preflight for the WSL2 / Linux offline test environment.
# Usage: wsl-preflight.sh /path/to/node-v22.23.5-linux-x64/bin/node
# The A54 files (run-offline.sh, lo-up.py, egress-probe.mjs) are looked up next to this script,
# then in ../offline (repository layout). Kept outside tools/offline/ because WP-03 Q3-11 pins that directory.
# It installs nothing, changes no setting and needs no network. Exit 0 only when every check passes.
NODE="$1"
HERE=$(cd "$(dirname "$0")" && pwd)
if [ ! -f "$HERE/run-offline.sh" ] && [ -f "$HERE/../offline/run-offline.sh" ]; then HERE=$(cd "$HERE/../offline" && pwd); fi
fail() { echo "PREFLIGHT=FAIL $1"; exit 1; }

[ -n "$NODE" ] || fail "usage: wsl-preflight.sh <absolute path to node>"
case "$NODE" in /*) ;; *) fail "node path must be absolute" ;; esac
[ -x "$NODE" ] || fail "node not executable: $NODE"

echo "kernel=$(uname -sr) arch=$(uname -m)"
if grep -qi microsoft /proc/version 2>/dev/null; then echo "host=WSL"; else echo "host=Linux"; fi
[ "$(uname -m)" = "x86_64" ] || fail "arch must be x86_64"

VER=$("$NODE" -p 'process.version + " " + process.platform + " " + process.arch') || fail "node did not run"
echo "node=$VER"
[ "$VER" = "v22.23.5 linux x64" ] || fail "node must be v22.23.5 linux x64"
echo "node_sha256=$(sha256sum "$NODE" | cut -d' ' -f1)"

command -v unshare >/dev/null 2>&1 || fail "unshare (util-linux) missing"
command -v python3 >/dev/null 2>&1 || fail "python3 missing"
unshare -rn true 2>/dev/null || fail "unshare -rn not permitted (user namespaces disabled)"

for f in run-offline.sh lo-up.py egress-probe.mjs; do
  [ -f "$HERE/$f" ] || fail "missing $HERE/$f"
  echo "blob_sha256 $f $(sha256sum "$HERE/$f" | cut -d' ' -f1)"
done

NODE_DIR=$(dirname "$NODE")
OUT=$(PATH="$NODE_DIR:/usr/bin:/bin" sh "$HERE/run-offline.sh" "$NODE" "$HERE/egress-probe.mjs" 2>&1)
echo "$OUT"
echo "$OUT" | grep -q '^EGRESS_PROBE=PASS' || fail "egress probe did not pass"

IFACES=$(PATH="$NODE_DIR:/usr/bin:/bin" sh "$HERE/run-offline.sh" "$NODE" -p 'Object.keys(require("os").networkInterfaces()).join(",")' 2>&1)
echo "namespace_interfaces=$IFACES"
[ "$IFACES" = "lo" ] || fail "namespace must expose only lo"

echo "PREFLIGHT=PASS"
