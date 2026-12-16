#!/bin/sh
# Upgrade an existing local Wrangler state after stopping the dev server.
set -eu
cd "$(dirname "$0")"

if [ "$#" -gt 1 ]; then
  echo 'Cách dùng: sh migrate.sh [thư-mục-dữ-liệu-local]' >&2
  exit 1
fi

state_dir=${1:-backend/.wrangler/state}
state_dir=${state_dir%/}
if [ ! -d "$state_dir/v3/d1" ]; then
  echo "Không tìm thấy D1 local ở $state_dir. Nếu mới dùng lần đầu, chạy sh start.sh." >&2
  exit 1
fi
if [ ! -x node_modules/.bin/wrangler ]; then
  echo 'Chạy npm install để cài Wrangler trước.' >&2
  exit 1
fi

backup_dir=$(mktemp -d "${state_dir}-backup-$(date +%Y%m%d-%H%M%S).XXXXXX")
cp -R "$state_dir/." "$backup_dir/"
printf 'Bản sao lưu D1 và R2: %s\n' "$backup_dir"

WRANGLER_SEND_METRICS=false npm run db:migrate -- --persist-to "$state_dir"
