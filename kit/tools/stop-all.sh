#!/bin/sh
# Stop every app and background process of the kit: the dev-stop.sh of each project (app + watcher), the background logins
# of setup-accounts.sh, and leftover workerd/wrangler/vitest processes whose command line holds this vibecode/ folder.
# Usage: sh kit/tools/stop-all.sh [--detach]   (finds vibecode/ from the location of this file)
# --detach: re-run itself in the background (output in ${TMPDIR:-/tmp}/vibecode-stop-all.log) and return at once (for hooks).
# Never touches a process outside vibecode/. Does not delete any flag.
HERE=$(cd "$(dirname "$0")" && pwd -P) || exit 0
ROOT=$(dirname "$(dirname "$HERE")")
if [ "$1" = "--detach" ]; then
  nohup sh "$HERE/stop-all.sh" </dev/null >"${TMPDIR:-/tmp}/vibecode-stop-all.log" 2>&1 &
  exit 0
fi
for s in "$ROOT"/projects/*/scripts/dev-stop.sh; do
  [ -f "$s" ] && (cd "$(dirname "$s")/.." && sh scripts/dev-stop.sh </dev/null >/dev/null 2>&1)
done
[ -f "$HERE/setup-accounts.sh" ] && sh "$HERE/setup-accounts.sh" --stop </dev/null >/dev/null 2>&1
# Leftovers: command line holds the absolute path of vibecode/ (followed by "/") and one of the names below.
leftover() {
  ps -eo pid=,args= 2>/dev/null | while read -r pid cmd; do
    [ "$pid" = "$$" ] && continue
    case "$cmd" in
      *workerd*|*wrangler*|*vitest*) case "$cmd" in *"$ROOT/"*) echo "$pid" ;; esac ;;
    esac
  done
}
PIDS=$(leftover)
if [ -n "$PIDS" ]; then
  kill $PIDS 2>/dev/null
  sleep 2
  for p in $PIDS; do kill -0 "$p" 2>/dev/null && kill -9 "$p" 2>/dev/null; done
fi
echo "Đã tắt hết ứng dụng và tiến trình nền."
exit 0
