#!/bin/sh
# Stop the app of THIS project: the process tree in .kit/server.pid, the watcher (.kit/watch.pid), whatever listens on $PORT
# and every wrangler/workerd of this project (also when the server was started outside dev-open.sh).
# Run from the project folder: sh scripts/dev-stop.sh    Only the Leader runs this.
# Another project is never touched: a process counts only when its command line holds this project's absolute path
# (path followed by "/" or a space, so todo-app does not match todo-app-2) or its working folder is this project.
cd "$(dirname "$0")/.." || exit 1
DIR=$(pwd -P)
# Port: PORT env, else .kit/port (written by dev-open.sh), else 8787. .kit/port is never deleted here.
PORT="${PORT:-$(cat .kit/port 2>/dev/null)}"
case "$PORT" in ''|*[!0-9]*) PORT=8787 ;; esac
mkdir -p .kit

# Is process $1 a wrangler/workerd/node process of this project?
owned() {
  cmd=$(ps -o command= -p "$1" 2>/dev/null) || return 1
  [ -n "$cmd" ] || return 1
  case "$cmd" in *wrangler*|*workerd*|*node*) ;; *) return 1 ;; esac
  case " $cmd " in *" $DIR/"*|*" $DIR "*|*"=$DIR/"*|*"=$DIR "*) return 0 ;; esac
  if command -v lsof >/dev/null 2>&1; then
    cwd=$(lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1)
    [ "$cwd" = "$DIR" ] && return 0
  fi
  return 1
}
# Does pid file process $1 still belong to this project (the pid may belong to another process after a reboot)?
# Name must be dev-watch.sh/start.sh/wrangler/workerd/npm/node, and (when readable) the project path, scripts/ or working folder.
pidmine() {
  cmd=$(ps -o command= -p "$1" 2>/dev/null) || return 1
  [ -n "$cmd" ] || return 1
  case "$cmd" in *dev-watch.sh*|*start.sh*|*wrangler*|*workerd*|*npm*|*node*) ;; *) return 1 ;; esac
  case "$cmd" in *"$DIR"*) return 0 ;; esac
  # scripts/ alone counts only for the kit's own scripts, never for npm/node (the app itself is node too).
  case "$cmd" in *dev-watch.sh*|*start.sh*) case "$cmd" in *scripts/*) return 0 ;; esac ;; esac
  if command -v lsof >/dev/null 2>&1; then
    cwd=$(lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1)
    [ "$cwd" = "$DIR" ] && return 0
  fi
  return 1
}
# --check-port: do not stop anything; print "own" (a listener of this project), "other" (a listener of another app, then its command line) or "none" (no listener found, or no lsof).
if [ "$1" = "--check-port" ]; then
  res=none; other=""
  if command -v lsof >/dev/null 2>&1; then
    for p in $(lsof -ti "tcp:$PORT" -sTCP:LISTEN 2>/dev/null); do
      if owned "$p"; then res=own; break; fi
      res=other; [ -n "$other" ] || other=$(ps -o command= -p "$p" 2>/dev/null)
    done
  fi
  echo "$res"
  [ "$res" = other ] && echo "$other"
  exit 0
fi
# Process $1 and all its descendants (children first).
tree() { for c in $(pgrep -P "$1" 2>/dev/null); do tree "$c"; done; echo "$1"; }

PIDS=""
# The watcher calls this script when it stops the app: it is our parent then and ends by itself, so leave it alone.
if [ -f .kit/watch.pid ]; then
  WP=$(cat .kit/watch.pid)
  if [ -n "$WP" ] && [ "$WP" != "$PPID" ] && kill -0 "$WP" 2>/dev/null && pidmine "$WP"; then PIDS="$PIDS $(tree "$WP")"; fi
fi
if [ -f .kit/server.pid ]; then
  SP=$(cat .kit/server.pid)
  if [ -n "$SP" ] && kill -0 "$SP" 2>/dev/null && pidmine "$SP"; then PIDS="$PIDS $(tree "$SP")"; fi
fi
if command -v lsof >/dev/null 2>&1; then
  for p in $(lsof -ti "tcp:$PORT" -sTCP:LISTEN 2>/dev/null); do owned "$p" && PIDS="$PIDS $(tree "$p")"; done
fi
for p in $(pgrep -f 'wrangler|workerd' 2>/dev/null); do
  [ "$p" = "$$" ] && continue
  # Only wrangler dev and workerd; never wrangler deploy, d1 migrations/export and so on.
  pc=$(ps -o command= -p "$p" 2>/dev/null)
  case "$pc" in *workerd*|*"wrangler dev"*|*"wrangler.js dev"*) ;; *) continue ;; esac
  owned "$p" && PIDS="$PIDS $(tree "$p")"
done
PIDS=$(for p in $PIDS; do [ "$p" != "$$" ] && echo "$p"; done | sort -u)

if [ -z "$PIDS" ]; then
  rm -f .kit/server.pid .kit/watch.pid
  echo "Không có app nào đang chạy."
  exit 0
fi
kill $PIDS 2>/dev/null
i=0
while [ "$i" -lt 10 ]; do
  alive=""
  for p in $PIDS; do kill -0 "$p" 2>/dev/null && alive=1; done
  [ -z "$alive" ] && break
  sleep 1
  i=$((i + 1))
done
for p in $PIDS; do kill -0 "$p" 2>/dev/null && kill -9 "$p" 2>/dev/null; done
rm -f .kit/server.pid
# Leave watch.pid alone when the watcher itself called us (it removes the file when it exits).
if [ -z "$WP" ] || [ "$WP" != "$PPID" ]; then rm -f .kit/watch.pid; fi
echo "Đã tắt app."
