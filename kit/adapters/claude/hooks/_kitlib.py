"""Shared helpers of the kit hooks (imported by guard_agents, protect_scope, protect_tests,
stop_require_green; not a hook itself). Stdlib only.

- load_roles(): the 4 role ids from roles.json next to this file (matching kit/roles/,
  the single source). None if the file is missing (callers then skip role checks).
- active_markers(), marker_info(), marker_agent(), actor(): who is running (see protect_scope.py docstring).
- active_markers() reads the flag .kit/agent-running (list of running subagent entries, or a legacy single dict).
  guard_agents writes `session_id` into each entry; an entry whose session_id differs from the current
  payload belongs to another session and is ignored. Old flags (no session_id) and payloads without
  session_id behave as before.
- parse_command(): quote-aware split of a shell command into simple commands.
"""
import json
import os
import re
import time

HERE = os.path.dirname(os.path.abspath(__file__))
STALE_SECONDS = 60 * 60
LEADER = "leader"


def load_roles():
    try:
        with open(os.path.join(HERE, "roles.json"), encoding="utf-8") as f:
            roles = json.load(f)
        if isinstance(roles, list) and roles and all(isinstance(r, str) for r in roles):
            return tuple(roles)
    except Exception:
        pass
    return None


def active_markers(root, session_id=None):
    """List of running (not stale) subagent marker dicts for this session.
    Supports both the new list format and the legacy single-dict format."""
    try:
        with open(os.path.join(root, ".kit", "agent-running"), encoding="utf-8") as f:
            raw = json.load(f)
        entries = raw if isinstance(raw, list) else ([raw] if isinstance(raw, dict) else [])
        now = time.time()
        out = []
        for info in entries:
            if not isinstance(info, dict):
                continue
            try:
                if now - float(info.get("started")) >= STALE_SECONDS:
                    continue
            except Exception:
                continue
            if session_id and info.get("session_id") and info.get("session_id") != session_id:
                continue
            out.append(info)
        return out
    except Exception:
        return []


def marker_info(root, session_id=None):
    """The latest running (not stale) subagent flag dict of this session, or None."""
    markers = active_markers(root, session_id)
    return markers[-1] if markers else None


def marker_agent(root, session_id=None):
    """agent_type of a running (not stale) subagent, '' if running but unnamed, None if none."""
    info = marker_info(root, session_id)
    return None if info is None else (info.get("agent_type") or "")


def actor(data, root):
    """LEADER, a role id / other agent type, or '' (a subagent we cannot name)."""
    if os.environ.get("CLAUDE_PROJECT_DIR"):  # Claude Code: agent_type is in every tool call
        return data.get("agent_type") or LEADER
    agent = data.get("agent_type")
    if agent:
        return agent
    m = marker_agent(root, data.get("session_id"))
    return LEADER if m is None else m


_HEREDOC = re.compile(r"<<-?[ \t]*(['\"]?)([A-Za-z_][\w-]*)\1[^\n]*\n")


def _strip_heredocs(cmd):
    out, pos = [], 0
    while True:
        m = _HEREDOC.search(cmd, pos)
        if not m:
            out.append(cmd[pos:])
            break
        out.append(cmd[pos:m.end()])
        end = re.compile(r"^[ \t]*%s[ \t]*$" % re.escape(m.group(2)), re.M).search(cmd, m.end())
        pos = end.end() if end else len(cmd)
    return "".join(out)


def parse_command(cmd):
    """Split a shell command into simple commands, honouring quotes.

    Returns a list of {"words": [...], "redirs": [...]}: words are the unquoted words of one simple
    command (separators: ; & && || | newline, only outside quotes); redirs are the targets of > >> &>
    (not fd duplication like 2>&1). Not a full shell parser: $(...), backticks and variables are not
    expanded. Quoted text never acts as an operator or a verb.
    """
    cmd = _strip_heredocs(cmd.replace("\\\n", " "))
    segs, words, redirs = [], [], []
    cur, has, pending = [], False, None  # pending: 'out' | 'dup' | 'in' | None

    def flush_word():
        nonlocal cur, has, pending
        if not has:
            return
        w = "".join(cur)
        cur, has = [], False
        if pending == "out":
            redirs.append(w)
            pending = None
        elif pending in ("dup", "in"):
            pending = None
        else:
            words.append(w)

    def end_seg():
        nonlocal words, redirs, pending
        flush_word()
        pending = None
        if words or redirs:
            segs.append({"words": words, "redirs": redirs})
        words, redirs = [], []

    i, n = 0, len(cmd)
    while i < n:
        c = cmd[i]
        if c == "'":
            j = cmd.find("'", i + 1)
            j = n if j < 0 else j
            cur.append(cmd[i + 1:j])
            has = True
            i = j + 1
        elif c == '"':
            j, buf = i + 1, []
            while j < n and cmd[j] != '"':
                if cmd[j] == "\\" and j + 1 < n:
                    j += 1
                buf.append(cmd[j])
                j += 1
            cur.append("".join(buf))
            has = True
            i = j + 1
        elif c == "\\" and i + 1 < n:
            cur.append(cmd[i + 1])
            has = True
            i += 2
        elif c in " \t":
            flush_word()
            i += 1
        elif c in ";\n":
            end_seg()
            i += 1
        elif c == "|":
            end_seg()
            i += 2 if cmd[i + 1:i + 2] == "|" else 1
        elif c == "&":
            if cmd[i + 1:i + 2] == ">":  # &> file
                flush_word()
                i += 2
                if cmd[i:i + 1] == ">":
                    i += 1
                pending = "out"
            else:
                end_seg()
                i += 2 if cmd[i + 1:i + 2] == "&" else 1
        elif c == ">":
            if has and "".join(cur).isdigit():  # fd number before >
                cur, has = [], False
            else:
                flush_word()
            i += 1
            if cmd[i:i + 1] == ">":
                i += 1
            if cmd[i:i + 1] == "&":
                i += 1
                pending = "dup"
            else:
                if cmd[i:i + 1] == "|":
                    i += 1
                pending = "out"
        elif c == "<":
            flush_word()
            i += 1
            while i < n and cmd[i] == "<":
                i += 1
            pending = "in"
        else:
            cur.append(c)
            has = True
            i += 1
    end_seg()
    return segs


WRAPPERS = {"sudo", "env", "command", "nohup", "time", "exec"}


def command_of(words):
    """(verb basename, args) of a simple command, skipping VAR=x prefixes and wrappers."""
    k = 0
    while k < len(words) and (re.match(r"^[A-Za-z_]\w*=", words[k]) or words[k] in WRAPPERS):
        k += 1
    if k >= len(words):
        return "", []
    return os.path.basename(words[k]), words[k + 1:]
