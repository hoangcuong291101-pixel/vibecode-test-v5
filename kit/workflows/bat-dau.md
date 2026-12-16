---
name: bat-dau
title_vi: Bắt đầu dự án
description: Start a new project from a template code, a combination of templates, or an idea ("tạo dự án", "làm app", "VIBECODE-3 | template:...").
---

# bat-dau: Start a new project

Hard rules: [../../AGENTS.md](../../AGENTS.md); [RULES.md](../RULES.md).

## When
The customer pastes a `VIBECODE-3 | template:<id>` code, asks to combine templates, or describes a new app idea with no existing project.

## Steps
1. **Permission notice (once per session):** Before the first local command, tell the customer in Vietnamese that you will run setup commands and they should click "Cho phép" if a permission prompt appears.
2. **Pick or create the project:**
   - **Code pasted:** Reject `VIBECODE-1` or `VIBECODE-2` and ask the customer to pick again on `kit/preview/index.html`. For `VIBECODE-3 | template:<id>`, choose a 1–3 word English kebab-case slug (append `-2`, `-3` on conflict) and run from `vibecode/`:
     `node kit/tools/new-project.mjs "<code>" --name <slug> [--title "<Vietnamese name>"]`
   - **Idea only:** First run discovery ([clarify §2](../skills/clarify/SKILL.md)) until the customer agrees on the feature list; save it in `specs/PLAN.md` after the project exists. Then pick the closest template in `kit/templates/INDEX.md` (`starter` for an empty app without auth), build `VIBECODE-3 | template:<id>`, and run `new-project.mjs`. Do not ask the customer to pick a template.
   - **Combine templates:** Run `new-project.mjs` for the base template, then `node kit/tools/add.mjs --from <other-template> --module <module>` inside `projects/<slug>/` for each extra module.
3. **Install & run:** Inside `projects/<slug>/`, run `npm install` (if `node_modules` is missing) and `sh scripts/dev-open.sh`. Put the printed URL on its own line in **Xem ở** per [RULES.md](../RULES.md). Include the demo account from the project's `README.md` if present.
4. **Next:** If the customer's idea needs changes beyond the template, write the goal as 1–2 lines in `specs/PLAN.md` (`Việc tiếp theo`) and continue directly with [thiet-ke.md](thiet-ke.md). Otherwise ask what they want to adjust.
