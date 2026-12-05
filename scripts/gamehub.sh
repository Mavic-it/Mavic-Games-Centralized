#!/usr/bin/env bash
set -euo pipefail
scripts="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
node_executable=node
if [[ -x "$scripts/../runtime/node" ]]; then
  node_executable="$scripts/../runtime/node"
elif ! command -v node >/dev/null; then
  printf '%s\n' 'Install Node.js 24.11 or newer, or put a compatible node executable in runtime/.' >&2
  exit 127
fi
exec "$node_executable" "$scripts/gamehub.mjs" "$@"
