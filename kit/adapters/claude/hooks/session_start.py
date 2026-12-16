#!/usr/bin/env python3
"""SessionStart hook (Claude Code and Codex): tidy leftovers of an earlier session and check the install.

- Only when payload `source` is missing or "startup" (Claude also fires SessionStart for compact / clear / resume,
  which must not drop consent): deletes leftover flags <root>/projects/*/.kit/allow-* older than 5 minutes (a newer
  flag may belong to another live session) and <root>/.kit/agent-running (subagent marker) when stale or ours.
- When the installed copy differs from the kit (the skill lam is missing in .claude/skills or .agents/skills,
  or the installed hooks differ from kit/adapters/claude/hooks/; checked for every source), prints one context sentence for the AI
  (stdout JSON hookSpecificOutput.additionalContext) asking it to tell the customer to run the install command again.
- Never blocks, always exits 0, prints nothing to stderr; reads the JSON payload from stdin if there is one (optional).
Workspace root = env CLAUDE_PROJECT_DIR, else payload `cwd`, else the folder two levels above .claude/ (or .codex/).
"""
import glob
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))


def find_root(data):
    cands = [os.environ.get("CLAUDE_PROJECT_DIR"), data.get("cwd"), os.path.abspath(os.path.join(HERE, "..", ".."))]
    for c in cands:
        if c and os.path.isdir(os.path.join(c, "kit")) and os.path.isdir(os.path.join(c, "projects")):
            return c
    return next((c for c in cands if c), os.getcwd())


def marker_is_stale_or_ours(root, session_id):
    path = os.path.join(root, ".kit", "agent-running")
    try:
        with open(path, encoding="utf-8") as f:
            info = json.load(f)
        sid = info.get("session_id")
        if not sid or sid == session_id or time.time() - float(info.get("started")) >= 60 * 60:
            return True
        return False
    except Exception:
        return True  # unreadable or old-format flag


def clean_flags(root, session_id=None):
    paths = []
    for p in glob.glob(os.path.join(root, "projects", "*", ".kit", "allow-*")):
        try:
            if time.time() - os.path.getmtime(p) >= 5 * 60:
                paths.append(p)
        except OSError:
            pass
    if marker_is_stale_or_ours(root, session_id):
        paths.append(os.path.join(root, ".kit", "agent-running"))
    for p in paths:
        try:
            os.remove(p)
        except OSError:
            pass


def install_mismatch(root):
    """True when the installed copy looks out of date compared with the kit."""
    parts = HERE.replace("\\", "/").split("/")
    if ".claude" in parts:
        if not os.path.isdir(os.path.join(root, ".claude", "skills", "lam")):
            return True
        src = os.path.join(root, "kit", "adapters", "claude", "hooks")
        if os.path.isdir(src) and os.path.abspath(src) != HERE:
            for f in glob.glob(os.path.join(src, "*.py")) + [os.path.join(src, "roles.json")]:
                dst = os.path.join(HERE, os.path.basename(f))
                try:
                    with open(f, "rb") as a, open(dst, "rb") as b:
                        if a.read() != b.read():
                            return True
                except OSError:
                    return True
    else:
        if os.path.isdir(os.path.join(root, ".agents")) and not os.path.isdir(os.path.join(root, ".agents", "skills", "lam")):
            return True
    return False


def main():
    data = {}
    try:
        if not sys.stdin.isatty():
            d = json.load(sys.stdin)
            if isinstance(d, dict):
                data = d
    except Exception:
        pass
    root = find_root(data)
    if data.get("source") in (None, "", "startup"):
        clean_flags(root, data.get("session_id"))
    if install_mismatch(root):
        msg = ("The installed kit in this workspace is older than the kit folder (missing skill or outdated hooks). "
               "In your first reply, tell the customer in Vietnamese to run the install command again "
               "(the one in the setup guide), then continue.")
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": msg}}))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
