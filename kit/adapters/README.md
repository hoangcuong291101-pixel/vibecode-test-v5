# Platform adapters

Role and flow content is written once in `kit/roles/`, `kit/workflows/` and `kit/skills/`. Adapters only convert its format for each platform; they never hold their own copy of the rules.

| Platform | Install | Subagents (4 roles) | Skills installed | Hooks | Guide |
|---|---|---|---|---|---|
| Claude Code | `sh kit/adapters/claude/install.sh` | `.claude/agents/*.md` | `.claude/skills/`: `clarify`, `record`, `release`, `flow-*` | `.claude/hooks/` (6 hook + `_kitlib.py` + `roles.json`) + `settings.json` | `claude/SETUP.md` |
| Codex app / CLI | `sh kit/adapters/codex/install.sh` (Codex reads `AGENTS.md`) | `.codex/agents/*.toml` | `.agents/skills/`: `clarify`, `record`, `release`, `flow-*` | `.codex/hooks/` (same scripts) + `.codex/hooks.json`, `config.toml` | `codex/SETUP.md` |

- Job skills (`kit/skills/<role skill>/`) are **not** installed as platform skills, so the Leader does not take over their jobs. Each role file starts with "Read `kit/skills/<id>/SKILL.md` first". (Claude's `skills:` preload cannot be used: the job skills set `disable-model-invocation: true`, and such skills cannot be preloaded.)
- `*/agents/` and `*/skills/` are maintained by editing `kit/roles/`, `kit/workflows/`, or `kit/skills/` first and copying the changes by hand to both adapters (checked by `node --test kit/tools/adapters.test.mjs`). The skill files are thin wrappers pointing to `kit/workflows/` and `kit/skills/`.
- Hooks (`claude/hooks/`, one copy; the Codex installer copies them): `guard_agents.py` (one subagent at a time, no nesting, only the 4 roles may be started, `Brief:` and `Round:` in the prompt, Round 3 blocked), `protect_scope.py` (the write-permission table of `kit/RULES.md` §1), `protect_tests.py` (frozen tests), `stop_require_green.py` (no stopping while `npm test` is red; the Leader is told to call a dev or isolate, not to fix code), `session_start.py` (SessionStart: removes leftover flags, warns the AI when the install is out of date) and `session_end.py` (SessionEnd: runs `kit/tools/stop-all.sh --detach`). Helpers `_kitlib.py` (quote-aware shell parser, who is running) and `roles.json` (the 4 role ids matching `kit/roles/`, the one source for the hooks). `settings.example.json`: `defaultMode: acceptEdits`, an exact npm allow-list, and `deny` for the built-in agents (`Agent(Explore)` syntax, per Claude Code permissions docs).
- The kit runs only on these two platforms, which have real subagents (`kit/RULES.md` §12).
