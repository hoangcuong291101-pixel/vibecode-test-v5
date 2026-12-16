---
name: design
description: Research outside options when needed, write specs from spec-templates, and design/sketch UI meeting kit quality standards.
---

# Design: specs, research, and UI sketches

Used by `planner` (specs) and `designer` (sketches, `DESIGN.md`, `theme.css`). Machine rules (`check-specs` traceability, `ui-lint`, token/import rules) are enforced by `npm run check` and `node tooling/ui-lint.mjs`.

## 1. Using `tooling/spec-templates/`
Every project copies `kit/shared/tooling/spec-templates/` into `tooling/spec-templates/`. Follow their headings and line limits (guidance only: `check-specs.mjs` checks traceability, not format; never add `Lịch sử`, `Quyết định`, or `Đã xong`):
- `specs/SPEC.md` (≤ 60 lines): product summary, user roles, feature table linking `../backend/modules/<m>/SPEC.md` and `../web-app-frontend/modules/<m>/SPEC.md`.
- `<side>/modules/<m>/SPEC.md` (≤ 50 lines): `needs:`, `## Luật` with `R1..Rn` (backend) or `U1..Un` (frontend) one-line testable rules, and `## Cần phán đoán`.
- `specs/DESIGN.md` (≤ 60 lines): style direction, token pointer, route-to-sketch-to-module table, reference images.
- `specs/PLAN.md` (≤ 50 lines): `Trạng thái`, `Đang chờ`, `## Việc tiếp theo`, `## Đang làm`.
- During sketch feedback rounds, `designer` records requested changes in `specs/CHANGES.md`; once approved, apply to `SPEC.md`/`DESIGN.md`/module `SPEC.md`s and delete `specs/CHANGES.md`.

## 2. UI quality standards & sketching
- **Layout:** Full-screen shell with left sidebar grouped by purpose (`AppLayout.tsx`), never a narrow centered box. Group related screens into tabs.
- **Modes & motion:** Light mode default with dark mode support (`data-mode="light"` / `data-mode="dark"`). Transitions 150–250 ms.
- **Forms & permissions:** Use wide edit surfaces (`RightSheet` or dedicated page), never tiny centered modals. Include a role × action permission matrix when multiple roles exist.
- **Auth screen:** Split screen on desktop — left band in primary color (app intro + 3 highlights), right half with login/register form; collapses above form on 390px mobile.
- **Tokens & references:** Colors/radii/fonts come strictly from `web-app-frontend/core/styles/theme.css` (the sketch's `style.css` mirrors them as CSS variables; no hard-coded hex outside the token block). If `specs/DESIGN.md` lists reference images, read them first and map each screen to its image.
- **Reference sketch:** before drawing, read `kit/templates/team-checklist/sketch/`. It is the quality bar (real data, working flows, polished UI). Copy its structure and level of care, not its content.
- **Sketch structure** (`sketch/`): `index.html` (shell only: `#app`, `#toasts`, scripts, `<meta name="viewport">`), `style.css` (token variables, light + `[data-mode="dark"]`, mobile `@media` at 480px or less), `data.js` (seed with realistic Vietnamese data and relative dates), `core.js` (state + `localStorage`, hash router, toast, icons), `views*.js` (one render function per route in `DESIGN.md`), `app.js` (event delegation for `data-act` / `data-submit`, Esc/Enter). Classic scripts only: no modules, no CDN, no remote fonts; it must open from `file://`.
- **A sketch is a working demo, not a picture:**
  1. Every route in `DESIGN.md` is a real screen reachable from the sidebar or a link; sign-in and sign-out work.
  2. Every button, link, tab and filter does something visible; no `href="#"`, no decorative controls. If a control is out of scope, remove it.
  3. At least 8 realistic Vietnamese rows per list, linked entities, dates relative to today.
  4. Create/edit/delete change the data (kept in `localStorage`), with validation errors under the field, confirm before delete, toast after saving.
  5. Search, filter, sort and tabs work on that data; list rows open their detail screen.
  6. Dialogs and sheets open and close (Esc, backdrop).
  7. The 4 states (loading, empty with an action, error, sending) can be shown, e.g. from a state switcher in the sketch panel.
  8. Light and dark, desktop (~1200px) and 390px phone (drawer sidebar).
  9. Several roles: switch the demo account to see each role's view.
- **Self-check before showing the customer:** go through every route in `DESIGN.md` and click every control (or trace it in the code). Reply with a short "screen → feature/rule it shows" list and confirm no dead control. Then run the gate.
- **Gate:** `node tooling/ui-lint.mjs sketch` (sloplint + `check-sketch`; add `web-app-frontend` if `theme.css` was edited) and fix all `FAIL`s.

## 3. Research (when kit has no answer)
1. Check `kit/templates/INDEX.md`, `kit/shared/INDEX.md`, and existing modules first.
2. Search official docs (last 12 months) and check fit with **React 19 + Vite + Tailwind v4 + Hono on Cloudflare Workers (no Node-only APIs) + D1**.
3. Compare ≤ 3 options (fit, effort, caveat), recommend 1 with URL sources, and separate facts from unknowns. Never leak customer data in queries.
