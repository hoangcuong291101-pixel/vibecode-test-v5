#!/usr/bin/env python3
"""Hook: enforce the kit's orchestration rules for subagents.

One script, behaviour chosen by `hook_event_name`:
- PreToolUse on tool Agent (alias Task; Codex: spawn_agent): block the call when
    a. it comes from inside a subagent (subagents never start subagents),
    b. concurrency rule is violated: `builder` (and `planner`, `designer`) runs alone;
       only `reviewer` may run in parallel (up to 5 review types at once),
    c. the prompt has no `Brief:` line or no `Round: <n>` line,
    d. `Round` is 3 or more (one review pass + one fix pass; blocks the 3rd round),
    e. the subagent is not one of the 4 kit roles in roles.json (`planner`, `designer`, `builder`, `reviewer`).
- SubagentStart: append/update entry in <root>/.kit/agent-running (list of active subagents). Never blocks.
- SubagentStop: remove the stopping subagent from <root>/.kit/agent-running (delete file when empty). Never blocks.
- Anything else, or unparsable input: exit 0 silently (fail open).

Workspace root = env CLAUDE_PROJECT_DIR, else the input `cwd`.
Protocol: block = exit code 2 + reason on stderr (Claude Code and Codex feed it back to the AI).
"""
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _kitlib import active_markers, load_roles  # noqa: E402

MARKER = os.path.join(".kit", "agent-running")
STALE_SECONDS = 60 * 60
MAX_PARALLEL_REVIEWERS = 5
MAX_ROUNDS = 2
BRIEF = re.compile(r"^[ \t>*_-]*Brief:[ \t*_]*(\S+)", re.M)
ROUND = re.compile(r"^[ \t>*_-]*Round:[ \t*_]*(\d+)\b", re.M)


def workspace(data):
    return os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()


def deny(msg):
    sys.stderr.write("BLOCKED: " + msg + "\n")
    sys.exit(2)


SPAWN_TOOLS = ("Agent", "Task", "spawn_agent")


def strings(obj):
    """Every string value inside obj, recursively."""
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from strings(v)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            yield from strings(v)


def find_field(tool_input, rx):
    """First match of rx (group 1) in any string of tool_input."""
    for text in strings(tool_input):
        m = rx.search(text)
        if m:
            return m.group(1)
    return None


def _load_marker_list(path):
    """Load raw marker list from disk (supports legacy single-dict format), pruning stale entries."""
    if not os.path.exists(path):
        return []
    try:
        with open(path, encoding="utf-8") as f:
            raw = json.load(f)
        entries = raw if isinstance(raw, list) else ([raw] if isinstance(raw, dict) else [])
        now = time.time()
        out = []
        for info in entries:
            if not isinstance(info, dict):
                continue
            try:
                if now - float(info.get("started")) < STALE_SECONDS:
                    out.append(info)
            except Exception:
                continue
        return out
    except Exception:
        return []


def pre_tool_use(data, root):
    if data.get("tool_name") not in SPAWN_TOOLS:
        return
    if data.get("agent_type"):
        deny("subagents never start subagents. Report what you need in your reply and let the Leader decide.")
    roles = load_roles()
    ti0 = data.get("tool_input")
    ti0 = ti0 if isinstance(ti0, dict) else {}
    if data.get("tool_name") == "spawn_agent":
        kind = next((ti0[k] for k in ("agent_type", "agent_name", "agent") if isinstance(ti0.get(k), str)), None)
    else:
        kind = ti0.get("subagent_type") if isinstance(ti0.get("subagent_type"), str) else "general-purpose"
    if roles and kind is not None and kind not in roles:
        deny("subagent '%s' is not one of the kit roles (%s). Only these roles may be started; "
             "built-in agents (general-purpose, Explore, Plan) bypass the kit rules." % (kind, ", ".join(roles)))
    active = active_markers(root, data.get("session_id"))
    if active:
        running_types = [m.get("agent_type") or "unknown" for m in active]
        if kind == "reviewer" and all(t == "reviewer" for t in running_types):
            if len(active) >= MAX_PARALLEL_REVIEWERS:
                deny("at most %d reviewer subagents may run in parallel (5 review types)." % MAX_PARALLEL_REVIEWERS)
        else:
            deny("only reviewer subagents may run in parallel; '%s' must run alone while '%s' is active. "
                 "Wait for it to finish, then call the next one. If no subagent is running, delete .kit/agent-running."
                 % (kind or "subagent", ", ".join(running_types)))
    ti = data.get("tool_input")
    if not find_field(ti, BRIEF) or find_field(ti, ROUND) is None:
        deny("the subagent prompt must be a brief with a `Brief: <id>` line and a `Round: <k>` line. "
             "Put the brief in the prompt itself.")
    k = int(find_field(ti, ROUND))
    if k > MAX_ROUNDS:
        deny("this brief says Round %d; the limit is %d rounds (review runs one pass). "
             "Stop and report the remaining blockers to the student." % (k, MAX_ROUNDS))


def subagent_start(data, root):
    d = os.path.join(root, ".kit")
    os.makedirs(d, exist_ok=True)
    path = os.path.join(root, MARKER)
    entries = _load_marker_list(path)
    aid = data.get("agent_id")
    if aid:
        entries = [e for e in entries if e.get("agent_id") != aid]
    entries.append({
        "agent_id": aid,
        "agent_type": data.get("agent_type"),
        "started": time.time(),
        "session_id": data.get("session_id"),
    })
    with open(path, "w", encoding="utf-8") as f:
        json.dump(entries, f)


def subagent_stop(data, root):
    path = os.path.join(root, MARKER)
    if not os.path.exists(path):
        return
    entries = _load_marker_list(path)
    aid = data.get("agent_id")
    atype = data.get("agent_type")
    if aid:
        entries = [e for e in entries if e.get("agent_id") != aid]
    elif atype:
        # Remove one matching entry of that agent_type
        removed = False
        kept = []
        for e in entries:
            if not removed and e.get("agent_type") == atype:
                removed = True
                continue
            kept.append(e)
        entries = kept
    else:
        entries = []
    if entries:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(entries, f)
    else:
        try:
            os.remove(path)
        except OSError:
            pass


def main():
    try:
        data = json.load(sys.stdin)
        if not isinstance(data, dict):
            return
        root = workspace(data)
        event = data.get("hook_event_name")
        if event == "PreToolUse":
            pre_tool_use(data, root)
        elif event == "SubagentStart":
            subagent_start(data, root)
        elif event == "SubagentStop":
            subagent_stop(data, root)
    except SystemExit:
        raise
    except Exception:
        pass  # fail open


if __name__ == "__main__":
    main()
    sys.exit(0)
