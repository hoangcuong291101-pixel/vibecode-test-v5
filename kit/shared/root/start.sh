#!/bin/sh
# Run the project locally with ONE command: check Node, install packages (first time), apply migrations, add seed data (if backend/db/seed.sql exists), build the UI, start the server.
# No account needed. Usage: sh start.sh    (other port: PORT=8080 sh start.sh)    Stop: Control+C
# Port: PORT, else .kit/port (written by dev-open.sh), else 8787.
cd "$(dirname "$0")" || exit 1
if [ -z "$PORT" ]; then PORT=$(cat .kit/port 2>/dev/null); fi
case "$PORT" in ''|*[!0-9]*) PORT=8787 ;; esac
command -v node >/dev/null 2>&1 || { echo "Cần cài Node.js 24 LTS (tải ở nodejs.org, bản LTS), rồi chạy lại."; exit 1; }
# Node 22.12 or newer is required (wrangler and vitest need it).
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)' || {
  echo "Node.js của bạn là bản $(node -v), quá cũ (cần từ 22.12 trở lên). Hãy cài Node 24 LTS từ nodejs.org rồi chạy lại."
  exit 1
}
export WRANGLER_SEND_METRICS=false
[ -f node_modules/.package-lock.json ] || npm install || exit 1
# Only when there are migrations (a new empty project has none).
if ls backend/db/migrations/*.sql >/dev/null 2>&1; then npm run db:migrate || exit 1; fi
# Seed data for local runs only (backend/db/seed.sql); safe to run again.
if [ -f backend/db/seed.sql ]; then npm run db:seed || exit 1; fi
npm run build || exit 1
echo "Mở trình duyệt vào: http://localhost:$PORT"
if [ -f backend/db/seed.sql ] && grep -q "'demo'" backend/db/seed.sql; then echo "Tài khoản thử: tên đăng nhập demo, mật khẩu demo123"; fi
exec npx wrangler dev --config backend/wrangler.jsonc --persist-to backend/.wrangler/state --local --port "$PORT"
