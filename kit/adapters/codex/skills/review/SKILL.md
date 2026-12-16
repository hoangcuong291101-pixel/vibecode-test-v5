---
name: review
description: Independent read-only review: 2 types in fast mode (code, ui) or 5 types in detailed mode (ui, ux, security, data, test), judgment-only checklists, one report format.
---

# Review: judgment checks, never fix

For `reviewer` (read-only). Machine rules are already enforced by `npm run check` / `npm run verify` — never duplicate them in findings.

## 1. Review types & checklists
- **Fast mode (`nhanh`, 2 reviewers in parallel, after `npm run verify`):**
  - `code`: read the changed code and tests with [security-checklist.md](security-checklist.md), [data-checklist.md](data-checklist.md) and the "Fails on bug" / "Auth & isolation" items of [test-checklist.md](test-checklist.md). Report mostly `chặn`.
  - `ui`: open every screenshot in `test-results/smoke/` (desktop + mobile) and check with [ui-checklist.md](ui-checklist.md) and [ux-checklist.md](ux-checklist.md): broken or overlapping layout, cut-off text, horizontal scroll at 390px, error/blank screens, page errors from the smoke run, mismatch with `sketch/` and `specs/DESIGN.md`.
- **Detailed mode (`chi-tiet`):**
  - **Test-review gate (before code):** run `test` using [test-checklist.md](test-checklist.md) and confirm tests fail (red) for the right reason.
  - **Final review (5 reviewers in parallel):**
    - `ui`: [ui-checklist.md](ui-checklist.md) — compare smoke screenshots (`test-results/`) against `sketch/` and `specs/DESIGN.md`.
    - `ux`: [ux-checklist.md](ux-checklist.md) — user flows, Vietnamese copy, 4 states, 390px mobile usability.
    - `security`: [security-checklist.md](security-checklist.md) — role permissions, cross-user isolation, input/secret safety.
    - `data`: [data-checklist.md](data-checklist.md) — migration safety, integrity, backups, row counts, seed rules.
    - `test`: [test-checklist.md](test-checklist.md) — confirm tests were not weakened and any config change is justified.

## 2. Severity
- `chặn`: wrong behavior, missing rule/edge test, security hole, data loss, unapproved test weakening, broken UI/layout vs `DESIGN.md`.
- `nên sửa`: non-blocking polish, clearer wording, minor UX friction.

## 3. Single report template (put in Summary, end with `STATUS: DONE`)
```text
Review (<ui|ux|security|data|test>):
- [chặn|nên sửa] <tệp:dòng> - <vấn đề> - Cách tái hiện: <bước cụ thể hoặc lệnh>
(ghi "Không có lỗi." nếu sạch)
Đã kiểm tra: <lệnh đã chạy và kết quả thực tế>
Verdict: PASS | FAIL
```
`Verdict: PASS` only when there are zero `chặn` findings.
