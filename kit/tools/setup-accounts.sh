#!/bin/sh
# Prepare accounts to push code to GitHub and deploy the app to Cloudflare: install gh (if missing),
# sign in to GitHub, sign in to Cloudflare, then verify. Safe to run multiple times.
# Requires: Node.js (installed from the setup step in README), free GitHub and Cloudflare accounts.
#
# Modes (run from vibecode/ or the project directory):
#   sh kit/tools/setup-accounts.sh                          Interactive Terminal fallback: prompts and waits in the window.
#   sh kit/tools/setup-accounts.sh --ai                     For AI: never waits for keyboard input, never prompts.
#   sh kit/tools/setup-accounts.sh --ai --scope delete_repo Request extra GitHub permission to delete a repo (used when unpublishing).
#   sh kit/tools/setup-accounts.sh --stop                   Stop all background login processes (always exits 0; silent if none).
#
# Login flow (all platforms): Cloudflare always uses `wrangler login --device` (URL already has the code, user clicks Allow;
# requires a newer wrangler if the old version lacks --device); GitHub uses `gh auth login --web --clipboard` (user pastes code).
#
# --ai mode
#   Exit codes: 0 = both GitHub and Cloudflare ready; 2 = waiting for user action in browser
#   (AI gives code/URL to user; when user says "done", AI re-runs --ai to verify); 1 = error.
#   Line-oriented output with fixed prefixes for AI parsing (each line includes a Vietnamese explanation):
#     GITHUB_CODE: ABCD-1234         one-time code user must paste on GitHub
#     OPEN_URL: <link>               page user needs to open (script tries open/wslview/xdg-open/cmd.exe; always prints full URL)
#     CLOUDFLARE_URL: <link>         Cloudflare login page (user clicks Allow)
#     STATUS: DONE | WAITING | ERROR final status line
#   Background login: gh / wrangler runs in background (nohup), logs in ${TMPDIR:-/tmp}/vibecode-gh-login.log,
#   vibecode-cf-login.log, vibecode-gh-scope.log (with .pid). Each background job has its own watchdog
#   (*-watch.pid) that stops it after 15 minutes. Re-running while alive prints the existing code
#   (does not spawn a second process). Re-running after user approval: verifies login, cleans temp files, continues.
#   --scope: only accepts delete_repo. Already granted: STATUS: DONE, exit 0. Not granted: runs `gh auth refresh -s delete_repo`
#   in background, prints GITHUB_CODE/OPEN_URL, STATUS: WAITING, exit 2; when user says "done", re-run the same command to verify.

