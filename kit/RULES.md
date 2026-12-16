# RULES: judgment rules & orchestration

Machine-enforced rules (types, zod, imports, conventions, `data-test`, R/U & route tests, baseline, specs, migrations) are checked by `npm run check` and `npm run verify` inside `projects/<name>/` — never duplicate them here.

## 1. Orchestration & rounds
- **One writer at a time:** Call `planner`, `designer`, or `builder` one at a time. Only the 5 `reviewer` types (`ui`, `ux`, `security`, `data`, `test`) may run in parallel at final review.
- **No subagents/hooks (e.g. Antigravity):** The main session plays each role in sequence and uses the exit code of `npm run verify` (`0`) as the hard gate.
- **Brief & Result:** Pass `Project: projects/<name>/`, `Round: <k>`, `Goal`, `Read`, `May write`, `Done when`. Subagents return `Summary`, `Files changed`, `Questions`, `Proof` (real command tail), and end with `STATUS: DONE` or `STATUS: BLOCKED: <reason>` (stop after 3 failed attempts on the same error).
- **Round limits & 80-20:** Sketch ≤ 2 rounds; test-review gate and final review run **one pass** each: fix `chặn`, then `verify`, no re-review. Accept with **80-20** (≥ 80% works, gap non-core, no data loss or security hole). A finished feature is never re-reviewed or re-tested when moving to the next one.

## 2. Decide without asking
Apply silently; mention only if asked:
- Vietnamese errors directly under the input field; confirm before deleting; toast after saving.
- Every screen: 4 states (loading, empty, error, sending), 390px phone width, AA contrast, keyboard usable.
- Dates `dd/mm/yyyy`, money `1.000.000 ₫` (via `core/` helpers); newest first; paginate > 20 rows.
- Data belongs to the creator (`user_id`); keep the template's visual style unless asked to change it.

## 3. Asking & waiting (Leader only)
Ask only when the answer changes what is built (never technical questions). At any wait point, write the pending question in `specs/PLAN.md` (`Đang chờ`) and **end the turn**:
- **Stop 0 (Feature list):** For a new app or feature, first gather all needs + AI suggestions and agree on `**Danh sách tính năng**` (`clarify` §2) before detail questions.
- **Stop 1 (Scope):** Confirm `**Bạn đã chốt**` (`clarify`).
- **Stop 2 (Sketch):** Confirm `sketch/` link (`thiet-ke`; merged with Stop 1 for Very small changes).
- **Data loss (classes C/D):** 1 extra question with exact row count, `"không khôi phục được"` when true, defaulting to keep data.
- **Stop 4 (Accept version):** After opening the app + sending manual check list, ask `"Bạn xem thấy ổn chưa? Ổn thì mình lưu bản vN."` (plus update online if already online).
- **Remove project:** Only when asked (never suggest); ask scope (1–3) + require typing exact `<name>` + offer data backup.

## 4. Talking to the customer
- Plain Vietnamese, concrete examples, no code, no role names, no file paths, no commands (except `sh scripts/dev-open.sh` / `dev-stop.sh` if asked how to reopen outside the session).
- **Answer format:** 1–2 main sentences, then non-empty blocks separated by `---`: `**Đã xong**` · `**Xem ở**` · `**Bạn cần làm**` · `**Câu hỏi**` (always last, ≤ 5 lines/block).
- **Links:** Complete markdown link on its own line, followed by `"Bấm vào link (trong Claude/ChatGPT app link mở ngay trong cửa sổ trình duyệt của app; không mở được thì chép link dán vào Chrome)."`
- **App & login (Leader only):** Open/rebuild via `sh scripts/dev-stop.sh && sh scripts/dev-open.sh` (`--status` if unchanged); stop all via `sh kit/tools/stop-all.sh`; login via `sh kit/tools/setup-accounts.sh --ai`. Never run `start.sh` or `wrangler dev` directly.
- **Permission notice:** Before the first command group needing OS approval, tell the customer once to click `"Cho phép"`.
- **Customer works 100% in chat:** Never ask the customer to open Terminal or type a command. Run every command yourself. For commands that install, change permissions, use the network, or touch data/online state, first ask one short yes/no question; the customer's "có" is enough.
- **Steps for the customer:** Short numbered steps, 1 line each, only clicks or answers (open a link, click "Cho phép", reply "có"). Never paste commands for the customer to run.

## 5. Safety flags (Leader only)
Create under `projects/<name>/.kit/` only after customer approval (where required) and delete immediately after:
- `.kit/reviewed-tests.json`: locks reviewed tests after the test-review gate (`protect_tests`).
- `.kit/allow-test-edit`: unlocks reviewed tests after `reviewer` agrees.
- `.kit/allow-data-change`: class D migration or data restore (after customer yes).
- `.kit/allow-deploy` / `.kit/allow-cleanup`: `cloud.mjs deploy` / `cloud.mjs remove` (after customer yes).
