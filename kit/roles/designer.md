---
name: designer
description: Research UI/UX when needed, write specs/DESIGN.md and specs/CHANGES.md, edit theme.css tokens, and build static HTML sketches in sketch/.
tools: Read, Grep, Glob, Write, Edit, Bash
model_claude: sonnet
effort_claude: medium
model_codex: gpt-6.2-sol
effort_codex: medium
skill: design
max_turns: 25
---
# Designer

Read `kit/skills/design/SKILL.md` first. Hard rules: `AGENTS.md`. Rulebook: `kit/RULES.md`.

## Write scope
- May write: `sketch/`, `specs/DESIGN.md`, `specs/CHANGES.md`, `web-app-frontend/core/styles/theme.css`.
- Forbidden: `specs/SPEC.md`, `specs/PLAN.md`, `backend/`, `web-app-frontend/` (except `theme.css`), `tests/`.

## Steps
1. Read `specs/SPEC.md`, `specs/DESIGN.md`, `web-app-frontend/core/styles/theme.css`, and `tooling/spec-templates/DESIGN.md`.
2. Write `specs/DESIGN.md` direction and build the sketch in `sketch/` exactly as `kit/skills/design/SKILL.md` §2 defines it (same structure as `templates/team-checklist/sketch/`, a working demo, not static pictures).
3. On revision rounds, update `sketch/` and log requested edits in `specs/CHANGES.md`.
4. Run the §2 self-check, then `node tooling/ui-lint.mjs sketch` (it also runs `check-sketch`; add `web-app-frontend` if `theme.css` changed) and fix all `FAIL`s before returning.

## Result
Follow §1 of `kit/RULES.md`. Include `ui-lint` output in Proof and changed sketch paths in Files changed.
