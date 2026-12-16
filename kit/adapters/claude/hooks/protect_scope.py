#!/usr/bin/env python3
"""PreToolUse hook: enforce the write-permission table (GĐ5.2) and safety gates.

Who is writing:
- Claude Code (env CLAUDE_PROJECT_DIR is set): `agent_type` in the hook input names the subagent;
  no `agent_type` = the main session = the Leader.
- Codex (no such env var; tool calls carry no agent_type): the marker <root>/.kit/agent-running
  (written by guard_agents.py on SubagentStart, younger than 60 min) names the running subagent;
  no marker = the main session = the Leader. If the marker has no agent type, or the agent is not
  one of the 4 kit roles, only the kit/ rule below is enforced.

Roles (4 kit roles: planner, designer, builder, reviewer + Leader):
- Leader: specs/PLAN.md, tests/baseline.json, .kit/ (no code or tests).
- planner: specs/SPEC.md, specs/PLAN.md, */{modules,submodules}/*/SPEC.md.
- designer: sketch/, specs/DESIGN.md, specs/CHANGES.md, web-app-frontend/core/styles/theme.css.
- builder: backend/, web-app-frontend/, tests/, specs/PLAN.md
  (except SPEC.md, theme.css, tests/baseline.json, shared.lock.json, and files listed in shared.lock.json).
- reviewer (and any unknown role): read-only inside projects/.
- Writing inside kit/ is blocked for everyone.
Existing/reviewed tests stay frozen: that is protect_tests.py's job, not this one.

Data safety, Deploy gate, Cleanup gate, Git safety: enforced for every actor as before.
Applied migrations (listed in <project>/.kit/applied-migrations.json) under backend/db/migrations/
may not be written, renamed or deleted.
- Bash `wrangler d1 ... --remote` is blocked (remote runs only through `npm run db:migrate:remote` / `deploy:ci`),
  except the read-only `export`, `migrations list`, `time-travel info|list`.
- Bash `wrangler d1 time-travel restore`, and `wrangler d1 execute` whose --command / --file has
  DROP, DELETE, UPDATE or TRUNCATE, are blocked unless the flag <project>/.kit/allow-data-change exists.

Deploy gate (kit/workflows/dua-len-mang.md), for every actor: `git push`, `npm run deploy:ci`,
`wrangler deploy` (also `npx wrangler deploy`) and `gh repo create ... --push` are blocked unless the flag
<project>/.kit/allow-deploy exists and is younger than 30 minutes. The Leader creates it right after the customer's
"yes" (touch) and deletes it right after the command (rm). A forced push stays blocked even with the flag.
The normal way is `node kit/tools/cloud.mjs deploy <project>`: it is gated by the same flag (the project's own
flag; the tool removes it when it ends). `cloud.mjs check|names|verify` are never blocked. `cloud.mjs deploy|remove` run
only for the Leader: a subagent is blocked. The git push, deploy:ci and wrangler calls INSIDE cloud.mjs are child
processes the hook never sees; the gates above still catch the same commands typed by hand.

Cleanup gate (kit/workflows/dua-len-mang.md), for every actor: `wrangler delete`, `wrangler d1 delete` (also via `npx`) and
`gh repo delete` are blocked unless the flag <project>/.kit/allow-cleanup exists and is younger than 30 minutes (created right after
the customer typed the project name, deleted right after the command). `node kit/tools/cloud.mjs remove <project>` is gated by
the same flag and is Leader-only. `rm -r` / `rm -rf` aimed at a project folder (`projects/<slug>`,
`projects/*`, `projects`, or `.` / `..` while standing in a project folder) is always blocked, flag or not: a project goes to the
Trash with `mv` (not blocked), never `rm -rf`.

Git safety (kit/skills/release/SKILL.md), for every actor: `git push --force`, `-f`, `--force-with-lease`, a `+refspec`,
`git reset --hard`, `git clean` and `git add -f` are blocked; `git add` of `.dev.vars`, `.env*` (not `.env.example`),
`node_modules/` or `.kit/` is blocked, and so is a `git add -A` / `.` / `-u` or a `git commit` when `git status` /
`git diff --cached` shows such a file (checked by running git read-only in the command's folder; no git, no check).

Bash: the command is split quote-aware (_kitlib.parse_command); only simple commands whose VERB is
at the command start (after | ; && || or a newline) count. Detected: redirects > >> &> (not to /dev/null
or outside projects/), tee, cp (destination), mv, rm, unlink, truncate, sed -i, perl -i,
python -c / node -e whose code writes to a project path. `cd <dir>` inside the same command is
tracked for relative paths. The Leader may not install packages (`npm install <pkg>`; bare
`npm install` is fine). Reading is always fine. False negatives are acceptable, false positives are not.

Protocol: block = exit code 2 + reason on stderr. Unparsable input: exit 0.
"""
import glob
import json
import os
import re
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _kitlib import LEADER, actor, command_of, parse_command  # noqa: E402
THEME = "web-app-frontend/core/styles/theme.css"
BASELINE = "tests/baseline.json"
SHARED_LOCK = "shared.lock.json"
MODULE_SPEC = re.compile(r"^(?:backend|web-app-frontend)/(?:modules|submodules)/[^/]+/SPEC\.md$")
PATCH_LINE = re.compile(r"^\*\*\* (Add File|Update File|Delete File|Move to):\s*(.+?)\s*$", re.M)
# Project areas whose paths a shell command is checked for (plus kit/).
AREA = re.compile(r"^(?:backend|web-app-frontend|tests|specs|sketch)(?:/|$)|^shared\.lock\.json$")
# Paths written inside the code of `python -c` / `node -e`.
CODE_PATH = re.compile(
    r"(?<![\w./-])((?:projects/[\w.-]+/)?(?:backend|web-app-frontend|tests|specs|sketch)/[^\s'\"|;&<>)]*"
    r"|(?:projects/[\w.-]+/)?shared\.lock\.json|kit/[^\s'\"|;&<>)]*)")
