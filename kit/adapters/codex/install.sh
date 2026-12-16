#!/bin/sh
# Codex setup for the vibecode/ folder. Run: sh kit/adapters/codex/install.sh
# Idempotent: running it twice gives the same result.
set -e

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$HERE/../../.." && pwd)   # vibecode/
cd "$ROOT"

echo "Cài đặt Codex cho thư mục: $ROOT"

# 1. Subagents (generated from kit/roles, 4 roles; the main session is the Leader, it has no file)
mkdir -p .codex/agents
n=0
for f in "$HERE"/agents/*.toml; do
  [ -f "$f" ] || continue
  cp "$f" ".codex/agents/$(basename "$f")"
  n=$((n + 1))
done
echo "[1/5] Đã chép $n vai trò (subagent) vào .codex/agents/"

# 2. Skills (5 workflows + 5 skills)
mkdir -p .agents/skills
for d in .agents/skills/*/; do        # skills that are no longer generated
  [ -d "$d" ] || continue
  name=$(basename "$d")
  case "$name" in flow-*|record|bat-dau|thiet-ke|lam|sua-loi|dua-len-mang|clarify|design|build|review|release) [ -d "$HERE/skills/$name" ] || rm -rf "$d" ;; esac
done
s=0
for d in "$HERE"/skills/*/; do
  [ -d "$d" ] || continue
  name=$(basename "$d")
  mkdir -p ".agents/skills/$name"
  cp "$d"*.md ".agents/skills/$name/"
  s=$((s + 1))
done
echo "[2/5] Đã chép $s kỹ năng và luồng làm việc vào .agents/skills/"

# 3. Hooks (single source: the Claude adapter's scripts)
mkdir -p .codex/hooks
h=0
for f in "$ROOT"/kit/adapters/claude/hooks/*.py; do
  cp "$f" .codex/hooks/
  case "$(basename "$f")" in _*) ;; *) h=$((h + 1)) ;; esac   # _kitlib.py is a helper, not a hook
done
cp "$ROOT/kit/adapters/claude/hooks/roles.json" .codex/hooks/roles.json
echo "[3/5] Đã chép $h hook bảo vệ vào .codex/hooks/"

# 4. hooks.json (merge if present)
if [ ! -f .codex/hooks.json ]; then
  cp "$HERE/hooks.json" .codex/hooks.json
  echo "[4/5] Đã tạo .codex/hooks.json"
elif command -v python3 >/dev/null 2>&1; then
  python3 - "$HERE/hooks.json" .codex/hooks.json <<'PY'
import json, sys
src = json.load(open(sys.argv[1], encoding="utf-8"))
dst_path = sys.argv[2]
dst = json.load(open(dst_path, encoding="utf-8"))

def merge(a, b):
    """Merge b into a: dicts recurse, lists append items not already present."""
    for k, v in b.items():
        if k not in a:
            a[k] = v
        elif isinstance(a[k], dict) and isinstance(v, dict):
            merge(a[k], v)
        elif isinstance(a[k], list) and isinstance(v, list):
            for item in v:
                if item not in a[k]:
                    a[k].append(item)
    return a

merged = merge(dst, src)
with open(dst_path, "w", encoding="utf-8") as f:
    json.dump(merged, f, indent=2, ensure_ascii=False)
    f.write("\n")
PY
  echo "[4/5] Đã gộp hook vào .codex/hooks.json có sẵn (không mất mục cũ)"
else
  cp "$HERE/hooks.json" .codex/hooks.vibecode.json
  echo "[4/5] Đã có .codex/hooks.json nhưng máy chưa có python3 để gộp tự động."
  echo "      Hãy mở .codex/hooks.vibecode.json và chép phần \"hooks\" vào .codex/hooks.json."
fi

# 5. config.toml
if [ ! -f .codex/config.toml ]; then
  cp "$HERE/config.toml" .codex/config.toml
  echo "[5/5] Đã tạo .codex/config.toml"
elif grep -q "max_concurrent_threads_per_session" .codex/config.toml; then
  echo "[5/5] .codex/config.toml đã có cấu hình subagent, giữ nguyên"
elif grep -Eq '^\[(agents|sandbox_workspace_write)\]' .codex/config.toml; then
  echo "[5/5] .codex/config.toml đã có mục [agents] hoặc [sandbox_workspace_write] nhưng thiếu cấu hình subagent."
  echo "      Hãy mở kit/adapters/codex/config.toml và chép các dòng còn thiếu vào .codex/config.toml."
else
  # sandbox_mode is a top-level key: appended after tables it would land in the wrong table, so skip it here
  { printf '\n# --- vibecode kit ---\n'; grep -v '^sandbox_mode' "$HERE/config.toml"; } >> .codex/config.toml
  echo "[5/5] .codex/config.toml đã có sẵn: đã thêm cấu hình subagent của kit vào cuối tệp"
fi

echo "Xong! Hãy THOÁT Codex rồi MỞ LẠI trong thư mục này để nhận vai trò, kỹ năng và cấu hình mới."
echo "Khi Codex hỏi có tin cậy (trust) thư mục không, hãy chọn tin cậy; nếu không Codex bỏ qua .codex/config.toml."
echo "Gõ /hooks và duyệt các hook của kit (đổi hook thì phải duyệt lại)."
echo "Đừng chọn mức suy luận \"Ultra\": nó chạy subagent song song, trái luật một subagent mỗi lúc."
echo "Sau đó mở kit/preview/index.html để chọn mẫu."