AI=0; STOP=0; SCOPE=""; EXP_PF=""; EXP_PID=""
while [ $# -gt 0 ]; do
  case "$1" in
    --ai) AI=1 ;;
    --stop) STOP=1 ;;
    --scope) SCOPE="${2:-delete_repo?}"; [ $# -gt 1 ] && shift ;;
    --_expire) EXP_PF="${2:-}"; EXP_PID="${3:-}"; [ $# -gt 2 ] && shift 2 ;;   # internal: 15-minute watchdog calls the script again
  esac
  shift
done

say() { printf '%s\n' "$*"; }

TMP_DIR="${TMPDIR:-/tmp}"
TMP_DIR="${TMP_DIR%/}"
GH_LOG="$TMP_DIR/vibecode-gh-login.log"; GH_PID="$TMP_DIR/vibecode-gh-login.pid"
CF_LOG="$TMP_DIR/vibecode-cf-login.log"; CF_PID="$TMP_DIR/vibecode-cf-login.pid"
SC_LOG="$TMP_DIR/vibecode-gh-scope.log"; SC_PID="$TMP_DIR/vibecode-gh-scope.pid"
LOGIN_TIMEOUT=900   # 15 minutes

case "$0" in /*) SELF="$0" ;; *) SELF="$(pwd)/$0" ;; esac

kids() { ps -A -o pid= -o ppid= 2>/dev/null | awk -v p="$1" '$2==p {print $1}'; }
killtree() {  # kill a process and all its child processes (npx -> node wrangler, gh...)
  for c in $(kids "$1"); do killtree "$c"; done
  kill "$1" 2>/dev/null
  return 0
}
jobmine() {  # is pid still a process of this script (not a reused pid after reboot)?
  c=$(ps -o command= -p "$1" 2>/dev/null) || return 1
  case "$c" in *gh*|*wrangler*|*npx*|*sleep*|*setup-accounts*) return 0 ;; esac
  return 1
}
watch_file() { printf '%s' "${1%.pid}-watch.pid"; }
alive() { [ -f "$1" ] && kill -0 "$(cat "$1" 2>/dev/null)" 2>/dev/null; }
stop_job() {  # stop_job <pidfile> [log]: stop background job + watchdog, remove pid (and log if given)
  for f in "$1" "$(watch_file "$1")"; do
    [ -f "$f" ] || continue
    p=$(cat "$f" 2>/dev/null)
    [ -n "$p" ] && jobmine "$p" && killtree "$p"
    rm -f "$f"
  done
  [ -n "${2:-}" ] && rm -f "$2"
  return 0
}

# Internal watchdog: after 15 minutes, kill the recorded process (if the pidfile still matches it).
if [ -n "$EXP_PF" ]; then
  [ -f "$EXP_PF" ] && [ "$(cat "$EXP_PF" 2>/dev/null)" = "$EXP_PID" ] && { jobmine "$EXP_PID" && killtree "$EXP_PID"; rm -f "$EXP_PF"; }
  rm -f "$(watch_file "$EXP_PF")"
  exit 0
fi

# --stop: stop all background login processes started by this script.
if [ "$STOP" = 1 ]; then
  any=0
  for f in "$TMP_DIR"/vibecode-gh-*.pid "$TMP_DIR"/vibecode-cf-*.pid; do
    [ -f "$f" ] || continue
    alive "$f" && any=1
    p=$(cat "$f" 2>/dev/null)
    [ -n "$p" ] && jobmine "$p" && killtree "$p"
    rm -f "$f"
  done
  [ "$any" = 1 ] && say "Đã tắt các tiến trình đăng nhập chạy ngầm."
  exit 0
fi

# Validate --scope early (no network needed).
if [ -n "$SCOPE" ]; then
  [ "$SCOPE" = delete_repo ] || { say "Quyền \"$SCOPE\" không được hỗ trợ (chỉ nhận delete_repo)."; [ "$AI" = 1 ] && say "STATUS: ERROR"; exit 1; }
  [ "$AI" = 1 ] || { say "--scope chỉ dùng cùng --ai."; exit 1; }
fi

LOCAL_BIN="$HOME/.local/bin"
[ -d "$LOCAL_BIN" ] && PATH="$LOCAL_BIN:$PATH"
export PATH

fail() {  # fail <Vietnamese message>
  say "$*"
  [ "$AI" = 1 ] && say "STATUS: ERROR"
  exit 1
}

# wrangler can print "You are not authenticated" and still exit 0, so check the output too.
cf_logged_in() { out=$(npx --yes wrangler whoami 2>&1) || return 1; case "$out" in *[Nn][Oo][Tt]" "[Aa][Uu][Tt][Hh][Ee][Nn][Tt][Ii][Cc][Aa][Tt][Ee][Dd]*) return 1 ;; esac; return 0; }

open_url() {  # open URL if the OS has a launcher; otherwise no-op (caller always prints the full URL)
  if command -v open >/dev/null 2>&1 && [ "$(uname -s)" = Darwin ]; then open "$1" >/dev/null 2>&1 &
  elif command -v wslview >/dev/null 2>&1; then wslview "$1" >/dev/null 2>&1 &
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$1" >/dev/null 2>&1 &
  elif command -v cmd.exe >/dev/null 2>&1; then cmd.exe /c start "" "$1" >/dev/null 2>&1 &
  fi
  return 0
}

start_job() {  # start_job <pidfile> <log> <sh command>: run in background + 15-minute watchdog
  rm -f "$1" "$2" "$(watch_file "$1")"
  BROWSER=true nohup sh -c "$3" </dev/null >"$2" 2>&1 &
  jp=$!
  echo "$jp" > "$1"
  nohup sh -c 'sleep "$3"; exec sh "$0" --_expire "$1" "$2"' "$SELF" "$1" "$jp" "$LOGIN_TIMEOUT" </dev/null >/dev/null 2>&1 &
  echo $! > "$(watch_file "$1")"
}

read_code() {  # read_code <pidfile> <log>: wait up to 20s, print XXXX-XXXX code (empty if not found)
  rc_code=""; rc_n=0
  while [ "$rc_n" -lt 20 ]; do
    rc_code=$(grep -o '[A-Z0-9]\{4\}-[A-Z0-9]\{4\}' "$2" 2>/dev/null | head -n 1)
    [ -n "$rc_code" ] && break
    alive "$1" || break
    sleep 1; rc_n=$((rc_n+1))
  done
  printf '%s' "$rc_code"
}

report_gh_wait() {  # print pending GitHub device code and exit 2
  url="https://github.com/login/device"
  open_url "$url"
  say "GITHUB_CODE: $1"
  say "OPEN_URL: $url"
  say "Khách dán mã $1 vào trang $url rồi bấm Authorize. Khi khách nói xong, chạy lại: $2"
  say "STATUS: WAITING"
  exit 2
}

# Download official gh binary from GitHub Releases into ~/.local/bin (no password required).
install_gh_local() {
  command -v curl >/dev/null 2>&1 || return 1
  case "$(uname -m)" in
    arm64|aarch64) arch=arm64 ;;
    x86_64|amd64) arch=amd64 ;;
    *) return 1 ;;
  esac
  ver=$(curl -fsSL https://api.github.com/repos/cli/cli/releases/latest 2>/dev/null | sed -n 's/.*"tag_name": *"v\([^"]*\)".*/\1/p' | head -n 1)
  [ -n "$ver" ] || return 1
  work=$(mktemp -d "$TMP_DIR/vibecode-gh-install.XXXXXX") || return 1
  case "$(uname -s)" in
    Darwin)
      command -v unzip >/dev/null 2>&1 || { rm -rf "$work"; return 1; }
      file="gh_${ver}_macOS_${arch}.zip"
      curl -fsSL -o "$work/$file" "https://github.com/cli/cli/releases/download/v${ver}/$file" || { rm -rf "$work"; return 1; }
      unzip -q -o "$work/$file" -d "$work" || { rm -rf "$work"; return 1; }
      ;;
    Linux)
      file="gh_${ver}_linux_${arch}.tar.gz"
      curl -fsSL -o "$work/$file" "https://github.com/cli/cli/releases/download/v${ver}/$file" || { rm -rf "$work"; return 1; }
      tar -xzf "$work/$file" -C "$work" || { rm -rf "$work"; return 1; }
      ;;
    *) rm -rf "$work"; return 1 ;;
  esac
  mkdir -p "$LOCAL_BIN" && cp "$work"/gh_*/bin/gh "$LOCAL_BIN/gh" && chmod +x "$LOCAL_BIN/gh"
  rc=$?
  rm -rf "$work"
  [ "$rc" = 0 ] || return 1
  PATH="$LOCAL_BIN:$PATH"; export PATH
  case ":$ORIG_PATH:" in
    *":$LOCAL_BIN:"*) ;;
    *) say "Lưu ý: thư mục $LOCAL_BIN chưa nằm trong PATH của máy; kit đã tự dùng nó, bạn không cần làm gì thêm." ;;
  esac
  return 0
}

