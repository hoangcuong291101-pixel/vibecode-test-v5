#!/bin/sh
# Watcher started by dev-open.sh (pid in .kit/watch.pid): stops the app when nobody uses it, so a forgotten server never runs for hours.
# Every VIBECODE_WATCH_INTERVAL seconds (default 60) it runs dev-stop.sh when
#   - .kit/server.log has not changed for VIBECODE_IDLE_SECONDS (default 1800), or
#   - the server has run longer than VIBECODE_MAX_SECONDS (default 10800).
# wrangler dev writes a log line for every request, so the modification time of server.log means "someone is using the app".
# The port comes from .kit/port (read by dev-stop.sh, default 8787).
# When the server process (pid in .kit/server.pid) is gone, the watcher ends and removes watch.pid.
cd "$(dirname "$0")/.." || exit 1
INTERVAL="${VIBECODE_WATCH_INTERVAL:-60}"
IDLE="${VIBECODE_IDLE_SECONDS:-1800}"
MAX="${VIBECODE_MAX_SECONDS:-10800}"
START=$(date +%s)
mtime() { stat -f %m "$1" 2>/dev/null || stat -c %Y "$1" 2>/dev/null || date +%s; }
while :; do
  sleep "$INTERVAL"
  SP=$(cat .kit/server.pid 2>/dev/null)
  if [ -z "$SP" ] || ! kill -0 "$SP" 2>/dev/null; then rm -f .kit/watch.pid; exit 0; fi
  NOW=$(date +%s)
  if [ $((NOW - $(mtime .kit/server.log))) -ge "$IDLE" ] || [ $((NOW - START)) -ge "$MAX" ]; then
    sh scripts/dev-stop.sh >/dev/null 2>&1
    rm -f .kit/watch.pid
    exit 0
  fi
done
