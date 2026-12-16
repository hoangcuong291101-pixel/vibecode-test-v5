# Data Review Checklist

Check only judgment items (migration naming/applied edits are enforced by `check-migration`):

- **Backward compatibility**: Migration is additive-first so the previous code version still runs safely during/after deploy.
- **Class & backup**: Declared class (`A`–`D`) matches actual impact; `B`/`C`/`D` have a non-empty `.kit/backups/` file and `C`/`D` have customer approval.
- **Row counts & integrity**: Before/after row counts match expectations, `PRAGMA foreign_key_check` is empty, and cascade deletes are intentional.
- **Migration test**: `B`/`C`/`D` changes have a test inserting pre-migration rows, applying the migration, and asserting data survival.
- **Seed safety**: `backend/db/seed.sql` is idempotent (`INSERT OR IGNORE`), local-only, and contains no `UPDATE`/`DELETE`/`DROP`.
