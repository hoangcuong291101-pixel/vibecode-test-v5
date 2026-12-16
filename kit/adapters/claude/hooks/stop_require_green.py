#!/usr/bin/env python3
"""Stop hook: do not let the AI stop while `npm run check` is red.

Finds the project root (either `root` itself when it has package.json + node_modules,
or the most recently modified project under <root>/projects/<name>/), then runs `npm run check` there.
- stop_hook_active == true -> allow (avoids infinite loops).
- Outside a project folder / no package.json + node_modules -> allow.
- Checks red -> short English reason on stderr, exit 2.
- The Leader may stop while red when specs/PLAN.md has `Đang chờ: <value>` with a value other than `–`
  (waiting for the customer): one reminder line on stderr, exit 0. Missing PLAN.md is treated as not waiting.
- Cannot run (no npm, timeout, missing `check` script) -> allow, warning only.
"""
import json
import os
import re
import signal
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _kitlib import LEADER, actor  # noqa: E402

CMD = "npm run check"
TIMEOUT = 150
SKIP_DIRS = {".git", "node_modules", ".kit", "dist", ".wrangler", ".venv", "__pycache__"}
WAITING_LINE = re.compile(r"^\s*(?:[-*]\s*)?Đang chờ:\s*(.*?)\s*$", re.I)


def has_check_script(project):
    """True when project has package.json with scripts.check and node_modules."""
    pkg = os.path.join(project, "package.json")
    if not (os.path.isfile(pkg) and os.path.isdir(os.path.join(project, "node_modules"))):
        return False
    try:
        with open(pkg, encoding="utf-8") as f:
            data = json.load(f)
        scripts = data.get("scripts") if isinstance(data, dict) else None
        return isinstance(scripts, dict) and isinstance(scripts.get("check"), str)
    except Exception:
        return False


def newest_mtime(project):
    """Return newest file mtime in a project folder, skipping heavy dirs."""
    newest = 0.0
    for d, dirs, files in os.walk(project):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for f in files:
            try:
                newest = max(newest, os.path.getmtime(os.path.join(d, f)))
            except OSError:
                pass
    return newest


def pick_project(root):
    if not root or not os.path.isdir(root):
        return None
    if has_check_script(root):
        return root
    base = os.path.join(root, "projects")
    if not os.path.isdir(base):
        return None
    best, best_t = None, -1.0
    for name in sorted(os.listdir(base)):
        d = os.path.join(base, name)
        if not has_check_script(d):
            continue
        newest = newest_mtime(d)
        if newest > best_t:
            best, best_t = d, newest
    return best


def waiting_for_customer(project):
    """True when specs/PLAN.md has `Đang chờ: <text>` where <text> is not `–` (or `-`, `—`, empty)."""
    try:
        with open(os.path.join(project, "specs", "PLAN.md"), encoding="utf-8") as f:
            lines = f.read().splitlines()
    except OSError:
        return False
    for line in lines:
        m = WAITING_LINE.match(line)
        if m:
            val = m.group(1).strip()
            return val not in ("", "–", "-", "—")
    return False


def run_tests(project):
    """Run CMD in its own process group; on timeout kill the whole group so no npm/vitest/workerd is left behind."""
    proc = subprocess.Popen(CMD, shell=True, cwd=project, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, start_new_session=True)
    try:
        out, _ = proc.communicate(timeout=TIMEOUT)
    except subprocess.TimeoutExpired:
        for sig in (signal.SIGTERM, signal.SIGKILL):
            try:
                os.killpg(proc.pid, sig)
            except OSError:
                break
            try:
                proc.communicate(timeout=5)
                break
            except subprocess.TimeoutExpired:
                continue
        raise
    return proc.returncode, out or ""


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        data = {}
    if data.get("stop_hook_active") is True:
        sys.exit(0)
    root = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    project = pick_project(root)
    if not project:
        sys.exit(0)
    try:
        rc, out = run_tests(project)
    except subprocess.TimeoutExpired:
        sys.stderr.write("Warning: `%s` exceeded %ds; skipping the green check.\n" % (CMD, TIMEOUT))
        sys.exit(0)
    if rc == 0 or "No test files found" in out:
        sys.exit(0)
    if rc == 127 or "command not found" in out or 'Missing script: "check"' in out:
        sys.stderr.write("Warning: cannot run `%s` (tool or script missing); skipping.\n" % CMD)
        sys.exit(0)
    tail = "\n".join(out.strip().splitlines()[-40:])
    if actor(data, root) == LEADER:
        if waiting_for_customer(project):
            sys.stderr.write("Reminder: checks are red (`%s` in %s); the Leader stops while waiting for the customer "
                             "(`Đang chờ:` in specs/PLAN.md) and will handle it after the customer answers.\n" % (CMD, project))
            sys.exit(0)
        sys.stderr.write(
            "CHECKS ARE RED (`%s` in %s). You may NOT stop yet. You are the Leader: do not edit code or tests "
            "yourself. Delegate the fix to `builder` (or `planner`/`designer` if specs/design need an update) "
            "within the review round limit. Last output:\n%s\n"
            % (CMD, project, tail))
        sys.exit(2)
    sys.stderr.write(
        "CHECKS ARE RED (`%s` in %s). You may NOT stop yet. Fix the issue until `%s` passes. Last output:\n%s\n"
        % (CMD, project, CMD, tail)
    )
    sys.exit(2)


if __name__ == "__main__":
    main()
