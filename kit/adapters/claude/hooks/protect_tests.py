#!/usr/bin/env python3
"""PreToolUse hook: block edits to reviewed test files (and adding skip/only/todo).

Rules (projects live in projects/<name>/, tests in */tests/ and tests/):
- Tests are locked once the Leader writes <project>/.kit/reviewed-tests.json after the test-review gate.
  Before .kit/reviewed-tests.json exists, only .skip/.only/.todo and */tests/isolated/ are blocked.
- Once locked:
  - Edit / MultiEdit / Delete on a locked test file: blocked.
  - Write on a locked/existing test file: blocked. Write of a NEW unreviewed test file: allowed.
  - apply_patch (Codex): Update/Delete/Move of a locked test file blocked; Add of a new test file allowed;
    added lines (+) with skip/only/todo blocked.
- Adding .skip( / .only( / .todo( (or xit/xdescribe/fit/fdescribe) to any test: always blocked.
- Anything under */tests/isolated/ or tests/isolated/ needs <project>/.kit/allow-test-edit.
- Bash: the command is split quote-aware (_kitlib.parse_command); blocked when a simple command
  deletes, renames, rewrites in place, copies onto or redirects (>, >>) into a locked test file,
  or python -c / node -e writes one.
- Temporary override: a file <project>/.kit/allow-test-edit lets everything through.

Protocol: block = exit code 2 + reason on stderr (Claude Code feeds it back to the AI).
"""
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _kitlib import command_of, parse_command  # noqa: E402

FLAG = os.path.join(".kit", "allow-test-edit")
REVIEWED_FLAG = os.path.join(".kit", "reviewed-tests.json")

# Path (relative to the workspace root) of a protected test file.
TEST_PATH = re.compile(
    r"\.(test|spec)\.(ts|tsx|js|jsx|mjs|cjs)$"
    r"|(^|.*/)?tests/(?:support/)?(helpers|setup)\.ts$",
    re.I,
)
# Same idea for words of a shell command (may be a glob).
TEST_TOKEN = re.compile(
    r"\.(test|spec)\.\w"
    r"|(^|.*/)?tests/",
    re.I,
)
ISOLATED = re.compile(r"(^|.*/)?tests/isolated/")
CODE_WRITE = re.compile(
    r"write|append|unlink|rmSync|rmtree|remove|rename|copy|move|truncate"
    r"|\bopen\s*\([^)]*['\"][wax+]", re.I)
SKIP_MARK = re.compile(r"\.(skip|only|todo)\s*\(|\b(xit|xdescribe|fit|fdescribe)\s*\(")


def workspace(data):
    return os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()


def flag_present(root, rel_path=None):
    """True if the override flag exists for the project of rel_path (or any project)."""
    if os.path.exists(os.path.join(root, FLAG)):
        return True
    m = re.match(r"projects/([^/]+)/", rel_path or "")
    if m:
        return os.path.exists(os.path.join(root, "projects", m.group(1), FLAG))
    if rel_path is None:  # Bash: cannot tell which project, accept any flag
        return bool(glob.glob(os.path.join(root, "projects", "*", FLAG)))
    return False


def _reviewed_flag_paths(root, rel_path=None):
    paths = []
    if os.path.exists(os.path.join(root, REVIEWED_FLAG)):
        paths.append(os.path.join(root, REVIEWED_FLAG))
    m = re.match(r"projects/([^/]+)/", rel_path or "")
    if m:
        p = os.path.join(root, "projects", m.group(1), REVIEWED_FLAG)
        if os.path.exists(p):
            paths.append(p)
    elif rel_path is None:
        paths.extend(glob.glob(os.path.join(root, "projects", "*", REVIEWED_FLAG)))
    return paths


def _project_subpath(rel_path):
    if not rel_path:
        return ""
    m = re.match(r"projects/[^/]+/(.+)$", rel_path)
    return (m.group(1) if m else rel_path).replace("\\", "/").lstrip("./")


def is_test_locked(root, rel_path=None, absp=None, is_new=False):
    """True when .kit/reviewed-tests.json exists and locks this test file."""
    flag_paths = _reviewed_flag_paths(root, rel_path)
    if not flag_paths:
        return False
    sub = _project_subpath(rel_path)
    for fp in flag_paths:
        try:
            with open(fp, encoding="utf-8") as f:
                raw = json.load(f)
        except Exception:
            raw = {}
        listed = None
        if isinstance(raw, list):
            listed = raw
        elif isinstance(raw, dict):
            for k in ("files", "tests", "paths"):
                if isinstance(raw.get(k), list):
                    listed = raw[k]
                    break
        if listed:
            norm = {str(x).replace("\\", "/").lstrip("./") for x in listed if isinstance(x, str)}
            if rel_path is None or sub in norm:
                return True
        else:
            # Marker without explicit list: lock all existing test files (or any Bash test target)
            if not is_new and (absp is None or os.path.exists(absp)):
                return True
    return False


def deny(msg):
    sys.stderr.write(
        "BLOCKED: " + msg + "\n"
        "Reviewed tests are frozen (.kit/reviewed-tests.json): never edit them to make code pass. "
        "Fix the CODE to satisfy the test. To add coverage, create a NEW test file. "
        "If the test itself contradicts the spec, STOP and tell the leader; "
        "only the leader may create <project>/.kit/allow-test-edit to unlock test edits, "
        "and must delete it right after the fix.\n"
    )
    sys.exit(2)


