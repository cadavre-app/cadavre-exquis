#!/usr/bin/env bash
# Follows the logs of the production server from your own machine (over SSH).
#
# Usage:
#   scripts/logs.sh [options] [app|caddy|db]      (default service: app)
#
# Options:
#   -e, --errors     only warnings and errors (pino level 40 and 50)
#   -p, --pretty     one readable line per entry: time, level, request, status,
#                    message, error (needs jq locally: brew install jq)
#   -n, --lines N    lines of history before following (default 50)
#   --no-follow      print the history and exit instead of following
#   -h, --help       this help
#
# Environment:
#   CADAVRE_SSH  SSH host or alias of the server   (default: cadavre)
#   CADAVRE_DIR  checkout on the server            (default: /opt/cadavre-exquis)
#
# Examples:
#   scripts/logs.sh                  # follow the app log
#   scripts/logs.sh -e -p            # only problems, readable
#   scripts/logs.sh -n 500 --no-follow caddy
set -euo pipefail

HOST="${CADAVRE_SSH:-cadavre}"
DIR="${CADAVRE_DIR:-/opt/cadavre-exquis}"
SERVICE="app"
LINES=50
FOLLOW="-f"
ERRORS=0
PRETTY=0

while [ $# -gt 0 ]; do
  case "$1" in
    -e | --errors) ERRORS=1 ;;
    -p | --pretty) PRETTY=1 ;;
    -n | --lines)
      LINES="${2:?missing number after $1}"
      shift
      ;;
    --no-follow) FOLLOW="" ;;
    -h | --help)
      sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    app | caddy | db) SERVICE="$1" ;;
    *)
      echo "Unknown argument: $1 (see --help)" >&2
      exit 1
      ;;
  esac
  shift
done

case "$LINES" in
  '' | *[!0-9]*)
    echo "--lines needs a number" >&2
    exit 1
    ;;
esac
if [ "$PRETTY" = 1 ] && ! command -v jq >/dev/null; then
  echo "--pretty needs jq: brew install jq" >&2
  exit 1
fi

remote="cd '$DIR' && sudo docker compose -f docker/compose.yaml --env-file .env logs --no-log-prefix --tail $LINES $FOLLOW $SERVICE"

# A TTY makes Ctrl+C stop the remote command too; only when the output is not piped.
tty_flag=""
if [ "$ERRORS" = 0 ] && [ "$PRETTY" = 0 ] && [ -t 1 ]; then tty_flag="-t"; fi

stream() { ssh $tty_flag "$HOST" "$remote" 2>&1; }

filter_errors() {
  if [ "$ERRORS" = 1 ]; then
    # App entries are JSON (pino); other services: lines that look like problems.
    grep --line-buffered -E '"level":(40|50)|\b(error|ERROR|warn|WARN|fatal|FATAL)\b'
  else
    cat
  fi
}

prettify() {
  if [ "$PRETTY" = 1 ]; then
    jq --unbuffered -rR '
      (fromjson? // null) as $j
      | if ($j | type) == "object" and (($j.time // $j.ts) != null) then
          # pino (app): ISO 8601 time (older lines: epoch ms), numeric level;
          # Caddy: ts in epoch seconds, level as a word. Shown in local time, ISO style.
          [ ((if ($j.time | type) == "string" then ($j.time | sub("\\.[0-9]+Z$"; "Z") | fromdateiso8601)
              elif $j.time then $j.time / 1000 else $j.ts end)
             | floor | strflocaltime("%Y-%m-%d %H:%M:%S")),
            ({"10":"trace","20":"debug","30":"info","40":"WARN","50":"ERROR","60":"FATAL","warn":"WARN","error":"ERROR"}[($j.level|tostring)] // ($j.level|tostring)),
            ($j.req.method // $j.request.method // empty), ($j.req.url // $j.request.uri // empty),
            ($j.res.statusCode // $j.status // empty | tostring),
            ($j.msg // empty), ($j.err.message // $j.error // empty) ]
          | join("  ")
        else . end'
  else
    cat
  fi
}

stream | filter_errors | prettify
