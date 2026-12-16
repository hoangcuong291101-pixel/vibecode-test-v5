#!/usr/bin/env python3
"""SessionEnd hook (Claude Code and Codex; Codex SessionEnd not verified): stop every app and background process of the kit when the session ends.

Runs `sh kit/tools/stop-all.sh --detach` (it detaches itself and returns at once, because a SessionEnd hook only gets
a second or two). Reads the JSON payload from stdin if there is one (optional). Never blocks, always exits 0, prints
nothing. Workspace root = env CLAUDE_PROJECT_DIR, else payload `cwd`, else the folder two levels above .claude/.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    data = {}
    try:
        if not sys.stdin.isatty():
            d = json.load(sys.stdin)
            if isinstance(d, dict):
                data = d
    except Exception:
        pass
    cands = [os.environ.get("CLAUDE_PROJECT_DIR"), data.get("cwd"), os.path.abspath(os.path.join(HERE, "..", ".."))]
    for c in cands:
        script = os.path.join(c, "kit", "tools", "stop-all.sh") if c else ""
        if script and os.path.isfile(script):
            subprocess.run(["sh", script, "--detach"], cwd=c, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL, timeout=2)
            return


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