def rel(path, root):
    p = path if os.path.isabs(path) else os.path.join(root, path)
    p = os.path.normpath(p)
    try:
        return os.path.relpath(p, root).replace(os.sep, "/"), p
    except ValueError:
        return p.replace(os.sep, "/"), p


PATCH_LINE = re.compile(r"^\*\*\* (Add File|Update File|Delete File|Move to):\s*(.+?)\s*$")


def strings(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from strings(v)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            yield from strings(v)


def patch_sections(ti):
    """[(op, path, added_text)] for every file section of every patch in tool_input."""
    out = []
    for text in strings(ti):
        cur = None
        for line in text.splitlines():
            m = PATCH_LINE.match(line)
            if m:
                cur = [m.group(1), m.group(2), []]
                out.append(cur)
            elif cur is not None and line.startswith("+"):
                cur[2].append(line[1:])
    return [(o, p, "\n".join(a)) for o, p, a in out]


def new_text(tool, ti):
    """Text the tool would put into the file."""
    if tool == "Write":
        return ti.get("content") or ""
    if tool == "MultiEdit":
        return "\n".join((e or {}).get("new_string", "") for e in ti.get("edits") or [])
    return ti.get("new_string") or ""


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        sys.exit(0)  # unknown input: do not block
    root = workspace(data)
    tool = data.get("tool_name", "")
    ti = data.get("tool_input") or {}

    if tool in ("Edit", "MultiEdit", "Write", "NotebookEdit"):
        fp = ti.get("file_path") or ti.get("notebook_path") or ""
        r, absp = rel(fp, root)
        if r.startswith("..") or not (TEST_PATH.search(r) or ISOLATED.search(r)):
            sys.exit(0)
        if flag_present(root, r):
            sys.exit(0)
        if ISOLATED.search(r):
            deny("tests/isolated/ needs the allow-test-edit flag ('%s')." % r)
        if SKIP_MARK.search(new_text(tool, ti)):
            deny("do not add .skip/.only/.todo to tests ('%s')." % r)
        is_new = tool == "Write" and not os.path.exists(absp)
        if is_test_locked(root, r, absp, is_new=is_new):
            deny("reviewed test file '%s' must not be modified." % r)
        sys.exit(0)

    if tool == "apply_patch":
        base = data.get("cwd") or root
        for op, p, added in patch_sections(ti):
            p = p.replace("\\", "/")
            r, absp = rel(p if os.path.isabs(p) else os.path.join(base, p), root)
            if r.startswith("..") or not (TEST_PATH.search(r) or ISOLATED.search(r)):
                continue
            if flag_present(root, r):
                continue
            if ISOLATED.search(r):
                deny("tests/isolated/ needs the allow-test-edit flag ('%s')." % r)
            if SKIP_MARK.search(added):
                deny("do not add .skip/.only/.todo to tests ('%s')." % r)
            is_new = op == "Add File" and not os.path.exists(absp)
            if is_test_locked(root, r, absp, is_new=is_new):
                deny("reviewed test file '%s' must not be modified." % r)
        sys.exit(0)

    if tool == "Bash":
        if flag_present(root):
            sys.exit(0)
        cwd = data.get("cwd") or root
        for seg in parse_command(ti.get("command") or ""):
            verb, args = command_of(seg["words"])
            ops = [a for a in args if not a.startswith("-")]
            if verb == "cd":
                if ops and "$" not in ops[0] and ops[0] != "-":
                    cwd = os.path.normpath(ops[0] if os.path.isabs(ops[0]) else os.path.join(cwd, ops[0]))
                continue
            targets = list(seg["redirs"])
            if verb in ("rm", "unlink", "shred", "trash", "mv", "truncate", "tee"):
                targets += ops
            elif verb == "cp":
                targets += ops[-1:]
            elif verb == "git" and ops and ops[0] in ("rm", "mv", "checkout", "restore"):
                targets += ops[1:]
            elif verb == "find" and "-delete" in args:
                targets += ops
            elif (verb == "sed" and any(re.match(r"-\w*i|--in-place", a) for a in args)) or \
                 (verb == "perl" and any(re.match(r"-\w*i", a) for a in args)):
                targets += ops
            elif (verb.startswith("python") and "-c" in args) or (verb == "node" and ("-e" in args or "--eval" in args)):
                code = " ".join(args)
                if CODE_WRITE.search(code):
                    targets += re.findall(
                        r"[\w./-]*(?:\.(?:test|spec)\.\w+|(?:^|.*/)?tests/[\w./-]*)",
                        code,
                    )
            for t in targets:
                if "$" in t:
                    continue
                r, absp = rel(t if os.path.isabs(t) else os.path.join(cwd, t), root)
                if r.startswith(".."):  # outside the workspace (e.g. /tmp): not a project test
                    continue
                if ISOLATED.search(t) or ISOLATED.search(r):
                    deny("tests/isolated/ needs the allow-test-edit flag ('%s')." % r)
                if (TEST_TOKEN.search(t) or TEST_TOKEN.search(r)) and is_test_locked(root, r, absp):
                    deny("shell command looks like it deletes/renames/rewrites a reviewed test file: %s" % " ".join(seg["words"])[:120])
    sys.exit(0)


if __name__ == "__main__":
    main()
