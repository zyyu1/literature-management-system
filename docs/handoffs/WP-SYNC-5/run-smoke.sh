#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077

cleanup_secrets() {
  unset LMS_WEBDAV_USER LMS_WEBDAV_PASSWORD
}

claim_marker() {
  local marker=$1
  shift
  if ! (set -o noclobber; printf '%s\n' "$@" > "$marker") 2>/dev/null; then
    printf '%s\n' 'SMOKE_MARKER_EXISTS_OR_UNWRITABLE' >&2
    return 1
  fi
}

check_node() {
  local node=$1
  local digest=2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd
  if [[ "$node" != /* || ! -x "$node" ]] ||
     ! printf '%s  %s\n' "$digest" "$node" | sha256sum --check --status; then
    printf '%s\n' 'SMOKE_NODE_CHECK_FAILED' >&2
    return 1
  fi
}

main() {
  local sha=$1 approval=$2 vault=$3
  if [[ ! "$sha" =~ ^[0-9a-f]{40}$ || ! "$approval" =~ ^LMS-SMOKE-01-[0-9]{8}-[0-9a-f]{7}$ ||
    "${approval: -7}" != "${sha:0:7}" || ! "$vault" =~ ^smoke-[0-9]{8}-[0-9a-f]{8}$ ]]; then
    printf '%s\n' 'SMOKE_ARGUMENTS_INVALID' >&2
    return 1
  fi

  cleanup_secrets
  trap cleanup_secrets EXIT
  local state="$HOME/lms-live" node="$HOME/lms-runtime/node-v22.23.5-linux-x64/bin/node"
  mkdir -p "$state"
  claim_marker "$state/smoke-01.marker" "$sha" "$approval" "$vault"

  local run repo scripts trace console
  run=$(mktemp -d "$state/smoke-01.XXXXXX")
  repo="$run/repo"
  GIT_TERMINAL_PROMPT=0 git -c core.autocrlf=false clone --quiet --no-checkout \
    https://github.com/zyyu1/literature-management-system.git "$repo"
  git -C "$repo" checkout --quiet --detach "$sha"
  if [[ "$(git -C "$repo" rev-parse HEAD)" != "$sha" || -n "$(git -C "$repo" status --porcelain=v1 --untracked-files=all)" ]]; then
    printf '%s\n' 'SMOKE_TREE_CHECK_FAILED' >&2
    return 1
  fi

  check_node "$node"
  if ! read -rs -p 'WebDAV test-account e-mail: ' LMS_WEBDAV_USER < /dev/tty; then return 1; fi
  printf '\n' >&2
  if ! read -rs -p 'One-time app password: ' LMS_WEBDAV_PASSWORD < /dev/tty; then return 1; fi
  printf '\n' >&2
  scripts="$repo/packages/wp-sync-5-live-smoke/scripts"
  trace="$run/trace.jsonl"
  console="$run/console.log"
  local rc=0 scan_rc=0
  (
    export LMS_WEBDAV_USER LMS_WEBDAV_PASSWORD
    export LMS_LIVE_APPROVAL_ID="$approval"
    unset NODE_OPTIONS NODE_PATH
    exec timeout --kill-after=1s 599s "$node" "$scripts/run-live.mjs" "$sha" "$vault" "$trace"
  ) > "$console" 2>&1 || rc=$?

  [[ -e "$trace" ]] || : > "$trace"
  printf '%s\0%s\0' "$LMS_WEBDAV_USER" "$LMS_WEBDAV_PASSWORD" |
    env -u NODE_OPTIONS -u NODE_PATH "$node" "$scripts/scan-smoke-output.mjs" "$trace" "$console" || scan_rc=$?
  cleanup_secrets
  if (( scan_rc != 0 )); then
    rm -f -- "$trace" "$console"
    printf '%s\n' 'SMOKE_OUTPUT_WITHHELD'
    return 2
  fi

  printf '%s\n' '--- WP-SYNC-5 result ---'
  if (( rc == 124 || rc == 137 )); then
    printf '%s\n' 'verdict=INCONCLUSIVE reason=BUDGET_TIME'
  else
    cat -- "$console"
  fi
  printf 'runner_exit=%s\n' "$rc"
  printf '%s\n' '--- end result ---'
  return "$rc"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  if [[ $# != 3 ]]; then
    printf '%s\n' 'Usage: run-smoke.sh <exact-sha> <approved-id> <approved-vault-id>' >&2
    exit 1
  fi
  main "$@"
fi
