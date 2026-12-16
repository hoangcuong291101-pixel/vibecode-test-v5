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
2. **Work mode + what to build (one message, no extra stop):** Default mode is `nhanh`. In short Vietnamese, show both modes, then ask what to build:
   - **Nhanh (mặc định):** test cho từng tính năng, 2 lượt kiểm duyệt (mã nguồn + ảnh chụp màn hình app thật), không test thao tác trình duyệt. Ra sản phẩm nhanh hơn, tốn ít token hơn; lỗi giao diện nhỏ có thể lọt, bạn bấm thử và góp ý.
   - **Chi tiết:** test cả thao tác trên trình duyệt, kiểm duyệt test trước khi code, 5 lượt kiểm duyệt. Chắc chắn hơn nhưng lâu hơn và tốn token hơn nhiều.
   - End with: `"Mình làm theo chế độ Nhanh. Muốn đổi sang Chi tiết thì nói 'chi tiết'."` No answer about the mode = `nhanh`.
   - Add the illustrated guide as a link (`huong-dan/index.html`): "Lần đầu dùng? Đọc hướng dẫn có ảnh ví dụ thật".
3. **Suggest a starting point:** Send the template gallery `kit/preview/index.html` as a link. If the customer already gave an idea, suggest the 1–2 closest templates from `kit/templates/INDEX.md` (1 line each: why it fits) plus **"Dự án trống"** (`starter`). Wait for the choice (or a pasted code).
4. **Create the project** with the chosen mode (`--mode nhanh|chi-tiet`; `nhanh` drops the module Playwright tests and keeps only the screenshot smoke test):
   - **Code pasted / template chosen:** Reject `VIBECODE-1` or `VIBECODE-2` and ask the customer to pick again. Choose a 1–3 word English kebab-case slug (append `-2`, `-3` on conflict) and run from `vibecode/`:
     `node kit/tools/new-project.mjs "VIBECODE-3 | template:<id>" --name <slug> --mode <mode> [--title "<Vietnamese name>"]`
   - **Empty project:** same command with `template:starter`.
   - **Combine templates:** Run `new-project.mjs` for the base template, then `node kit/tools/add.mjs --from <other-template> --module <module>` inside `projects/<slug>/` for each extra module.
3. **Install & run:** Inside `projects/<slug>/`, run `npm install` (if `node_modules` is missing) and `sh scripts/dev-open.sh`. Put the printed URL on its own line in **Xem ở** per [RULES.md](../RULES.md). Include the demo account from the project's `README.md` if present.
5. **Next:** Continue directly with [thiet-ke.md](thiet-ke.md): discovery (show what the template already has, ask what to add, change or remove), agree on the final feature list, sketch, approve. Then [lam.md](lam.md) runs the loop of the project's mode.
