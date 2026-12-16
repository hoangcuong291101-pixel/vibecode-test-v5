---
name: release
description: Commit, tag, deploy to Cloudflare/GitHub via cloud.mjs, manage Time Travel backups, roll back, or remove a project. Leader only.
---

# Release: saving, deploying, rolling back, removing

For the Leader only (run inside `projects/<name>/`, except `cloud.mjs` which runs from `vibecode/`).

## 1. Git commits & tags (local)
- **Forbidden always:** `git push --force` (`-f`, `--force-with-lease`), `git reset --hard`, `git clean`, or committing `.dev.vars`, `.env*`, `node_modules/`, `.kit/`.
- **Commit:** One-line Vietnamese subject (≤ 72 chars, e.g. `Thêm: lọc việc theo trạng thái`; append `(đang dở)` if `npm test` is red). Run `git status --short` first, then `git add -A && git commit -m "<subject>"`.
- **Tag:** Only after customer accepts handover (Stop 4): `git tag -a vN -m "<description>"` matching `vN`. Never move/delete pushed tags.

## 2. Online tool: `kit/tools/cloud.mjs`
Run from `vibecode/`: `node kit/tools/cloud.mjs <cmd> <project> [options] [--json]`. Exit codes: `0` done, `2` waiting for login/permission, `1` error (`Lỗi ở bước ...`).
- `check <p>`: verify GitHub + Cloudflare login. On exit 2, run `sh kit/tools/setup-accounts.sh --ai`, share the link/code, and wait for `"xong"`.
- `names <p> [--apply]`: pick free Worker/D1/repo name and update `wrangler.jsonc` / `package.json` / `project.json`.
- `deploy <p>` (requires `.kit/allow-deploy`): first-time creates private GitHub repo + D1 DB + runs `npm run deploy:ci` + pushes; updates run `npm run deploy:ci` + push. Never seed `db/seed.sql` online.
- `remove <p> --web|--local|--all [--no-backup]` (requires `.kit/allow-cleanup`): deletes online resources (with `delete_repo` scope if needed) and/or moves local folder to Trash (never `rm -rf`).
- `verify <p>`: exits 0 only when Worker, D1, and GitHub repo are all gone.

## 3. Time Travel & Rollback
- Before deploying class B/C/D migrations, record `npx wrangler d1 time-travel info DB --config backend/wrangler.jsonc`.
- **Code rollback** (never rolls data back): `git restore --source=vN --staged --worktree -- . ':!backend/db/migrations' ':!backend/db/schema.sql' ':!backend/wrangler.jsonc' ':!specs'` (emergency online-only: `npx wrangler rollback --config backend/wrangler.jsonc`).
- **Data restore** (overwrites data after backup — always ask first, set `.kit/allow-data-change`): local `.kit/backups/<file>.sql`, or online `npx wrangler d1 time-travel restore DB --timestamp <ts> --config backend/wrangler.jsonc`.