ORIG_PATH="$PATH"
[ -d "$LOCAL_BIN" ] && ORIG_PATH=$(printf '%s' "$PATH" | sed "s|^$LOCAL_BIN:||")

say "== Chuẩn bị tài khoản GitHub và Cloudflare =="

command -v node >/dev/null 2>&1 || fail "Chưa có Node.js. Làm mục \"Chuẩn bị\" trong README.md ở thư mục vibecode rồi chạy lại."
command -v git >/dev/null 2>&1 || {
  say "Chưa có git. Cài git rồi chạy lại:"
  say "  macOS: gõ  xcode-select --install   (hoặc  brew install git)"
  say "  WSL/Linux: gõ  sudo apt update && sudo apt install -y git"
  [ "$AI" = 1 ] && say "STATUS: ERROR"
  exit 1
}

# 1. Install gh (GitHub CLI) if missing.
if command -v gh >/dev/null 2>&1; then
  say "[1/4] Đã có gh: $(gh --version | head -n 1)"
else
  say "[1/4] Chưa có gh (công cụ của GitHub). Đang chuẩn bị cài..."
  done_install=0
  case "$(uname -s)" in
    Darwin)
      if command -v brew >/dev/null 2>&1; then
        NONINTERACTIVE=1 brew install gh && done_install=1
      fi
      ;;
    Linux)
      # Per official guide: https://github.com/cli/cli/blob/trunk/docs/install_linux.md (avoid snap).
      if command -v apt >/dev/null 2>&1 && sudo -n true 2>/dev/null; then
        ( set -e
          sudo mkdir -p -m 755 /etc/apt/keyrings
          if ! command -v wget >/dev/null 2>&1; then sudo apt update && sudo apt install -y wget; fi
          wget -qO- https://cli.github.com/packages/githubcli-archive-keyring.gpg | sudo tee /etc/apt/keyrings/githubcli-archive-keyring.gpg >/dev/null
          sudo chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg
          echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | sudo tee /etc/apt/sources.list.d/github-cli.list >/dev/null
          sudo apt update
          sudo apt install -y gh
        ) && done_install=1
      fi
      ;;
    *)
      fail "Hệ điều hành này kit chưa hỗ trợ (Windows hãy dùng WSL). Xem README.md ở thư mục vibecode, mục \"Chuẩn bị\"."
      ;;
  esac
  if [ "$done_install" != 1 ] || ! command -v gh >/dev/null 2>&1; then
    say "Đang tải gh bản chính thức từ GitHub (không cần mật khẩu)..."
    install_gh_local || fail "Chưa cài được gh (cần mạng và curl). Kiểm tra mạng rồi chạy lại, hoặc tải bản cài ở https://cli.github.com."
  fi
  command -v gh >/dev/null 2>&1 || fail "Vẫn chưa thấy gh. Chạy lại lệnh này."
  say "Đã cài gh: $(gh --version | head -n 1)"
