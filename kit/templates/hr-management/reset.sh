#!/bin/sh
# Reset the LOCAL data to a fresh start: back up D1 and R2, delete them, apply every migration, add the seed data again.
# Stop the app first. Usage: sh reset.sh [--yes] [local-state-folder]    (--yes skips the confirmation question)
# Uploaded pictures (R2) are cleared too: the fresh database no longer points to them.
set -eu
cd "$(dirname "$0")"

yes=0
state_dir=backend/.wrangler/state
custom_dir=0
for arg in "$@"; do
  case "$arg" in
    -y|--yes) yes=1 ;;
    -*) echo 'Cách dùng: sh reset.sh [--yes] [thư-mục-dữ-liệu-local]' >&2; exit 1 ;;
    *)
      if [ "$custom_dir" -eq 1 ]; then echo 'Cách dùng: sh reset.sh [--yes] [thư-mục-dữ-liệu-local]' >&2; exit 1; fi
      state_dir=$arg; custom_dir=1 ;;
  esac
done
state_dir=${state_dir%/}

if [ ! -x node_modules/.bin/wrangler ]; then
  echo 'Chạy npm install để cài Wrangler trước.' >&2
  exit 1
fi
# The running app keeps the database file open: refuse instead of resetting under it.
if [ "$custom_dir" -eq 0 ] && [ "$(sh scripts/dev-stop.sh --check-port | head -n 1)" = own ]; then
  echo 'App đang chạy. Tắt app (Control+C hoặc sh scripts/dev-stop.sh) rồi chạy lại.' >&2
  exit 1
fi

if [ "$yes" -eq 0 ]; then
  printf 'Lệnh này xoá toàn bộ dữ liệu local (việc, nhóm, tài khoản, ảnh) và nạp lại dữ liệu mẫu. Có sao lưu trước.\nGõ "co" để tiếp tục: '
  read -r answer || answer=
  if [ "$answer" != co ]; then
    echo 'Đã huỷ, không xoá gì.'
    exit 1
  fi
fi

if [ -d "$state_dir/v3" ]; then
  backup_dir=$(mktemp -d "${state_dir}-backup-$(date +%Y%m%d-%H%M%S).XXXXXX")
  cp -R "$state_dir/." "$backup_dir/"
  printf 'Bản sao lưu D1 và R2: %s\n' "$backup_dir"
  rm -rf "$state_dir/v3/d1" "$state_dir/v3/r2"
fi

export WRANGLER_SEND_METRICS=false
npm run db:migrate -- --persist-to "$state_dir"
if [ -f backend/db/seed.sql ]; then npm run db:seed -- --persist-to "$state_dir"; fi
echo 'Đã đặt lại dữ liệu local. Chạy sh start.sh để mở app.'
if [ -f backend/db/seed.sql ] && grep -q "'demo'" backend/db/seed.sql; then echo 'Tài khoản thử: tên đăng nhập demo, mật khẩu demo123'; fi
