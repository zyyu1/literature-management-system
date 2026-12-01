#!/usr/bin/env bash
set -euo pipefail

root=$(git rev-parse --show-toplevel)
cd "$root"
base=2e7e90a7f8830b80a12aeb82523f73b8b55bc0f3
test "$(git branch --show-current)" = 'exec/UI-2-sandbox'
git merge-base --is-ancestor "$base" HEAD
test -z "$(git status --porcelain)"
"$1" packages/ui-02-sandbox/scripts/verify-candidate-scope.mjs \
  <(git ls-tree -r -z --full-tree "$base") <(git ls-tree -r -z --full-tree HEAD)