fi

# 1b. Request extra scope (only when called with --scope delete_repo): skip Cloudflare.
if [ -n "$SCOPE" ]; then
  AGAIN="sh kit/tools/setup-accounts.sh --ai --scope delete_repo"
  if gh auth status 2>&1 | grep -q "$SCOPE"; then
    stop_job "$SC_PID" "$SC_LOG"
    say "GitHub đã có quyền $SCOPE."
    say "STATUS: DONE"
    exit 0
  fi
  gh auth status >/dev/null 2>&1 || fail "Chưa đăng nhập GitHub. Chạy trước: sh kit/tools/setup-accounts.sh --ai"
  say "Xin thêm quyền $SCOPE trên GitHub: khách cần dán một mã vào trang GitHub rồi bấm Authorize."
  alive "$SC_PID" || start_job "$SC_PID" "$SC_LOG" "printf '\\n' | gh auth refresh -h github.com -s $SCOPE --clipboard"
  code=$(read_code "$SC_PID" "$SC_LOG")
  if [ -z "$code" ]; then
    say "Không lấy được mã cấp quyền GitHub. Nội dung cuối của log:"
    tail -n 5 "$SC_LOG" 2>/dev/null
    stop_job "$SC_PID"
    say "STATUS: ERROR"
    exit 1
  fi
  report_gh_wait "$code" "$AGAIN"
fi

# 2. Sign in to GitHub.
if gh auth status >/dev/null 2>&1; then
  say "[2/4] Đã đăng nhập GitHub."
  stop_job "$GH_PID" "$GH_LOG"
elif [ "$AI" = 1 ]; then
  say "[2/4] Đăng nhập GitHub: khách cần dán một mã vào trang GitHub rồi bấm Authorize."
  alive "$GH_PID" || start_job "$GH_PID" "$GH_LOG" "printf '\\n' | gh auth login --web --clipboard --git-protocol https --hostname github.com"
  code=$(read_code "$GH_PID" "$GH_LOG")
  if [ -z "$code" ]; then
    gh auth status >/dev/null 2>&1 && { stop_job "$GH_PID" "$GH_LOG"; code="done"; }
  fi
  if [ -z "$code" ]; then
    say "Không lấy được mã đăng nhập GitHub. Nội dung cuối của log:"
    tail -n 5 "$GH_LOG" 2>/dev/null
    stop_job "$GH_PID"
    say "STATUS: ERROR"
    exit 1
  fi
  [ "$code" != done ] && report_gh_wait "$code" "sh kit/tools/setup-accounts.sh --ai"
