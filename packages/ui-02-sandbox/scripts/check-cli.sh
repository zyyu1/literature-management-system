#!/usr/bin/env bash
set -euo pipefail

temp=$(mktemp -d)
pid=
cleanup() {
  if [[ -n "$pid" ]]; then
    kill -TERM "$pid" 2>/dev/null || true
    wait "$pid" || true
  fi
  rm -f "$temp/stdout" "$temp/stderr"
  rmdir "$temp"
}
trap cleanup EXIT
"$1" scripts/dev-sandbox.mjs 3 >"$temp/stdout" 2>"$temp/stderr" &
pid=$!
for ((i = 0; i < 80; i++)); do
  if [[ $(wc -l <"$temp/stdout") == 3 ]]; then break; fi
  kill -0 "$pid"
  sleep .05
done
test "$(wc -l <"$temp/stdout")" = 3
for name in A B C; do
  grep -Eq "^Device $name http://127\.0\.0\.1:[1-9][0-9]{0,4}/$" "$temp/stdout"
done
test "$(cut -d : -f 3 "$temp/stdout" | sort -u | wc -l)" = 3
kill -INT "$pid"
for ((i = 0; i < 80; i++)); do
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  sleep .05
done
if kill -0 "$pid" 2>/dev/null; then exit 1; fi
wait "$pid"
pid=
test "$(wc -l <"$temp/stdout")" = 3
test ! -s "$temp/stderr"
echo 'CLI=PASS three unique loopback URLs only, stderr empty, SIGINT exit=0'
