#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export PATH="$HOME/.local/bin:$PATH"
export HOST=127.0.0.1
export PORT="${PORT:-4173}"
url="http://$HOST:$PORT"

if ! curl -fsS --max-time 2 "$url/api/catalog" >/dev/null 2>&1; then
  if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
    printf 'Install Node.js 22.12 or later, then run this script again.\n' >&2
    exit 1
  fi
  if [[ ! -d node_modules ]]; then npm ci; fi
  npm run build

  log_dir="${XDG_STATE_HOME:-$HOME/.local/state}/kadr"
  mkdir -p -- "$log_dir"
  nohup node server.js >"$log_dir/preview.log" 2>&1 </dev/null &
  server_pid=$!
  for ((attempt = 0; attempt < 40; attempt++)); do
    if curl -fsS --max-time 1 "$url/api/catalog" >/dev/null 2>&1; then break; fi
    if ! kill -0 "$server_pid" 2>/dev/null; then break; fi
    sleep 0.25
  done

  if ! curl -fsS --max-time 2 "$url/api/catalog" >/dev/null 2>&1; then
    printf 'KADR could not start. See %s/preview.log\n' "$log_dir" >&2
    exit 1
  fi
fi

printf 'KADR is running at %s/\n' "$url"
if [[ "${1:-}" != "--no-browser" ]] && command -v xdg-open >/dev/null; then
  xdg-open "$url/"
elif [[ "${1:-}" != "--no-browser" ]] && command -v open >/dev/null; then
  open "$url/"
fi
