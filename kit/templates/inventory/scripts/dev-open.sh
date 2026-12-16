#!/bin/sh
# Open the app for the customer: reuse a running server, or start start.sh in the background, wait until it answers, open the browser, print the link.
# Run from the project folder: sh scripts/dev-open.sh    Only the Leader runs this.
# The app stops by itself after about 30 minutes without use (dev-watch.sh); run this script again to reopen it.
# Port: PORT if set; else the port saved in .kit/port when it is free or held by this project's own server; else the first free port 8787-8799 (saved to .kit/port).
# Two projects can run at the same time (different ports). A listener that is not this project's server is never reused or stopped.
# Usage: sh scripts/dev-open.sh [--status]   (--status only checks: prints "Mở app tại: <url>" and exits 0 when this project's app answers, else exits 3)
# Env: PORT, VIBECODE_NO_BROWSER=1, VIBECODE_WAIT, VIBECODE_IDLE_SECONDS, VIBECODE_MAX_SECONDS, VIBECODE_WATCH_INTERVAL.
cd "$(dirname "$0")/.." || exit 1
mkdir -p .kit
alive() { [ -f "$1" ] && p=$(cat "$1") && [ -n "$p" ] && kill -0 "$p" 2>/dev/null; }
HAVE_LSOF=""; command -v lsof >/dev/null 2>&1 && HAVE_LSOF=1
# Is something listening / answering on port $1?
busy() {
  if [ -n "$HAVE_LSOF" ]; then [ -n "$(lsof -ti "tcp:$1" -sTCP:LISTEN 2>/dev/null)" ]
  else
    curl -sS -o /dev/null --max-time 2 "http://localhost:$1" 2>/dev/null && return 0
    command -v nc >/dev/null 2>&1 && nc -z localhost "$1" >/dev/null 2>&1
  fi
}
# Port $1 is ours: busy, and held by this project's process (lsof) or, without lsof, $1 is the port in .kit/port AND this project's server.pid is alive AND the port answers.
mine() {
  if [ -n "$HAVE_LSOF" ]; then [ "$(PORT="$1" sh scripts/dev-stop.sh --check-port | head -n 1)" = own ]
  else [ "$1" = "$SAVED" ] && alive .kit/server.pid && curl -fsS -o /dev/null --max-time 2 "http://localhost:$1" 2>/dev/null; fi
}
SAVED=$(cat .kit/port 2>/dev/null)
case "$SAVED" in ''|*[!0-9]*) SAVED="" ;; esac
if [ "$1" = "--status" ]; then
  P="${PORT:-${SAVED:-8787}}"
  if alive .kit/server.pid && curl -fsS -o /dev/null --max-time 3 "http://localhost:$P" 2>/dev/null; then echo "Mở app tại: http://localhost:$P"; exit 0; fi
  echo "App chưa chạy."; exit 3
fi
if [ -n "$PORT" ]; then :
elif [ -n "$SAVED" ] && { ! busy "$SAVED" || mine "$SAVED"; }; then PORT="$SAVED"
else
  for c in 8787 8788 8789 8790 8791 8792 8793 8794 8795 8796 8797 8798 8799; do
    if ! busy "$c" || mine "$c"; then PORT="$c"; break; fi
  done
  if [ -z "$PORT" ]; then echo "Các cổng 8787 đến 8799 đều đang bận. Hãy đóng bớt ứng dụng khác rồi thử lại."; exit 1; fi
fi
echo "$PORT" > .kit/port
URL="http://localhost:$PORT"
# First run installs packages (no node_modules/.package-lock.json yet): wait up to 10 minutes instead of 2.
if [ -f node_modules/.package-lock.json ]; then WAIT="${VIBECODE_WAIT:-120}"; else WAIT="${VIBECODE_WAIT:-600}"; fi

up() { curl -fsS -o /dev/null --max-time 3 "$URL" 2>/dev/null; }
# The watcher (dev-watch.sh) stops the app after VIBECODE_IDLE_SECONDS (default 1800) without use or VIBECODE_MAX_SECONDS (default 10800) in total.
# Every output is redirected so the shell that runs this script never waits for it.
start_watch() {
  nohup sh scripts/dev-watch.sh </dev/null >/dev/null 2>&1 &
  echo "$!" > .kit/watch.pid
}

# The port was chosen by the customer (PORT) and something else holds it: do not reuse or stop it.
if busy "$PORT" && ! mine "$PORT"; then
  echo "Cổng $PORT đang do một ứng dụng khác chạy."
  echo "Hãy tắt ứng dụng đó, hoặc chạy lại với PORT=<cổng khác> sh scripts/dev-open.sh"
  exit 1
fi

# Clean up first: a server that does not answer (leftover server.pid), or one started outside this script (no live server.pid, so no watcher).
if up; then
  alive .kit/server.pid || sh scripts/dev-stop.sh
elif [ -f .kit/server.pid ]; then
  sh scripts/dev-stop.sh
fi

if up; then
  echo "App đang chạy sẵn, dùng lại."
  alive .kit/watch.pid || start_watch
else
  echo "Đang khởi động app (lần đầu có thể mất vài phút để cài gói)..."
  PORT="$PORT" nohup sh start.sh > .kit/server.log 2>&1 </dev/null &
  PID=$!
  echo "$PID" > .kit/server.pid
  i=0
  until up; do
    if ! kill -0 "$PID" 2>/dev/null; then
      echo "App dừng đột ngột khi khởi động. Những dòng cuối của log (.kit/server.log):"
      tail -n 30 .kit/server.log
      rm -f .kit/server.pid
      exit 1
    fi
    i=$((i + 1))
    if [ "$i" -ge "$WAIT" ]; then
      echo "Chờ quá $WAIT giây mà app chưa trả lời. Những dòng cuối của log (.kit/server.log):"
      tail -n 30 .kit/server.log
      sh scripts/dev-stop.sh >/dev/null 2>&1
      exit 1
    fi
    sleep 1
  done
  echo "App đã sẵn sàng."
  start_watch
fi

if [ -z "$VIBECODE_NO_BROWSER" ]; then
  if command -v open >/dev/null 2>&1; then open "$URL" >/dev/null 2>&1 || echo "Không tự mở được trình duyệt."
  elif command -v wslview >/dev/null 2>&1; then wslview "$URL" >/dev/null 2>&1 || echo "Không tự mở được trình duyệt."
  elif command -v explorer.exe >/dev/null 2>&1; then explorer.exe "$URL" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL" >/dev/null 2>&1 || echo "Không tự mở được trình duyệt."
  else echo "Không tìm thấy lệnh mở trình duyệt."
  fi
fi
if [ -f db/seed.sql ] && grep -q "'demo'" db/seed.sql; then echo "Tài khoản thử: tên đăng nhập demo, mật khẩu demo123"; fi
echo "Mở app tại: $URL"
exit 0
