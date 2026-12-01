#!/usr/bin/env bash
# Runs scripts/sweep.ts with Node 22 or later, also from a scheduler with a minimal PATH and an older system Node.
# Anything the Node setup prints goes to stderr, so stdout stays the sweep's own output.
set -eo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

node_major() { command -v node >/dev/null 2>&1 && node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }

if [ "$(node_major)" -lt 22 ]; then
  nvm_sh="${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  if [ ! -s "$nvm_sh" ]; then
    echo "sweep: Node 22 or later is required and nvm was not found" >&2
    exit 1
  fi
  # shellcheck disable=SC1090
  . "$nvm_sh" >&2
  nvm use 22 >&2
  if [ "$(node_major)" -lt 22 ]; then
    echo "sweep: Node 22 or later is required" >&2
    exit 1
  fi
fi

exec "$root/node_modules/.bin/tsx" "$root/scripts/sweep.ts" "$@"