else
  say "[2/4] Đăng nhập GitHub: trình duyệt sẽ mở và hiện một mã; bạn dán mã vào rồi bấm đồng ý (một lần)."
  gh auth login --web --clipboard --git-protocol https --hostname github.com || { say "Đăng nhập GitHub chưa xong. Chạy lại lệnh này khi sẵn sàng."; exit 1; }
fi
gh auth setup-git >/dev/null 2>&1 || true   # so git push does not prompt for a password

# 3. Sign in to Cloudflare (via wrangler --device: URL includes code, user just clicks Allow).
cf_has_device() { npx --yes wrangler login --help 2>&1 | grep -q -- '--device'; }
CF_OLD="Bản wrangler này cần mới hơn (chưa có chế độ đăng nhập --device). Chạy lại sau khi cập nhật wrangler."
if cf_logged_in; then
  say "[3/4] Đã đăng nhập Cloudflare."
  stop_job "$CF_PID" "$CF_LOG"
elif [ "$AI" = 1 ]; then
  say "[3/4] Đăng nhập Cloudflare: khách mở trang và bấm Allow."
  if ! alive "$CF_PID"; then
    cf_has_device || fail "$CF_OLD"
    start_job "$CF_PID" "$CF_LOG" "npx --yes wrangler login --device --browser=false"
  fi
  url=""; n=0
  while [ "$n" -lt 40 ]; do
    url=$(grep -o 'https://[^ ]*' "$CF_LOG" 2>/dev/null | grep -i cloudflare | head -n 1)
    [ -n "$url" ] && break
    alive "$CF_PID" || break
    sleep 1; n=$((n+1))
  done
  if [ -z "$url" ]; then
    cf_logged_in && { stop_job "$CF_PID" "$CF_LOG"; url="done"; }
  fi
  if [ -z "$url" ]; then
    say "Không lấy được link đăng nhập Cloudflare. Nội dung cuối của log:"
    tail -n 5 "$CF_LOG" 2>/dev/null
    stop_job "$CF_PID"
    say "STATUS: ERROR"
    exit 1
  fi
  if [ "$url" != done ]; then
    open_url "$url"
    say "CLOUDFLARE_URL: $url"
    say "Khách mở trang trên (nếu chưa tự mở) rồi bấm Allow. Khi khách nói xong, chạy lại: sh kit/tools/setup-accounts.sh --ai"
    say "STATUS: WAITING"
    exit 2
  fi
else
  say "[3/4] Đăng nhập Cloudflare: bạn mở link hiện ra (đã có sẵn mã) rồi bấm \"Allow\" (một lần)."
  cf_has_device || { say "$CF_OLD"; exit 1; }
  npx --yes wrangler login --device --browser=false || { say "Đăng nhập Cloudflare chưa xong. Chạy lại lệnh này khi sẵn sàng."; exit 1; }
fi

# 4. Verify.
say "[4/4] Kiểm lại:"
ok=1
if gh auth status >/dev/null 2>&1; then say "  GitHub: đã đăng nhập"; else say "  GitHub: CHƯA đăng nhập"; ok=0; fi
if cf_logged_in; then say "  Cloudflare: đã đăng nhập"; else say "  Cloudflare: CHƯA đăng nhập"; ok=0; fi
if [ "$ok" = 1 ]; then
  if [ "$AI" = 1 ]; then
    say "Đủ cả hai tài khoản. Tiếp tục đưa ứng dụng lên mạng."
    say "STATUS: DONE"
  else
    say "Xong. Quay lại AI và nói \"đưa ứng dụng lên mạng\"."
  fi
else
  say "Chưa đủ. Chạy lại lệnh này để làm tiếp phần còn thiếu."
  [ "$AI" = 1 ] && say "STATUS: ERROR"
  exit 1
fi
