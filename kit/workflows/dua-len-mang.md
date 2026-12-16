---
name: dua-len-mang
title_vi: Đưa lên mạng
description: Log in to GitHub/Cloudflare, back up, deploy online, verify URL, roll back on error, or remove the project when asked ("đưa lên mạng", "cập nhật lên mạng", "quay lại bản cũ", "xoá dự án").
---

# dua-len-mang: Deploy, update, roll back, or remove

Hard rules: [../../AGENTS.md](../../AGENTS.md); [RULES.md](../RULES.md) (Leader only). Skill: [release](../skills/release/SKILL.md).

## 1. Put online / Update online
1. **Ask once:** First time online, explain what goes online (private GitHub repo, empty online database, public URL) and get the customer's yes. For updates, get yes via G4 or `"cập nhật lên mạng"`.
2. **Login check:** Run `node kit/tools/cloud.mjs check <name>` from `vibecode/`. If exit 2, run `sh kit/tools/setup-accounts.sh --ai`, send the login link/code on its own line, and wait for `"xong"`.
3. **Pre-flight:** Confirm `npm run verify` is green and `git ls-files` has no `.dev.vars`, `.env*`, or secrets. First time: run `node kit/tools/cloud.mjs names <name> --apply`. If pushing class B/C/D migrations, record `npx wrangler d1 time-travel info DB` in `specs/PLAN.md`.
4. **Deploy:** Create `.kit/allow-deploy`, run `node kit/tools/cloud.mjs deploy <name>` from `vibecode/`, and remove `.kit/allow-deploy` immediately after.
5. **Verify & report:** Confirm `/api/health` returns `{"ok":true}` and send the live URL on its own line. Note on first deploy that online data starts empty.

## 2. Roll back (`"quay lại bản cũ"`)
1. **Ask first:** State clearly: code rolls back to `vN`, **app data does not roll back with code** (and ask if online should also update). Wait for yes.
2. **Code rollback:** Run `git restore --source=vN --staged --worktree -- . ':!backend/db/migrations' ':!backend/db/schema.sql' ':!backend/wrangler.jsonc' ':!specs'` (emergency online-only: `npx wrangler rollback --config backend/wrangler.jsonc`). Run `npm run verify`, then `cloud.mjs deploy` if online.
3. **Data restore (only if explicitly asked):** Warn that data after the backup will be lost, wait for yes, set `.kit/allow-data-change`, restore local `.kit/backups/<file>.sql` or online `wrangler d1 time-travel restore`, and remove the flag.

## 3. Remove (`"gỡ khỏi mạng"` / `"xoá dự án"` — only when asked; never suggest)
1. **Ask 2 steps:** First ask which scope: `(1)` online only (Worker, D1, GitHub repo deleted; local kept), `(2)` local only (moved to Trash; online kept), or `(3)` both. Then ask the customer to type the exact project name `<name>` and whether to keep a data backup. Wrong name = stop.
2. **Execute:** Set `.kit/allow-cleanup`, run `node kit/tools/cloud.mjs remove <name> --web|--local|--all [--no-backup]`, remove `.kit/allow-cleanup`, and report only what `cloud.mjs verify <name>` confirms is gone.
