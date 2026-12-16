# Kit map

The kit is the single source of truth for students and template builders. Start at `../AGENTS.md`.

| Path | What it is |
|---|---|
| `RULES.md` | Judgment-only house rules (<= 80 lines); machine-enforced rules live in `npm run check` |
| `workflows/` | 5 flows: `bat-dau` (picks work mode `nhanh`/`chi-tiet`), `thiet-ke`, `lam` (fast loop or detailed loop), `sua-loi`, `dua-len-mang` |
| `roles/` | 4 roles: `planner`, `designer`, `builder`, `reviewer` (fast: `code`, `ui`; detailed: 5 review types) |
| `skills/` | 5 trade skills: `clarify` (discovery + AI suggestions → agreed feature list, then question rounds), `design` (§2 defines the sketch standard: working demo, structure of `templates/team-checklist/sketch/`), `build`, `review`, `release` |
| `templates/` | 6 complete runnable templates (`starter`, `team-checklist`, `inventory`, `timesheet`, `hr-management`, `cashbook`) + `INDEX.md` |
| `shared/` | Portable tests live with shared modules. Journeys through the team-checklist shell live in its submodules. Shared `root/`, `tooling/`, `tests/`, `backend/`, `web-app-frontend/` + `INDEX.md` |
| `adapters/` | Platform sync for Claude Code and Codex (`agents`, `skills`, `hooks`) |
| `preview/` | Static gallery reading auto-generated `catalog.js` |
| `tools/` | `new-project.mjs` (`--mode nhanh` drops module e2e tests), `add.mjs` (skips e2e in `nhanh` projects), `add.mjs`, `sync-shared.mjs`, `gen-index.mjs`, `pack.mjs`, `cloud.mjs`, `list-projects.mjs`, `setup-accounts.sh`, `stop-all.sh` + `*.test.mjs` |
| `LICENSES/` | Credits and licenses of reused sources |

## Where new information belongs

| Question | Destination |
|---|---|
| Judgment rule always true? | `RULES.md` |
| Machine-checkable rule? | `shared/tooling/` (`ui-lint.mjs` also runs `check-sketch.mjs`: dead buttons, `href="#"`, routes without a screen, thin sample data) or `shared/root/.oxlintrc.json` |
| Who writes what? | `roles/<role>.md` |
| How to execute a craft? | `skills/<skill>/SKILL.md` |
| Ordered user-facing flow? | `workflows/<flow>.md` |
| Product scope / UI / plan? | `<project>/specs/{SPEC,DESIGN,PLAN}.md` |
| Module rules (`R<n>`/`U<n>`)? | `<project>/<side>/modules/<m>/SPEC.md` (in `nhanh` mode `check-specs` does not require tests for `U<n>`) |
| Shared e2e a project does not use (no such screen)? | `<project>/tests/e2e-ignore.json` (globs) |
