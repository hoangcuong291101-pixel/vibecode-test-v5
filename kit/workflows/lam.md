---
name: lam
title_vi: Làm
description: Plan tasks, write failing tests, build code, review, verify, and hand over, in fast (default) or detailed mode ("xây dựng", "làm tiếp", "tạm dừng", "lưu lại", "bàn giao").
---

# lam: Build, review, verify, and hand over

Hard rules: [../../AGENTS.md](../../AGENTS.md); [RULES.md](../RULES.md). Skills: [build](../skills/build/SKILL.md), [review](../skills/review/SKILL.md), [release](../skills/release/SKILL.md).

## Which loop
Read `mode` in `project.json`: `nhanh` → **Fast loop**; `chi-tiet` (or missing: older projects) → **Detailed loop**. Both start from confirmed specs and an approved sketch (`thiet-ke`).

## Fast loop (`nhanh`, default)
1. **Plan (`planner`):** Break `specs/SPEC.md` into `specs/PLAN.md` (`Đang làm`: `- <feature>: [ ] test → [ ] code`). Order: `db` → `be` → `fe`.
2. **Test first (`builder`):** For each feature write schema/migrations, `contract.ts` zod types, and Vitest tests covering every backend `R<n>` rule and route (+ frontend unit tests for real logic). No Playwright, no new `*.e2e.ts`. Run `npm test`, confirm red. No test-review gate, no `.kit/reviewed-tests.json`.
3. **Code until green (`builder`):** Implement until `npm run check` is green. Fix code, not tests; change a test only when the test itself is wrong, and say why in the summary.
4. **Screenshots:** Run `npm run verify` (check + build + smoke e2e that screenshots every route on desktop and 390px mobile into `test-results/smoke/` and fails on page errors).
5. **Review (2 `reviewer`s in parallel):** `code` and `ui` (`review/SKILL.md` §1). One pass only.
6. **Fix once (`builder`):** Fix all `chặn`, apply 80-20 to `nên sửa`, then `npm run verify` exit 0. No re-review, no second fix round. Update `tests/baseline.json` if tests were legitimately added.
7. **Hand over:** Same as Detailed loop step 7.

## Detailed loop (`chi-tiet`)
1. **Plan (`planner`):** Break confirmed `specs/SPEC.md` into `specs/PLAN.md` (`Đang làm`: `- <feature>: [ ] test → [ ] review test → [ ] code`). Order data-touching features: `db` → `be` → `fe`.
2. **Per feature — Test first (`builder`):** Write schema/migrations, shared `contract.ts` zod types, and tests covering every `R<n>`/`U<n>` rule and route. Run `npm test` and confirm tests fail (red).
3. **Test-review gate (`reviewer` — `test`):** Run `review` with `test-checklist.md`. One pass only (80-20): `builder` fixes the `chặn` findings, no re-review. Then Leader records `.kit/reviewed-tests.json` to lock reviewed tests.
4. **Implement (`builder`):** Write `backend/` and `web-app-frontend/` code until `npm run check` is green. Never modify reviewed tests (unless Leader sets `.kit/allow-test-edit` after `reviewer` agrees). Tick steps in `specs/PLAN.md`.
5. **Final review (5 `reviewer`s in parallel):** Run `ui`, `ux`, `security`, `data`, `test` reviewers (`review/SKILL.md`).
   - One pass only: `builder` fixes `chặn` findings, then `npm run verify`; do not re-run reviewers. `nên sửa` findings: apply 80-20 (skip if non-core). Finished features are not re-reviewed or re-tested later.
6. **Verify & baseline (`Leader`):** Run `npm run verify` inside `projects/<name>/` and confirm exit 0. If new tests were legitimately added, update `tests/baseline.json` (`node tooling/check-tests.mjs --update-baseline`).
7. **Hand over (`Leader`):** Rebuild/reopen app (`sh scripts/dev-stop.sh && sh scripts/dev-open.sh`), send link + manual check list in plain Vietnamese, and ask to accept version `vN` (Stop 4). On yes: commit & tag `vN` ([release](../skills/release/SKILL.md)), and offer/run [dua-len-mang.md](dua-len-mang.md) if online.

Without subagents/hooks, the main session plays each role in turn and uses the exit code of `npm run verify` as the hard gate.

## Short sub-flows (Leader only)
- **Tiếp tục / Làm tiếp:** Run `node kit/tools/list-projects.mjs` from `vibecode/`, let the customer pick if multiple, clear stale `.kit/allow-*`, read `specs/PLAN.md` (`Trạng thái`, `Đang chờ`, `Đang làm`), and resume that exact step.
- **Tạm dừng:** Commit local changes with `git commit` (add `(đang dở)` if `npm test` is red), set `Đang chờ: tạm dừng` in `specs/PLAN.md` if no real question is pending, run `sh kit/tools/stop-all.sh`, remove `.kit/allow-*`, and tell the customer to say `"làm tiếp"` next time.
- **Lưu lại:** Run `git add -A && git commit -m "<Vietnamese summary>"` (local only; never push; tag `vN` only at accepted handover).
- **Đổi dữ liệu (class B/C/D):** Backup first (`node scripts/db-backup.mjs <label>`), count rows before/after, and for class C/D **always ask 1 confirmation question** with exact row count and `"không khôi phục được"` (default: keep data; set `.kit/allow-data-change` only after yes).