CODE_WRITE = re.compile(
    r"write|append|unlink|rmSync|rmtree|remove|rename|copy|move|mkdir|truncate|touch"
    r"|\bopen\s*\([^)]*['\"][wax+]", re.I)
INSTALL = ("install", "i", "add", "uninstall", "remove")
APPLIED = os.path.join(".kit", "applied-migrations.json")
DATA_FLAG = os.path.join(".kit", "allow-data-change")
DEPLOY_FLAG = os.path.join(".kit", "allow-deploy")
CLEANUP_FLAG = os.path.join(".kit", "allow-cleanup")
DEPLOY_FLAG_MAX_AGE = 30 * 60  # seconds (also the age limit of the cleanup flag)
MIGRATION = re.compile(r"^backend/db/migrations/([^/]+\.sql)$")
DESTRUCTIVE_SQL = re.compile(r"\b(drop|delete|update|truncate)\b", re.I)
READONLY_D1 = (("export",), ("migrations", "list"), ("time-travel", "info"), ("time-travel", "list"))


def strings(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from strings(v)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            yield from strings(v)


def locked_shared_files(dirs):
    """Relative paths locked by shared.lock.json in the candidate project dirs."""
    locked = set()
    for d in dirs:
        try:
            with open(os.path.join(d, SHARED_LOCK), encoding="utf-8") as f:
                data = json.load(f)
            files = data.get("files") if isinstance(data, dict) else None
            if isinstance(files, dict):
                for p in files:
                    if isinstance(p, str):
                        locked.add(p.replace("\\", "/").lstrip("./"))
        except Exception:
            pass
    return locked


def allowed(agent, sub, op="write", locked_files=None):
    """May `agent` write `sub` (path relative to projects/<name>/, '/' separators)?"""
    top = sub.split("/", 1)[0]
    if agent == LEADER:
        if sub in ("specs/PLAN.md", BASELINE) or top == ".kit":
            return True
        return op == "delete" and sub == "specs/CHANGES.md"
    if agent == "planner":
        return sub in ("specs/SPEC.md", "specs/PLAN.md") or bool(MODULE_SPEC.match(sub))
    if agent == "designer":
        return sub in ("specs/DESIGN.md", "specs/CHANGES.md", THEME) or sub == "sketch" or sub.startswith("sketch/")
    if agent == "builder":
        if sub == "SPEC.md" or sub.endswith("/SPEC.md"):
            return False
        if sub in (THEME, BASELINE, SHARED_LOCK):
            return False
        if locked_files and sub in locked_files:
            return False
        return top in ("backend", "web-app-frontend", "tests") or sub == "specs/PLAN.md"
    if agent:  # reviewer or any agent that is not one of the 4 roles
        return False
    return True  # unnamed subagent (Codex marker without type): only the kit/ rule applies


def classify(rel):
    """('kit', None), ('project', sub) or (None, None) for a path relative to the workspace root."""
    if rel == "kit" or rel.startswith("kit/"):
        return "kit", None
    m = re.match(r"projects/[^/]+/(.+)$", rel)
    if m:
        return "project", m.group(1).rstrip("/")
    return None, None


def to_rel(path, base, root):
    p = path.replace("\\", "/")
    p = p if os.path.isabs(p) else os.path.join(base, p)
    p = os.path.normpath(p)
    try:
        return os.path.relpath(p, root).replace(os.sep, "/")
    except ValueError:
        return p.replace(os.sep, "/")


def deny(agent, target):
    who = "the Leader (main session)" if agent == LEADER else "the %s subagent" % agent
    sys.stderr.write(
        "BLOCKED: %s may not write '%s'. Write permissions: kit/RULES.md section 1 "
        "(the Leader writes docs only; each role has its own area; kit/ is read-only). "
        "Hand the work to the right role through a brief.\n" % (who, target))
    sys.exit(2)


def project_dirs(root, rel, cwd=None):
    """Project folders a path relative to the workspace root may belong to."""
    m = re.match(r"projects/([^/]+)/", rel)
    if m and m.group(1) != "_":
        return [os.path.join(root, "projects", m.group(1))]
    return [cwd or root]  # bare path (backend/..., specs/...): the project is the current folder


def applied_migrations(dirs):
    names = set()
    for d in dirs:
        try:
            with open(os.path.join(d, APPLIED), encoding="utf-8") as f:
                names.update(json.load(f))
        except Exception:
            pass
    return names


def check_path(agent, rel, target, op="write", root=None, cwd=None):
    kind, sub = classify(rel)
    if kind == "kit":
        deny(agent, target)
    dirs = project_dirs(root, rel, cwd) if root else []
    if kind == "project":
        locked = locked_shared_files(dirs) if agent == "builder" and dirs else set()
        if not allowed(agent, sub, op, locked):
            if agent == "builder" and sub in locked:
                sys.stderr.write(
                    "BLOCKED: '%s' is locked by shared.lock.json. Shared files must not be edited inside a project.\n"
                    % target)
                sys.exit(2)
            deny(agent, target)
    m = MIGRATION.match(sub or "")
    if m and root and m.group(1) in applied_migrations(dirs):
        sys.stderr.write(
            "BLOCKED: '%s' is an applied migration (listed in .kit/applied-migrations.json). Never edit, rename or "
            "delete it. Add a new migration under backend/db/migrations/ instead.\n" % target)
        sys.exit(2)


def resolve(tok, cwd, root):
    """Path relative to the workspace root for a shell word, or None when outside the checked areas."""
    if not tok or "$" in tok or tok.startswith("~") or tok == "/dev/null" or tok.startswith("&"):
        return None
    rel = to_rel(tok, cwd, root)
    if rel.startswith("..") or os.path.isabs(rel):
        return None
    kind, sub = classify(rel)
    if kind == "kit":
        return rel
    if kind == "project":
        return rel if AREA.match(sub) else None
    if not os.path.isabs(tok.replace("\\", "/")) and AREA.match(rel):
        return "projects/_/" + rel  # bare backend/... specs/...: the project is the current folder
    return None


def check_target(agent, tok, cwd, root, op="write"):
    rel = resolve(tok, cwd, root)
    if rel:
        check_path(agent, rel, tok, op, root, cwd)


def non_options(args):
    return [a for a in args if not a.startswith("-")]


def data_flag_present(root, cwd):
    if os.path.exists(os.path.join(root, DATA_FLAG)) or os.path.exists(os.path.join(cwd, DATA_FLAG)):
        return True
    return bool(glob.glob(os.path.join(root, "projects", "*", DATA_FLAG)))


def fresh_flag_present(root, cwd, flag):
    """True when <project>/<flag> exists and is at most 30 minutes old (same lookup as data_flag_present)."""
    paths = [os.path.join(root, flag), os.path.join(cwd, flag)]
    paths += glob.glob(os.path.join(root, "projects", "*", flag))
    now = time.time()
    for p in paths:
        try:
            if now - os.path.getmtime(p) <= DEPLOY_FLAG_MAX_AGE:
                return True
        except OSError:
            pass
    return False


def deploy_flag_present(root, cwd):
    return fresh_flag_present(root, cwd, DEPLOY_FLAG)


def wrangler_rest(verb, args):
    """Arguments after `wrangler` for `wrangler ...` / `npx wrangler ...`; None when the command is not wrangler."""
    if verb == "wrangler":
        return args
    if verb in ("npx", "pnpm", "yarn", "bunx", "npm", "dlx", "exec") and "wrangler" in args[:4]:
        return args[args.index("wrangler") + 1:]
    return None


def check_cleanup(verb, args, root, cwd):
    """Cleanup gate: online deletes need the fresh flag allow-cleanup; rm -r on a project folder is always blocked."""
    what = None
    rest = wrangler_rest(verb, args)
    if rest is not None:
        plain = non_options(rest)
        if plain[:1] == ["delete"]:
            what = "`wrangler delete`"
        elif plain[:2] == ["d1", "delete"]:
            what = "`wrangler d1 delete`"
    elif verb == "gh" and non_options(args)[:2] == ["repo", "delete"]:
        what = "`gh repo delete`"
    if what and not fresh_flag_present(root, cwd, CLEANUP_FLAG):
        sys.stderr.write(
            "BLOCKED: %s removes the project from the internet and cannot be undone. It runs only inside dua-len-mang, "
            "when the customer asked for it and typed the project name: then create the flag "
            "`touch projects/<name>/.kit/allow-cleanup` right before the command and `rm` it right after. "
            "The flag older than 30 minutes does not count (kit/workflows/dua-len-mang.md).\n" % what)
        sys.exit(2)
    if verb == "rm" and any(a == "--recursive" or re.match(r"^-[A-Za-z]*[rR][A-Za-z]*$", a) for a in args):
        for t in non_options(args):
            if "$" in t or t.startswith("~"):
                continue
            rel = os.path.relpath(os.path.normpath(os.path.join(cwd, t.replace("\\", "/"))), root).replace(os.sep, "/")
            parts = rel.split("/")
            if parts[0] == "projects" and len(parts) <= 2:
                sys.stderr.write(
                    "BLOCKED: `rm -r` on a project folder ('%s') cannot be undone. Move the folder to the Trash instead "
                    "(`mv`), as in kit/workflows/dua-len-mang.md.\n" % t)
                sys.exit(2)


def cloud_args(args):
    """(script, subcommand, project) for `node [opts] .../kit/tools/cloud.mjs <sub> <project> ...`; None otherwise."""
    for i, a in enumerate(args):
        if a.replace("\\", "/").endswith("kit/tools/cloud.mjs"):
            rest = non_options(args[i + 1:])
            return (rest[0] if rest else "", rest[1] if len(rest) > 1 else "")
    return None


def check_cloud(agent, verb, args, root, cwd):
    """cloud.mjs gate: deploy needs the fresh allow-deploy flag, remove the fresh allow-cleanup flag; Leader only."""
    if verb not in ("node", "nodejs"):
        return
    info = cloud_args(args)
    if not info or info[0] not in ("deploy", "remove"):
        return
    sub, project = info
    if agent != LEADER:
        sys.stderr.write(
            "BLOCKED: `cloud.mjs %s` publishes or deletes online. Only the Leader (main session) may run it "
            "(kit/RULES.md section 1).\n" % sub)
        sys.exit(2)
    flag = DEPLOY_FLAG if sub == "deploy" else CLEANUP_FLAG
    if project and re.match(r"^[\w.-]+$", project):
        base = os.path.join(root, "projects", project)
        ok = fresh_flag_present(base, base, flag) if os.path.isdir(base) else fresh_flag_present(root, cwd, flag)
    else:
        ok = fresh_flag_present(root, cwd, flag)
    if ok:
        return
    if sub == "deploy":
        sys.stderr.write(
            "BLOCKED: `cloud.mjs deploy` publishes the project online, so it needs the customer's \"yes\" first. Ask the "
            "customer (first-time online question, G4 answer, \"cập nhật lên mạng\", or the rollback answer), then "
            "`touch projects/<name>/.kit/allow-deploy` right before the command. The flag older than 30 minutes does not "
            "count (kit/workflows/dua-len-mang.md).\n")
    else:
        sys.stderr.write(
            "BLOCKED: `cloud.mjs remove` deletes online or local data and cannot be undone. It runs only inside "
            "dua-len-mang, after the customer typed the project name: `touch projects/<name>/.kit/allow-cleanup` right "
            "before the command. The flag older than 30 minutes does not count (kit/workflows/dua-len-mang.md).\n")
    sys.exit(2)


def check_deploy(verb, args, root, cwd):
    """Deploy gate: push, deploy:ci, wrangler deploy and gh repo create --push need the fresh flag allow-deploy."""
    what = None
    plain = non_options(args)
    if verb == "git":
        cdir, sub, _ = git_split(args)
        if sub == "push":
            what = "`git push`"
            if cdir:
                cwd = cdir if os.path.isabs(cdir) else os.path.join(cwd, cdir)
    elif verb in ("npm", "pnpm", "yarn", "bun") and "deploy:ci" in plain[:3] and (plain[0] == "run" or verb != "npm"):
        what = "`%s run deploy:ci`" % verb
    elif verb == "wrangler" and plain[:1] == ["deploy"]:
        what = "`wrangler deploy`"
    elif verb in ("npx", "pnpm", "yarn", "bunx", "dlx", "exec") and "wrangler" in args[:4]:
        rest = non_options(args[args.index("wrangler") + 1:])
        if rest[:1] == ["deploy"]:
            what = "`npx wrangler deploy`"
    elif verb == "gh" and plain[:2] == ["repo", "create"] and "--push" in args:
        what = "`gh repo create ... --push`"
    if what and not deploy_flag_present(root, cwd):
        sys.stderr.write(
            "BLOCKED: %s publishes the project online, so it needs the customer's \"yes\" first. Ask the customer "
            "(the G4 answer, the first-time online question, or the \"cập nhật lên mạng\" question), then create the flag "
            "`touch projects/<name>/.kit/allow-deploy` right before the command and `rm` it right after. "
            "The flag older than 30 minutes does not count (kit/RULES.md section 1, kit/workflows/lam.md).\n" % what)
        sys.exit(2)


def check_server_start(verb, args):
    """Only `sh scripts/dev-open.sh` / `sh scripts/dev-stop.sh` open and close the app (kit/RULES.md section 1; any actor)."""
    plain = non_options(args)
    rest = wrangler_rest(verb, args)
    what = None
    if rest is not None and non_options(rest)[:1] == ["dev"]:
        what = "`wrangler dev`"
    elif verb in ("npm", "pnpm", "yarn", "bun") and (plain[:2] == ["run", "dev"] or (verb != "npm" and plain[:1] == ["dev"])):
        what = "`%s run dev`" % verb
    elif verb == "start.sh" or (verb in ("sh", "bash", "zsh", "dash") and plain and os.path.basename(plain[0]) == "start.sh"):
        what = "`start.sh`"
    elif verb == "osascript":
        what = "`osascript`"
    elif verb == "open" and any(a in ("Terminal", "Terminal.app", "iTerm", "iTerm.app") for a in args):
        what = "`open -a Terminal`"
    if what:
        sys.stderr.write(
            "BLOCKED: %s starts the app outside the safe path and can leave a process running forever. "
            "Only the Leader opens the app, with `sh scripts/dev-open.sh` (and closes it with `sh scripts/dev-stop.sh`) "
            "from the project folder; it stops by itself after about 30 minutes of no use. "
            "If a sandbox blocks it, ask the customer to allow it outside the sandbox (kit/RULES.md section 1).\n" % what)
        sys.exit(2)


def sql_of(words, cwd):
    """SQL text given to `wrangler d1 execute`: --command value and the content of --file (if readable)."""
    text = []
    for i, w in enumerate(words):
        val = None
        if w in ("--command", "--file", "-c", "-f") and i + 1 < len(words):
            val = words[i + 1]
        elif w.startswith("--command=") or w.startswith("--file="):
            val = w.split("=", 1)[1]
        if val is None:
            continue
        if w.startswith("--file") or w == "-f":
            try:
                with open(val if os.path.isabs(val) else os.path.join(cwd, val), encoding="utf-8", errors="replace") as f:
                    text.append(f.read())
            except Exception:
                pass
        else:
            text.append(val)
    return re.sub(r"'(?:[^']|'')*'", "''", "\n".join(text))


def block_data(msg):
    sys.stderr.write(
        "BLOCKED: %s Run it through lam (kit/workflows/lam.md): the Leader asks the customer first, "
        "makes a backup, and for a bulk change creates the flag .kit/allow-data-change (kit/RULES.md section 11).\n" % msg)
    sys.exit(2)


def check_wrangler_d1(verb, args, root, cwd):
    """Data-safety rules for `wrangler d1 ...` (any actor)."""
    rest = wrangler_rest(verb, args)
    if rest is None:
        return
    plain = non_options(rest)
    if not plain or plain[0] != "d1":
        return
    sub = tuple(plain[1:3])
    readonly = any(sub[:len(r)] == r for r in READONLY_D1)
    flag = data_flag_present(root, cwd)
    if "--remote" in rest and not readonly:
        block_data("`wrangler d1 ... --remote` changes the online database.")
    if sub[:2] == ("time-travel", "restore") and not flag:
        block_data("`wrangler d1 time-travel restore` overwrites the online database and loses data written after the bookmark.")
    if sub[:1] == ("execute",) and not flag and DESTRUCTIVE_SQL.search(sql_of(rest, cwd)):
        block_data("`wrangler d1 execute` with DROP, DELETE, UPDATE or TRUNCATE can destroy the customer's data.")


# ---- git safety ----
GIT_ARG_OPTS = ("-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path")
SECRET_PART = re.compile(r"^(\.dev\.vars|\.env(\..*)?|node_modules|\.kit)$")
ENV_EXAMPLES = (".env.example", ".env.sample", ".env.template")


def secret_path(path):
    return any(SECRET_PART.match(p) and p not in ENV_EXAMPLES for p in path.replace("\\", "/").split("/"))


def git_split(args):
    """(dir given by -C or None, subcommand, its arguments) of `git <global options> <subcommand> ...`."""
    i, cdir = 0, None
    while i < len(args) and args[i].startswith("-"):
        if args[i] == "-C" and i + 1 < len(args):
            cdir = args[i + 1]
        i += 2 if args[i] in GIT_ARG_OPTS else 1
    return cdir, (args[i] if i < len(args) else ""), args[i + 1:]


def git_lines(cwd, argv):
    """Output lines of a read-only git command run in cwd; [] when git or the repo is missing."""
    try:
        p = subprocess.run(["git", "-c", "core.quotepath=off"] + argv, cwd=cwd if os.path.isdir(cwd) else None,
                           capture_output=True, text=True, timeout=8)
        return p.stdout.splitlines() if p.returncode == 0 else []
    except Exception:
        return []


def block_git(msg):
    sys.stderr.write("BLOCKED: %s (kit/skills/release/SKILL.md, kit/RULES.md section 1)\n" % msg)
    sys.exit(2)


def check_git(args, cwd):
    cdir, sub, rest = git_split(args)
    if cdir:
        cwd = cdir if os.path.isabs(cdir) else os.path.join(cwd, cdir)
    flags = [a for a in rest if a.startswith("-") and a != "--"]
    operands = [a for a in rest if not a.startswith("-")]
    if sub == "push" and (any(a in ("-f", "--force") or a.startswith("--force") or re.match(r"^-[A-Za-z]*f[A-Za-z]*$", a)
                              for a in flags) or any(a.startswith("+") for a in operands)):
        block_git("`git push --force` (also -f, --force-with-lease, +branch) can overwrite the saved history. Use a normal push")
    if sub == "reset" and "--hard" in flags:
        block_git("`git reset --hard` throws away work. To go back to a version use dua-len-mang (`git restore --source=vN`)")
    if sub == "clean":
        block_git("`git clean` deletes files that are not saved. Do not use it")
    if sub == "add":
        if any(a in ("-f", "--force") for a in flags):
            block_git("`git add -f` would add files that .gitignore keeps out (secrets, node_modules, .kit)")
        for o in operands:
            if secret_path(o):
                block_git("`git add %s`: secrets, node_modules and .kit/ must never be committed" % o)
        wide = any(a in ("-A", "--all", "-u", "--update") or re.match(r"^-[A-Za-z]*[Au][A-Za-z]*$", a) for a in flags) \
            or any(o in (".", "*", ":/") or o.endswith("/.") for o in operands)
        if wide:
            for line in git_lines(cwd, ["status", "--porcelain", "--untracked-files=all"]):
                path = line[3:].split(" -> ")[-1].strip('"')
                if secret_path(path):
                    block_git("`git add` would stage '%s' (secret, node_modules or .kit/). Fix .gitignore first" % path)
    if sub == "commit":
        names = git_lines(cwd, ["diff", "--cached", "--name-only"])
        if any(a in ("-a", "--all") or re.match(r"^-[A-Za-z]*a[A-Za-z]*$", a) for a in flags):
            names += git_lines(cwd, ["diff", "--name-only"])
        for path in names:
            if secret_path(path):
                block_git("this commit would contain '%s' (secret, node_modules or .kit/). Unstage it: `git restore --staged <file>`" % path)


def check_bash(agent, root, cmd, base):
    cwd = base
    for seg in parse_command(cmd):
        words = seg["words"]
        verb, args = command_of(words)
        for t in seg["redirs"]:
            check_target(agent, t, cwd, root)
        if verb == "cd":
            tgt = non_options(args)
            cwd = to_rel(tgt[0], cwd, root) if tgt and "$" not in tgt[0] and tgt[0] != "-" else root
            cwd = cwd if os.path.isabs(cwd) else os.path.join(root, cwd)
            continue
        ops = non_options(args)
        check_wrangler_d1(verb, args, root, cwd)
        if verb == "git":
            check_git(args, cwd)
        check_deploy(verb, args, root, cwd)
        check_server_start(verb, args)
        check_cleanup(verb, args, root, cwd)
        check_cloud(agent, verb, args, root, cwd)
        if verb in ("rm", "unlink", "shred", "trash"):
            for t in ops:
                check_target(agent, t, cwd, root, "delete")
        elif verb == "mv":
            for t in ops[:-1]:
                check_target(agent, t, cwd, root, "delete")
            for t in ops[-1:]:
                check_target(agent, t, cwd, root)
        elif verb == "cp":
            for t in ops[-1:]:
                check_target(agent, t, cwd, root)
        elif verb in ("tee", "truncate"):
            for t in ops:
                check_target(agent, t, cwd, root)
        elif (verb == "sed" and any(re.match(r"-\w*i|--in-place", a) for a in args)) or \
             (verb == "perl" and any(re.match(r"-\w*i", a) for a in args)):
            for t in ops:
                check_target(agent, t, cwd, root)
        elif (verb.startswith("python") and "-c" in args) or (verb == "node" and ("-e" in args or "--eval" in args)):
            code = " ".join(args)
            if CODE_WRITE.search(code):
                for m in CODE_PATH.finditer(code):
                    check_target(agent, m.group(1), cwd, root)
        elif agent == LEADER and verb in ("npm", "pnpm", "yarn") and ops and ops[0] in INSTALL:
            skip, pkgs = False, []
            for a in args[args.index(ops[0]) + 1:]:
                if skip:
                    skip = False
                elif a in ("--prefix", "-C", "-w", "--workspace"):
                    skip = True
                elif not a.startswith("-"):
                    pkgs.append(a)
            if pkgs:
                sys.stderr.write(
                    "BLOCKED: the Leader (main session) may not install packages (`%s %s %s`). "
                    "A dev asks under Questions, the Leader approves it in the next brief, the dev installs it "
                    "(kit/RULES.md section 1 and the one-library rule). Bare `npm install` is allowed.\n"
                    % (verb, ops[0], pkgs[0]))
                sys.exit(2)


def main():
    try:
        data = json.load(sys.stdin)
        if not isinstance(data, dict):
            sys.exit(0)
    except Exception:
        sys.exit(0)
    root = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    tool = data.get("tool_name", "")
    ti = data.get("tool_input") or {}
    if tool not in ("Write", "Edit", "MultiEdit", "NotebookEdit", "apply_patch", "Bash"):
        sys.exit(0)
    agent = actor(data, root)
    base = data.get("cwd") or root

    if tool in ("Write", "Edit", "MultiEdit", "NotebookEdit"):
        fp = ti.get("file_path") or ti.get("notebook_path") or ""
        if fp:
            check_path(agent, to_rel(fp, root, root), fp, "write", root)
    elif tool == "apply_patch":
        for text in strings(ti):
            for op, p in PATCH_LINE.findall(text):
                check_path(agent, to_rel(p, base, root), p, "delete" if op == "Delete File" else "write", root, base)
    else:
        check_bash(agent, root, ti.get("command") or "", base)
    sys.exit(0)


if __name__ == "__main__":
    main()
