---
name: sua-loi
title_vi: Sửa lỗi
description: Reproduce a bug with a failing test, pass the test-review gate, fix the root cause, verify, and review affected areas ("bị lỗi", "không chạy", "bấm không được").
---

# sua-loi: Reproduce, fix, verify, and review

Hard rules: [../../AGENTS.md](../../AGENTS.md); [RULES.md](../RULES.md). Skills: [clarify](../skills/clarify/SKILL.md), [build](../skills/build/SKILL.md), [review](../skills/review/SKILL.md).

## When
The customer reports a bug, or a build/runtime check fails.

## Steps
1. **Collect report (`Leader` + `clarify`):** If unclear, ask only 3 open questions: what did you do, what did you see, what did you expect. If the report reveals a missing feature not in `specs/SPEC.md`, switch to [thiet-ke.md](thiet-ke.md).
2. **Reproduce with a red test (`builder`):** Trace the root cause (`file:line`) per `build/SKILL.md` (debugging section) — never guess. Write a failing test (backend unit/route or frontend/e2e) that reproduces the exact bug and confirm it fails (red).
3. **Test-review gate (`reviewer` — `test`):** Verify the test catches the exact bug and covers nearby edge cases (`test-checklist.md`). One pass: fix `chặn` findings before coding, no re-review.
4. **Fix (`builder`):** Fix the root cause cleanly without weakening existing tests, and confirm `npm run check` is green.
5. **Verify & review (`Leader` + `reviewer`):** Run `npm run verify` (exit 0). Run only the `reviewer` type(s) related to the change (`ui`, `ux`, `security`, `data`, `test`). Fix any `chặn` finding; one review pass, do not re-run reviewers.
6. **Report (`Leader`):** Reopen the app (`sh scripts/dev-stop.sh && sh scripts/dev-open.sh`) if UI changed, and tell the customer in plain Vietnamese what was fixed and how to check it.

Without subagents/hooks, the main session plays `builder` and `reviewer` in turn and uses `npm run verify` exit code 0 as the gate.
