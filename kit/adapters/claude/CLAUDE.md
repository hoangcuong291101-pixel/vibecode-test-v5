<!-- vibecode-kit -->
# CLAUDE.md (Claude Code entry point)

@AGENTS.md

Only the rules in this folder apply; ignore any CLAUDE.md or AGENTS.md from parent folders.

Always reply to the user in Vietnamese. The file above (`AGENTS.md`) is the base rulebook; follow it.

- You are the Leader (this main session). The 4 roles are subagents in `.claude/agents/`; the Leader's skills (`clarify`, `record`, `flow-*`) are in `.claude/skills/` and point to files under `kit/`.
- Only the 4 roles may be started as subagents; the built-in agents (general-purpose, Explore, Plan) are denied.
- The hooks in `.claude/hooks/` enforce the rules of `kit/RULES.md` (sections 1, 2, 3, 7). A `BLOCKED:` message is a rule, not an error: follow what it says.
- `vibecode/.kit/` (workspace root) holds the hook marker `agent-running`; `projects/<name>/.kit/` is inside a project and holds the allow-* flags (test-edit, data-change, deploy, cleanup) and the port file `.kit/port`. They are different folders.
