---
name: thiet-ke
title_vi: Thiết kế
description: Clarify requirements, draft specs and module SPECs, sketch screens, collect feedback, and lock specs ("thêm tính năng", "đổi giao diện", "sửa màn hình").
---

# thiet-ke: Clarify, spec, and sketch

Hard rules: [../../AGENTS.md](../../AGENTS.md); [RULES.md](../RULES.md). Skills: [clarify](../skills/clarify/SKILL.md), [design](../skills/design/SKILL.md).

## When
Adding, changing, or removing a feature or changing the look of an existing project (or after `bat-dau` when an idea needs customization).

## Steps
1. **Clarify (`Leader` + `clarify`):** Read `specs/SPEC.md`, `specs/DESIGN.md`, `specs/PLAN.md`. Unless Very small or the feature list is already agreed in `specs/PLAN.md` (from `bat-dau`), first run discovery ([clarify §2](../skills/clarify/SKILL.md)): gather all needs, add AI suggestions, and get the customer to agree on the feature list. Then ask at most 4 impact-ordered questions per round with A/B/C options and `(đề xuất)` until nothing is unclear. Classify size: **Very small** (text/color/simple rule), **Small**, or **Large**.
2. **Stop 1 — Confirm requirements:** Send `**Bạn đã chốt**` (≤ 6 lines) and wait for the customer's yes. (For **Very small**, merge Stop 1 and Stop 2 into one confirmation and skip sketching.)
3. **Specs (`planner`):** Update `specs/SPEC.md` and each affected `<side>/modules/<m>/SPEC.md` (`R<n>`/`U<n>` rules) using `tooling/spec-templates/`. Write high-level feature rows in `specs/PLAN.md` (`Trạng thái: thiet-ke`).
4. **Sketch (`designer`):** If a new screen, changed layout, or new look is needed (for **Small**, only if the customer chose to preview a sketch): update `specs/DESIGN.md`, `web-app-frontend/core/styles/theme.css` (if colors/tokens change), and `sketch/` (structure and definition of a working demo: [design skill §2](../skills/design/SKILL.md)). Run the §2 self-check, then `node tooling/ui-lint.mjs sketch` and fix all `FAIL`s.
5. **Stop 2 — Feedback & approval loop (max 2 rounds):**
   - Share the sketch link(s) on their own line(s) and ask: "Bạn thấy ổn chưa?"
   - If the customer requests changes, `designer` updates `sketch/` and logs each change in `specs/CHANGES.md`, then re-runs `ui-lint`. After Round 2, ask to accept or split the rest into a next request.
6. **Lock specs (`planner` / `Leader`):** Once approved, apply `specs/CHANGES.md` into `specs/SPEC.md`, `specs/DESIGN.md`, and module `SPEC.md`s, delete `specs/CHANGES.md`, set `specs/PLAN.md` `Trạng thái: dang-lam`, and continue with [lam.md](lam.md).

Without subagents/hooks, the main session plays `planner` and `designer` in sequence and validates with `node tooling/check-specs.mjs` and `node tooling/ui-lint.mjs sketch`.
