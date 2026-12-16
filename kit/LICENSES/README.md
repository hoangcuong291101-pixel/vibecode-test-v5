# Licenses

Third-party material used by the kit. Originals are copied here from where they were first kept.

| File | License | Covers |
|---|---|---|
| `superpowers-MIT.txt` | MIT (obra/superpowers, copy of its `LICENSE`) | Skills adapted from superpowers, see the mapping below |
| `crud-MIT.txt` | MIT | Todos patterns (inherited from an earlier todo template). Used by the `todo` template |
| `flask-tutorial-BSD3.txt` | BSD 3-Clause | Same todos patterns (Flask tutorial). Same note as above |
| `claude-code-hooks.LICENSE` | MIT | `kit/adapters/claude/hooks` (idea from karanb192/claude-code-hooks) |
| `shadcn-MIT.txt` | MIT (shadcn/ui, standard MIT text) | `kit/shared/fe/components/ui/`: component code adapted from shadcn/ui (Radix version): Button, Card, Input, Label, Checkbox, Switch, Toggle, Badge, Dialog, AlertDialog, Sheet, Select, DropdownMenu, Tabs, Tooltip, Popover, Table, Skeleton, `cn` helper |
| `radix-MIT.txt` | MIT (radix-ui, copy of its `LICENSE`) | The `radix-ui` package: behavior and accessibility of the shadcn components, installed from npm |
| `lucide-ISC.txt` | ISC (lucide-react, copy of its `LICENSE`) | The `lucide-react` icons used in screens and components, installed from npm |
| `sonner-MIT.txt` | MIT (sonner, copy of its `LICENSE`) | The `sonner` toasts (`components/ui/sonner.tsx`), installed from npm |
| `cva-Apache-2.0.txt` | Apache-2.0 (class-variance-authority, copy of its `LICENSE`) | The `class-variance-authority` helper for component variants (`components/ui/button.tsx` and others), installed from npm |
| `humantryx-MIT.txt` | MIT (adarshaacharya/humantryx, copy of its `LICENSE`) | UI patterns (clock card, attendance history, leave & payroll layouts) adapted in `timesheet` |
| `open-hr-MIT.txt` | MIT (zeon-studio/open-hr, copy of its `LICENSE`) | UI patterns (employee profile, leave list, dashboard, sidebar groups) adapted in `timesheet` |
| `greatstack-pm-MIT.txt` | MIT (GreatStackDev/project-management, copy of its `LICENSE.md`) | UI patterns (sidebar, My Tasks, task details, team & invite dialogs, stats) adapted in `team-checklist` |
| `ayokanmi-task-MIT.txt` | MIT (Ayokanmi-Adejola/Task-Management, copy of its `LICENSE`) | Filter dialog patterns and task card ideas adapted in `team-checklist` |
| `shadcn-admin-MIT.txt` | MIT (satnaing/shadcn-admin, copy of its `LICENSE`) | Grouped sidebar shell and data-table layout ideas used by `timesheet` and `team-checklist` |

## superpowers (MIT): what the kit adapts

Source: obra/superpowers. The kit rewrites the ideas for a customer who cannot code and for its own rules (no git, no worktrees, no parallel agents, no frontend TDD). No file is copied wholesale.

| Kit file | Adapted from | What was taken |
|---|---|---|
| `skills/clarify/SKILL.md` | `brainstorming` | Find out what is wanted before building; restate the request; ask few, concrete questions with a recommendation; confirm before the spec |
| `skills/planning/SKILL.md` | `writing-plans` | Bite-sized tasks, exact file paths, no placeholders, self-review of the plan |
| `skills/debugging/SKILL.md` | `systematic-debugging` | Root cause before any fix; reproduce, narrow, hypothesis, minimal change |
| `RULES.md §1` (Proof) | `verification-before-completion` | No DONE without fresh command output as evidence |
| `skills/review/SKILL.md` | `requesting-code-review` | Reference only: shape of a review request and severity levels. Wording is the kit's own |
| `hallmark-MIT.txt` | MIT | `kit/tools/sloplint/sloplint.mjs`, copied unchanged from nutlope/hallmark (commit 04977e1); wrapped by `kit/tools/ui-lint.mjs` |
| `unslop-CC-BY-4.0.txt` | CC BY 4.0 | `kit/skills/ui-design/references/ui-checklist.md`, adapted (shortened, rewritten for this kit) from unslop by Damir Sokolovsky (@heydamir), https://github.com/heydamir/unslop |
| `anthropic-skills-frontend-design-Apache-2.0.txt` | Apache 2.0 | "Design lead principles" in `ui-checklist.md`, adapted from anthropics/skills, frontend-design (https://github.com/anthropics/skills); changed: shortened and rewritten |

## anthropics/skills (Apache 2.0)

Used only as a format reference for `SKILL.md` (frontmatter `name` and `description`, a body, optional `references/`). Ideas and format only; no files or text copied, so no license file is bundled.

