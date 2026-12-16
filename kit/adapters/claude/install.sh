#!/bin/sh
# Claude Code setup for the vibecode/ folder. Run: sh kit/adapters/claude/install.sh
# Idempotent: running it twice gives the same result.
set -e

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$HERE/../../.." && pwd)   # vibecode/
cd "$ROOT"

echo "Cài đặt Claude Code cho thư mục: $ROOT"

# 1. Subagents (generated from kit/roles, 4 roles; the main session is the Leader, it has no file)
mkdir -p .claude/agents
n=0
for f in "$HERE"/agents/*.md; do
  [ -f "$f" ] || continue
  cp "$f" ".claude/agents/$(basename "$f")"
  n=$((n + 1))
done
echo "[1/5] Đã chép $n vai trò (subagent) vào .claude/agents/"

# 2. Skills (5 workflows + 5 skills)
mkdir -p .claude/skills
for d in .claude/skills/*/; do        # skills that are no longer generated
  [ -d "$d" ] || continue
  name=$(basename "$d")
  case "$name" in flow-*|record|bat-dau|thiet-ke|lam|sua-loi|dua-len-mang|clarify|design|build|review|release) [ -d "$HERE/skills/$name" ] || rm -rf "$d" ;; esac
done
s=0
for d in "$HERE"/skills/*/; do
  [ -d "$d" ] || continue
  name=$(basename "$d")
  mkdir -p ".claude/skills/$name"
  cp "$d"*.md ".claude/skills/$name/"
  s=$((s + 1))
done
echo "[2/5] Đã chép $s kỹ năng và luồng làm việc vào .claude/skills/"

# 3. Hooks
mkdir -p .claude/hooks
h=0
for f in "$HERE"/hooks/*.py; do
  cp "$f" .claude/hooks/
  case "$(basename "$f")" in _*) ;; *) h=$((h + 1)) ;; esac   # _kitlib.py is a helper, not a hook
done
cp "$HERE/hooks/roles.json" .claude/hooks/roles.json
echo "[3/5] Đã chép $h hook bảo vệ vào .claude/hooks/"

# 4. settings.json (merge if present)
if [ ! -f .claude/settings.json ]; then
  cp "$HERE/settings.example.json" .claude/settings.json
  echo "[4/5] Đã tạo .claude/settings.json"
elif command -v python3 >/dev/null 2>&1; then
  python3 - "$HERE/settings.example.json" .claude/settings.json <<'PY'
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
  echo "[4/5] Đã gộp cấu hình vào .claude/settings.json có sẵn (không mất mục cũ)"
else
  cp "$HERE/settings.example.json" .claude/settings.vibecode.json
  echo "[4/5] Đã có .claude/settings.json nhưng máy chưa có python3 để gộp tự động."
  echo "      Hãy mở .claude/settings.vibecode.json và chép phần \"env\" và \"hooks\" vào .claude/settings.json."
fi

# 5. CLAUDE.md (the file starts with the marker line below; it imports @AGENTS.md)
MARK="<!-- vibecode-kit -->"
if [ ! -f CLAUDE.md ]; then
  cp "$HERE/CLAUDE.md" CLAUDE.md
  echo "[5/5] Đã tạo CLAUDE.md"
elif cmp -s "$HERE/CLAUDE.md" CLAUDE.md; then
  echo "[5/5] CLAUDE.md đã đúng, giữ nguyên"
elif grep -qF "$MARK" CLAUDE.md; then
  echo "[5/5] CLAUDE.md đã có phần của kit, giữ nguyên"
else
  printf '\n' >> CLAUDE.md
  cat "$HERE/CLAUDE.md" >> CLAUDE.md
  echo "[5/5] CLAUDE.md đã có sẵn: đã thêm phần hướng dẫn của kit vào cuối tệp"
fi

echo "Xong! Hãy THOÁT Claude Code rồi MỞ LẠI để nhận vai trò, kỹ năng, hook và cấu hình mới."
echo "Sau đó mở kit/preview/index.html để chọn mẫu."
