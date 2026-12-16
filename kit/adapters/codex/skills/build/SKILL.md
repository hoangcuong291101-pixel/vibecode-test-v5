---
name: build
description: Implement backend, database migrations, frontend screens, tests (red first), and root-cause bug fixes following kit module patterns.
---

# Build: backend, database, frontend, testing, debugging

For `builder`. Machine rules (types, imports, zod validation, conventions, `data-test`, R/U test coverage, migration checks) are enforced by `npm run check` and `npm run verify` — do not duplicate them; run `npm run check` before returning `STATUS: DONE`.

## Reference modules (copy patterns from real code)
- Backend module: `kit/templates/team-checklist/backend/modules/personal-notes/` (`*.schema.ts`, `*.route.ts`, `*.controller.ts`, `*.service.ts`, `*.repo.ts`, `index.ts`, `tests/`).
- Frontend module: `kit/templates/team-checklist/web-app-frontend/modules/personal-notes/` (`*Screen.tsx`, `*Sheet.tsx`, `index.ts`, `tests/`).

## 1. Backend & Auth
- Keep strict layers: `route` (HTTP + `validate`) → `controller` (parse + response) → `service` (business rules, `BusinessError` with Vietnamese messages) → `repo` (parameterized SQL only).
- Enforce ownership on user-owned records (`WHERE id = ? AND user_id = ?`); return `404` when missing or owned by another user, and never leak `user_id` in responses when unneeded.

## 2. Database & Migrations (D1 / SQLite)
- New changes are always a new file `backend/db/migrations/NNNN_<kebab-name>.sql` plus `-- from migrations/<file>` appended to `backend/db/schema.sql`. Never edit applied migrations.
- **Additive-first:** Add columns/tables first (`DEFAULT` on `NOT NULL`, `NULL` default on `REFERENCES`), deploy code, and only drop legacy columns/tables in a later task so rollbacks stay safe.
- **4 classes:** `A` (add only), `B` (rebuild/backfill keeping all rows), `C` (drops data/column/cascade-parent), `D` (bulk `UPDATE`/`DELETE`).
- **Procedure for B/C/D:**
  1. Count rows before (`wrangler d1 execute DB --local --command "SELECT COUNT(*) AS n FROM <t>"`).
  2. Back up: `node scripts/db-backup.mjs <label>` (writes `.kit/backups/`).
  3. For table rebuilds: start with `PRAGMA defer_foreign_keys = on;` (never `PRAGMA foreign_keys = off`), create `new_<t>`, copy all columns, drop old, rename, recreate indexes.
  4. Check: `node tooling/check-migration.mjs --class <A|B|C|D>`.
  5. Apply `npm run db:migrate`, verify row counts + `PRAGMA foreign_key_check` (empty), then run `node tooling/check-migration.mjs --record`.

## 3. Frontend
- Use `web-app-frontend/core/` components, layout (`AppLayout`, `RightSheet`), and formatters (`dd/mm/yyyy`, `1.000.000 ₫`).
- Every screen handles 4 states cleanly: loading, empty (with guiding Vietnamese CTA), error, and sending (disabled submit button `"Đang lưu..."`).
- Show validation errors directly under the field in Vietnamese, confirm before destructive deletes, show a toast after saving, and verify layout at 390px mobile width.

## 4. Testing (red first)
- Write shared `contract.ts` zod types and failing tests (backend unit/routes, frontend unit; frontend e2e only in `chi-tiet` mode) **before** implementation; run `npm test` to confirm red.
- Class B/C/D migrations require a migration test (apply prior migrations → insert rows → apply new migration → assert data survival).
- Never weaken assertions or edit reviewed tests without `.kit/allow-test-edit` approved by `reviewer`.

## 5. Debugging (`sua-loi`)
- **Iron law:** Never propose or apply a fix before finding the root cause (`file:line`).
- Trace the failing path end-to-end (UI → `api/` → `route` → `controller` → `service` → `repo` → SQL) and compare with a working module.
- Write a red test reproducing the exact symptom first, pass the test-review gate, then fix the root cause minimally.
