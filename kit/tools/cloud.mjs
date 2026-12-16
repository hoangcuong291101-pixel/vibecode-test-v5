#!/usr/bin/env node
// Cloud helper: checks logins, picks one free name, deploys to Cloudflare, removes a project from the web, verifies it is gone.
// Replaces hand-written gh/wrangler command chains. It never waits for the keyboard (stdin is closed for every child process).
// Usage (run from vibecode/):
//   node kit/tools/cloud.mjs check  <project> [--json]
//   node kit/tools/cloud.mjs names  <project> [--apply] [--json]
//   node kit/tools/cloud.mjs deploy <project> [--json]
//   node kit/tools/cloud.mjs remove <project> --web|--local|--all [--no-backup] [--json]
//   node kit/tools/cloud.mjs verify <project> [--json]
//   <project> = folder name inside projects/ (the vibecode/ root is found from this file's location).
// Commands:
//   check   GitHub login (gh auth status + user + token scopes) and Cloudflare login (wrangler whoami; "not authenticated" in the output
//           means logged out even when the exit code is 0). Exit 0 when both are logged in, 2 when one is missing.
//   names   One name <n> for all three: Worker <n>, D1 <n>-db, GitHub repo <owner>/<n>. Base = project folder name; tries <base>, <base>-2 ... -20
//           and takes the first name that is free in all three places (never reuses an existing Worker or D1). Already named (project.json has
//           cloud.app) = kept, even when backend/wrangler.jsonc has no database_id yet (so a half-done first deploy can be re-run). --apply writes the name into backend/wrangler.jsonc (comments kept), package.json and project.json.
//   deploy  Needs .kit/allow-deploy (mtime <= 30 minutes; removed when the command ends, also on error) and a name set by names --apply.
//           First time (backend/wrangler.jsonc has no database_id): gh repo create --private (no push) -> wrangler d1 create -> write database_id ->
//           npm run deploy:ci (builds web-app-frontend/dist) -> git commit -> git push -u origin main -> health check -> project.json cloud.url.
//           Update (database_id present): npm run deploy:ci -> git push (if origin exists) -> health check.
//           Old project hooked to Workers Builds (project.json has cloud.url but no cloud.app): only git push.
//   remove  Needs .kit/allow-cleanup (same rules). --web: needs the gh scope delete_repo (else exit 2 and "NEED_SCOPE: delete_repo", nothing deleted);
//           backs up D1 to <vibecode>/backups/<name>-<yyyymmdd-hhmm>.sql (unless --no-backup) and records lastBackup in project.json, deletes Worker, D1, repo, tries to drop the scope,
//           runs verify, removes remote origin, resets cloud in project.json. --local: moves the folder to the Trash (never rm -rf). --all: --web then --local.
//   verify  Prints one line per item (Worker, D1, repo). Exit 0 when all three are gone, 1 when one still exists or cannot be checked.
// Output: short Vietnamese lines for the customer; --json prints one JSON object { ok, command, project, ... } for the AI.
// Exit codes: 0 done, 2 waiting for the customer (missing login or permission), 1 error (a Vietnamese sentence that names the failed step).
// Unverified guesses (not tested against a real wrangler/gh): the "not found" wording of wrangler for Workers and D1 (matched by the
// patterns in NOT_FOUND, case-insensitive), the layout of `wrangler whoami` and `wrangler d1 create` output, and the "Token scopes:" line of `gh auth status`.
// Multi-account Cloudflare: uses the first account (not handled).
// Node >= 22, no dependencies.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FLAG_MAX_AGE_MS = 30 * 60 * 1000;
const NOT_FOUND = /not found|does not exist|10007|could not find|could not resolve to a repository/i;
const MIN = 60 * 1000;

// ---------- output and errors ----------

class Stop extends Error {
  constructor(code, step, message, extra = {}) {
    super(message);
    this.code = code;
    this.step = step;
    this.extra = extra;
  }
}
const fail = (step, message, extra) => new Stop(1, step, message, extra);
const wait = (step, message, extra) => new Stop(2, step, message, extra);

const lines = [];
const say = (line) => lines.push(line);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- running programs ----------

// Runs a program without a shell and without stdin. Never throws; returns { ok, status, out, stdout, stderr, missing }.
function run(cmd, argv, { cwd, timeout = 2 * MIN, env: extraEnv } = {}) {
  const r = spawnSync(cmd, argv, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: '1', WRANGLER_SEND_METRICS: 'false', GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', ...extraEnv },
  });
  const stdout = r.stdout || '';
  const stderr = r.stderr || '';
  return {
    ok: r.status === 0,
    status: r.status,
    stdout,
    stderr,
    out: `${stdout}\n${stderr}`,
    missing: r.error?.code === 'ENOENT',
    timedOut: r.error?.code === 'ETIMEDOUT',
  };
}

const gh = (argv, opts) => run('gh', argv, opts);
const git = (dir, argv, opts) => run('git', argv, { cwd: dir, ...opts });

function wranglerRunner(p) {
  const localBackend = path.join(p.backendDir, 'node_modules', '.bin', 'wrangler');
  const localRoot = path.join(p.dir, 'node_modules', '.bin', 'wrangler');
  const bin = fs.existsSync(localBackend) ? localBackend : fs.existsSync(localRoot) ? localRoot : null;
  return (argv, opts = {}) =>
    bin
      ? run(bin, argv, { cwd: p.backendDir, ...opts })
      : run('npx', ['--yes', 'wrangler', ...argv], { cwd: p.backendDir, ...opts });
}

// Short reason taken from a failed process (last non-empty lines).
function reason(r) {
  if (r.missing) return 'chương trình này chưa được cài trên máy';
  if (r.timedOut) return 'chạy quá lâu nên đã dừng';
  const text = r.out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(-3).join(' | ');
  return text ? text.slice(0, 300) : `mã thoát ${r.status}`;
}

// ---------- project files ----------

const readIf = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');

function projectPaths(slug) {
  if (!slug || !/^[A-Za-z0-9._-]+$/.test(slug) || slug.startsWith('.')) throw fail('tên dự án', `Tên dự án "${slug ?? ''}" không hợp lệ.`);
  const dir = path.join(ROOT, 'projects', slug);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw fail('tìm dự án', `Không có dự án "${slug}" trong thư mục projects/.`);
  const backendDir = path.join(dir, 'backend');
  const hasBackend = fs.existsSync(backendDir) && fs.statSync(backendDir).isDirectory();
  return {
    slug,
    dir,
    backendDir: hasBackend ? backendDir : dir,
    assetsDir: hasBackend ? path.join(dir, 'web-app-frontend', 'dist') : path.join(dir, 'dist'),
    projectJson: path.join(dir, 'project.json'),
    wrangler: hasBackend ? path.join(backendDir, 'wrangler.jsonc') : path.join(dir, 'wrangler.jsonc'),
    pkg: path.join(dir, 'package.json'),
  };
}

const stripLineComments = (s) => s.replace(/^\s*\/\/.*$/gm, '');
const hasDatabaseId = (p) => /"database_id"\s*:\s*"[^"]+"/.test(stripLineComments(readIf(p.wrangler)));

function readProjectJson(p) {
  if (!fs.existsSync(p.projectJson)) throw fail('đọc project.json', 'Dự án chưa có project.json.');
  try {
    return JSON.parse(fs.readFileSync(p.projectJson, 'utf8'));
  } catch {
    throw fail('đọc project.json', 'Tệp project.json bị lỗi định dạng.');
  }
}

function writeProjectJson(p, data) {
  fs.writeFileSync(p.projectJson, JSON.stringify(data, null, 2) + '\n');
}

// Names recorded in project.json: { app, db, repo } or null.
function cloudNames(p) {
  const c = readProjectJson(p).cloud;
  return c && c.app && c.db && c.repo ? { app: c.app, db: c.db, repo: c.repo } : null;
}

const cloudUrl = (p) => readProjectJson(p).cloud?.url ?? null;
const hasLegacyLink = (p) => !(readProjectJson(p).cloud?.app) && cloudUrl(p) !== null;

// Names for old projects without cloud.app: from wrangler.jsonc / package.json.
function fallbackNames(p) {
  const w = stripLineComments(readIf(p.wrangler));
  let app = /"name"\s*:\s*"([^"]+)"/.exec(w)?.[1];
  if (!app) {
    try {
      app = JSON.parse(readIf(p.pkg)).name;
    } catch {
      app = null;
    }
  }
  if (!app) return null;
  const db = /"database_name"\s*:\s*"([^"]+)"/.exec(w)?.[1] ?? `${app}-db`;
  return { app, db, repo: null };
}

function applyNames(p, names, owner) {
  if (fs.existsSync(p.wrangler)) {
    let w = fs.readFileSync(p.wrangler, 'utf8');
    w = w.replace(/("name"\s*:\s*)"[^"]*"/, (_m, a) => `${a}"${names.app}"`);
    w = w.replace(/("database_name"\s*:\s*)"[^"]*"/, (_m, a) => `${a}"${names.db}"`);
    fs.writeFileSync(p.wrangler, w);
  }
  if (fs.existsSync(p.pkg)) {
    const pkg = JSON.parse(fs.readFileSync(p.pkg, 'utf8'));
    pkg.name = names.app;
    fs.writeFileSync(p.pkg, JSON.stringify(pkg, null, 2) + '\n');
  }
  const data = readProjectJson(p);
  data.cloud = { ...(data.cloud || {}), app: names.app, db: names.db, repo: `${owner}/${names.app}` };
  data.updatedAt = new Date().toISOString().slice(0, 10);
  writeProjectJson(p, data);
}

function writeDatabaseId(p, id) {
  let w = fs.readFileSync(p.wrangler, 'utf8');
  if (/"database_id"\s*:/.test(stripLineComments(w))) w = w.replace(/("database_id"\s*:\s*)"[^"]*"/, (_m, a) => `${a}"${id}"`);
  else if (/"database_name"\s*:\s*"[^"]*"/.test(w)) w = w.replace(/("database_name"\s*:\s*"[^"]*")/, `$1, "database_id": "${id}"`);
  else throw fail('ghi database_id', 'Không thấy "database_name" trong wrangler.jsonc để ghi database_id.');
  fs.writeFileSync(p.wrangler, w);
}

// ---------- flags ----------

function takeFlag(p, name) {
  const file = path.join(p.dir, '.kit', name);
  if (!fs.existsSync(file)) throw fail('kiểm tra câu đồng ý', `Chưa có câu đồng ý của khách (thiếu cờ ${name}), nên chưa làm gì.`);
  const age = Date.now() - fs.statSync(file).mtimeMs;
  if (age > FLAG_MAX_AGE_MS) throw fail('kiểm tra câu đồng ý', `Câu đồng ý của khách đã quá 30 phút (cờ ${name}), cần hỏi lại.`);
  return () => {
    try {
      fs.rmSync(file, { force: true });
    } catch {
      /* the folder may already be in the Trash */
    }
  };
}

// ---------- logins ----------

function ghStatus() {
  const r = gh(['auth', 'status', '-h', 'github.com'], { timeout: MIN });
  if (r.missing) return { ok: false, user: null, scopes: [], missing: true };
  const text = r.out;
  const loggedIn = r.ok && /logged in/i.test(text);
  let user = /account\s+(\S+)/i.exec(text)?.[1] ?? null;
  if (loggedIn) {
    const u = gh(['api', 'user', '--jq', '.login'], { timeout: MIN });
    if (u.ok && u.stdout.trim()) user = u.stdout.trim();
  }
  const sc = /Token scopes:\s*(.*)/i.exec(text)?.[1] ?? '';
  const quoted = [...sc.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const scopes = quoted.length ? quoted : sc.split(',').map((s) => s.trim()).filter(Boolean);
  return { ok: loggedIn, user: loggedIn ? user : null, scopes };
}

function cfStatus(wr) {
  const r = wr(['whoami'], { timeout: 3 * MIN });
  if (r.missing) return { ok: false, account: null, accountId: null, missing: true };
  const text = r.out;
  if (!r.ok && !/account/i.test(text)) return { ok: false, account: null, accountId: null, error: reason(r) };
  if (/not authenticated|not logged in/i.test(text)) return { ok: false, account: null, accountId: null };
  const row = /│\s*([^│\n]*?)\s*│\s*([0-9a-f]{32})\s*│/.exec(text) ?? /\|\s*([^|\n]*?)\s*\|\s*([0-9a-f]{32})\s*\|/.exec(text);
  const accountId = row?.[2] ?? /\b([0-9a-f]{32})\b/.exec(text)?.[1] ?? null;
  return { ok: r.ok, account: row?.[1] ?? null, accountId };
}

// Stops with exit 2 when a login is missing; returns { gh, cf, owner }.
function requireLogins(wr) {
  const g = ghStatus();
  const c = cfStatus(wr);
  const missing = [];
  if (!g.ok) missing.push('GitHub');
  if (!c.ok) missing.push('Cloudflare');
  if (missing.length) {
    throw wait('kiểm tra đăng nhập', `Chưa đăng nhập ${missing.join(' và ')}.`, { github: g, cloudflare: c });
  }
  return { gh: g, cf: c, owner: g.user };
}

// ---------- existence checks ----------

// 'exists' | 'gone'; anything else (network, login) stops with exit 1 instead of guessing.
function workerState(wr, name) {
  const r = wr(['deployments', 'list', '--name', name, '--json'], { timeout: 3 * MIN });
  if (r.ok) return 'exists';
  if (!r.missing && !r.timedOut && NOT_FOUND.test(r.out)) return 'gone';
  throw fail('kiểm tra ứng dụng trên mạng', `Không kiểm được ứng dụng "${name}" trên Cloudflare: ${reason(r)}`);
}

function d1Names(wr) {
  const r = wr(['d1', 'list', '--json'], { timeout: 3 * MIN });
  if (!r.ok) throw fail('kiểm tra dữ liệu trên mạng', `Không đọc được danh sách dữ liệu trên Cloudflare: ${reason(r)}`);
  try {
    const data = JSON.parse(r.stdout.slice(r.stdout.indexOf('[')));
    return new Set(data.map((d) => d.name));
  } catch {
    throw fail('kiểm tra dữ liệu trên mạng', 'Không đọc được danh sách dữ liệu trên Cloudflare (đầu ra lạ).');
  }
}

function repoState(owner, name) {
  const r = gh(['repo', 'view', `${owner}/${name}`], { timeout: MIN });
  if (r.ok) return 'exists';
  if (!r.missing && !r.timedOut && NOT_FOUND.test(r.out)) return 'gone';
  throw fail('kiểm tra kho GitHub', `Không kiểm được kho "${owner}/${name}" trên GitHub: ${reason(r)}`);
}

// ---------- commands ----------

function cmdCheck(p, wr, res) {
  const g = ghStatus();
  const c = cfStatus(wr);
  res.github = { ok: g.ok, user: g.user, scopes: g.scopes };
  res.cloudflare = { ok: c.ok, account: c.account, accountId: c.accountId };
  say(g.ok ? `GitHub: đã đăng nhập (${g.user ?? 'không rõ tên'}).` : 'GitHub: chưa đăng nhập.');
  say(c.ok ? `Cloudflare: đã đăng nhập${c.account ? ` (${c.account})` : ''}.` : 'Cloudflare: chưa đăng nhập.');
  if (!g.ok || !c.ok) throw wait('kiểm tra đăng nhập', 'Còn thiếu đăng nhập, cần khách đăng nhập trước.', {});
}

function cmdNames(p, wr, res, opts) {
  const current = cloudNames(p);
  if (current) {
    // Kept as is: a name already recorded (also after a half-finished first deploy).
    Object.assign(res, { alreadySet: true, app: current.app, db: current.db, repo: current.repo, applied: false });
    say(`Tên đã đặt: ${current.app}.`);
    return;
  }
  const { owner } = requireLogins(wr);
  const base = p.slug;
  const dbs = d1Names(wr);
  let chosen = null;
  for (let n = 1; n <= 20 && !chosen; n++) {
    const t = n === 1 ? base : `${base}-${n}`;
    if (workerState(wr, t) === 'exists') continue;
    if (dbs.has(`${t}-db`)) continue;
    if (repoState(owner, t) === 'exists') continue;
    chosen = t;
  }
  if (!chosen) throw fail('chọn tên', `Không tìm được tên trống từ "${base}" đến "${base}-20". Cần đổi tên gốc.`);
  Object.assign(res, { alreadySet: false, app: chosen, db: `${chosen}-db`, repo: `${owner}/${chosen}`, renamed: chosen !== base, applied: false });
  if (chosen !== base) say(`Tên ${base} đã có người dùng trên mạng, mình dùng ${chosen}.`);
  else say(`Tên ${chosen} còn trống trên mạng.`);
  if (opts.apply) {
    applyNames(p, { app: chosen, db: `${chosen}-db` }, owner);
    res.applied = true;
    say('Đã ghi tên vào dự án.');
  }
}

async function health(url, seconds = 60) {
  const target = `${url.replace(/\/+$/, '')}/api/health`;
  const end = Date.now() + seconds * 1000;
  for (;;) {
    try {
      const r = await fetch(target, { signal: AbortSignal.timeout(10 * 1000) });
      if (r.ok) return true;
    } catch {
      /* try again */
    }
    if (Date.now() >= end) return false;
    await sleep(4000);
  }
}

function gitCommitAll(p, message) {
  const add = git(p.dir, ['add', '-A']);
  if (!add.ok) throw fail('lưu bản mã (git add)', `Không lưu được thay đổi bằng git: ${reason(add)}`);
  if (!git(p.dir, ['status', '--porcelain']).stdout.trim()) return false;
  const has = (k) => git(p.dir, ['config', '--get', k]).stdout.trim() !== '';
  const identity = has('user.name') && has('user.email') ? [] : ['-c', 'user.name=Vibecode', '-c', 'user.email=vibecode@localhost'];
  const c = git(p.dir, [...identity, '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', message]);
  if (!c.ok) throw fail('lưu bản mã (git commit)', `Không lưu được bản mã bằng git: ${reason(c)}`);
  return true;
}

const hasOrigin = (p) => git(p.dir, ['remote', 'get-url', 'origin']).ok;

function push(p) {
  const r = git(p.dir, ['push', '-u', 'origin', 'main', '--follow-tags'], { timeout: 5 * MIN });
  if (!r.ok) throw fail('đẩy mã lên GitHub', `Không đẩy được mã lên GitHub: ${reason(r)}`);
}

function runDeployCi(p, accountId) {
  if (!fs.existsSync(path.join(p.dir, 'node_modules'))) {
    const i = run('npm', ['install', '--no-audit', '--no-fund'], { cwd: p.dir, timeout: 10 * MIN });
    if (!i.ok) throw fail('cài thư viện', `Không cài được thư viện của dự án: ${reason(i)}`);
  }
  const d = run('npm', ['run', 'deploy:ci'], { cwd: p.dir, timeout: 10 * MIN });
  if (!d.ok && /register a workers\.dev subdomain|you need to register|workers\.dev subdomain/i.test(d.out)) {
    // Guess, not verified against a real wrangler: a new Cloudflare account has no workers.dev subdomain yet.
    const open = accountId ? `https://dash.cloudflare.com/${accountId}/workers/onboarding` : 'https://dash.cloudflare.com/';
    lines.push(`OPEN_URL: ${open}`);
    throw wait('chọn tên miền workers.dev', "Tài khoản Cloudflare cần chọn tên miền workers.dev một lần: bấm link, chọn tên, bấm lưu, rồi nhắn 'xong'.", { needSubdomain: true });
  }
  if (!d.ok) throw fail('đưa ứng dụng lên Cloudflare', `Đưa lên mạng không thành công: ${reason(d)}`);
  const url = /https:\/\/[A-Za-z0-9._-]+\.workers\.dev/.exec(d.out)?.[0] ?? null;
  return url;
}

async function cmdDeploy(p, wr, res) {
  const release = takeFlag(p, 'allow-deploy');
  try {
    if (!fs.existsSync(path.join(p.dir, '.git'))) throw fail('kiểm tra git', 'Dự án chưa có kho git trong thư mục (không có .git).');
    if (hasLegacyLink(p)) {
      requireLogins(wr);
      push(p);
      res.mode = 'legacy';
      say('Bản này đang tự cập nhật qua GitHub (cách cũ).');
      return;
    }
    const names = cloudNames(p);
    if (!names) throw fail('kiểm tra tên', 'Chưa đặt tên trên mạng cho dự án; cần chạy "names --apply" trước.');
    const { owner, cf } = requireLogins(wr);
    const first = !hasDatabaseId(p);
    res.mode = first ? 'first' : 'update';
    let url = null;

    if (first) {
      if (!hasOrigin(p)) {
        const c = gh(['repo', 'create', names.app, '--private', '--source', '.', '--remote', 'origin'], { cwd: p.dir, timeout: 3 * MIN });
        if (!c.ok) throw fail('tạo kho GitHub', `Không tạo được kho GitHub "${owner}/${names.app}": ${reason(c)}`);
        say('Đã tạo kho GitHub riêng tư.');
      }
      const d = wr(['d1', 'create', names.db], { timeout: 3 * MIN });
      if (!d.ok) throw fail('tạo dữ liệu trên Cloudflare', `Không tạo được dữ liệu "${names.db}" trên Cloudflare: ${reason(d)}`);
      let id = /database_id["\s:=]+"?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(d.out)?.[1]
        ?? /\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i.exec(d.out)?.[1];
      if (!id) {
        const l = wr(['d1', 'list', '--json'], { timeout: 3 * MIN });
        try {
          id = JSON.parse(l.stdout.slice(l.stdout.indexOf('['))).find((x) => x.name === names.db)?.uuid;
        } catch {
          /* handled below */
        }
      }
      if (!id) throw fail('tạo dữ liệu trên Cloudflare', `Đã tạo dữ liệu "${names.db}" nhưng không đọc được mã của nó.`);
      writeDatabaseId(p, id);
      res.databaseId = id;
      say('Đã tạo dữ liệu trên mạng (bắt đầu trống).');
      url = runDeployCi(p, cf.accountId);
      if (!url) throw fail('lấy địa chỉ ứng dụng', 'Đã đưa lên mạng nhưng không đọc được địa chỉ ứng dụng từ kết quả.');
      const data = readProjectJson(p);
      data.cloud = { ...(data.cloud || {}), url, status: 'online' };
      data.updatedAt = new Date().toISOString().slice(0, 10);
      writeProjectJson(p, data);
      gitCommitAll(p, 'Đưa lên mạng lần đầu');
      push(p);
      say('Đã cất mã lên GitHub (kho riêng tư).');
    } else {
      url = runDeployCi(p, cf.accountId) ?? cloudUrl(p);
      if (url && !cloudUrl(p)) {
        // A first deploy that stopped after database_id was written: finish it now.
        const data = readProjectJson(p);
        data.cloud = { ...(data.cloud || {}), url, status: 'online' };
        data.updatedAt = new Date().toISOString().slice(0, 10);
        writeProjectJson(p, data);
        gitCommitAll(p, 'Đưa lên mạng lần đầu');
      } else gitCommitAll(p, 'Cập nhật lên mạng');
      if (hasOrigin(p)) push(p);
    }

    res.url = url;
    if (!url) throw fail('lấy địa chỉ ứng dụng', 'Đã đưa lên mạng nhưng chưa biết địa chỉ ứng dụng để kiểm tra.');
    const ok = await health(url, first ? 120 : 60);
    res.healthy = ok;
    if (!ok) throw fail('kiểm tra ứng dụng chạy', `Đã đưa lên mạng nhưng ${url}/api/health chưa trả lời sau ${first ? 2 : 1} phút.`, { url });
    say(first ? `Đã đưa lên mạng: ${url}` : `Đã cập nhật lên mạng: ${url}`);
  } finally {
    release();
  }
}

const stamp = () => {
  const d = new Date();
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`;
};
const viDate = () => {
  const d = new Date();
  const z = (n) => String(n).padStart(2, '0');
  return `${z(d.getDate())}/${z(d.getMonth() + 1)}/${d.getFullYear()}`;
};

// Where the web part lives: names from project.json, else (old projects with a link) from wrangler.jsonc/package.json, else nothing.
function webNames(p) {
  const s = cloudNames(p);
  if (s) return s;
  return cloudUrl(p) ? fallbackNames(p) : null;
}

function verifyAll(p, wr, owner, names) {
  const worker = workerState(wr, names.app);
  const db = d1Names(wr).has(names.db) ? 'exists' : 'gone';
  const repoName = names.repo ? names.repo.split('/').pop() : names.app;
  const repoOwner = names.repo ? names.repo.split('/')[0] : owner;
  const repo = repoState(repoOwner, repoName);
  return { worker, db, repo, allGone: worker === 'gone' && db === 'gone' && repo === 'gone' };
}

function sayVerify(v) {
  const t = (s) => (s === 'gone' ? 'đã xoá' : 'còn');
  say(`Ứng dụng trên mạng: ${t(v.worker)}`);
  say(`Dữ liệu trên mạng: ${t(v.db)}`);
  say(`Kho GitHub: ${t(v.repo)}`);
}

function cmdVerify(p, wr, res) {
  const names = cloudNames(p) ?? fallbackNames(p);
  if (!names) throw fail('đọc tên', 'Không tìm thấy tên ứng dụng của dự án để kiểm.');
  const { owner } = requireLogins(wr);
  const v = verifyAll(p, wr, owner, names);
  Object.assign(res, { worker: v.worker, d1: v.db, repo: v.repo, allGone: v.allGone });
  sayVerify(v);
  if (!v.allGone) throw fail('kiểm tra đã xoá hết', 'Trên mạng vẫn còn ít nhất một phần của dự án.');
}

function removeWeb(p, wr, res, opts) {
  const names = webNames(p);
  if (!names) {
    res.web = 'nothing';
    say('Dự án chưa từng đưa lên mạng, không có gì để gỡ trên mạng.');
    return true;
  }
  const g = ghStatus();
  if (!g.ok) throw wait('kiểm tra đăng nhập', 'Chưa đăng nhập GitHub.', { github: g });
  if (!g.scopes.includes('delete_repo')) {
    res.needScope = 'delete_repo';
    lines.push('NEED_SCOPE: delete_repo');
    throw wait('kiểm tra quyền xoá kho', 'GitHub chưa cấp quyền xoá kho (delete_repo); chưa xoá gì.', { needScope: 'delete_repo' });
  }
  const c = cfStatus(wr);
  if (!c.ok) throw wait('kiểm tra đăng nhập', 'Chưa đăng nhập Cloudflare.', { cloudflare: c });
  const owner = g.user;
  const repoFull = names.repo ?? `${owner}/${names.app}`;

  const dbExists = d1Names(wr).has(names.db);
  if (opts.backup && dbExists) {
    const dir = path.join(ROOT, 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${names.app}-${stamp()}.sql`);
    const e = wr(['d1', 'export', names.db, '--remote', '--output', file], { timeout: 5 * MIN });
    if (!e.ok || !fs.existsSync(file)) throw fail('sao lưu dữ liệu', `Không sao lưu được dữ liệu, nên chưa xoá gì: ${reason(e)}`);
    res.backup = file;
    const data = readProjectJson(p);
    data.lastBackup = { file: path.relative(ROOT, file), at: new Date().toISOString() };
    writeProjectJson(p, data);
    say(`Đã lưu bản sao dữ liệu: ${path.relative(ROOT, file)}`);
  } else if (opts.backup) res.backup = null;

  if (workerState(wr, names.app) === 'exists') {
    const r = wr(['delete', '--name', names.app, '--force'], { timeout: 3 * MIN });
    if (!r.ok && !NOT_FOUND.test(r.out)) throw fail('xoá ứng dụng trên mạng', `Không xoá được ứng dụng "${names.app}": ${reason(r)}`);
    say('Đã xoá ứng dụng trên mạng.');
  }
  if (dbExists) {
    const r = wr(['d1', 'delete', names.db, '-y'], { timeout: 3 * MIN });
    if (!r.ok && !NOT_FOUND.test(r.out)) throw fail('xoá dữ liệu trên mạng', `Không xoá được dữ liệu "${names.db}": ${reason(r)}`);
    say('Đã xoá dữ liệu trên mạng.');
  }
  const [ro, rn] = repoFull.split('/');
  if (repoState(ro, rn) === 'exists') {
    const r = gh(['repo', 'delete', repoFull, '--yes'], { timeout: 3 * MIN });
    if (!r.ok && !NOT_FOUND.test(r.out)) throw fail('xoá kho GitHub', `Không xoá được kho "${repoFull}": ${reason(r)}`);
    say('Đã xoá kho GitHub.');
  }
  const drop = gh(['auth', 'refresh', '-h', 'github.com', '--remove-scopes', 'delete_repo'], { timeout: 20 * 1000, env: { BROWSER: 'true' } });
  res.scopeDropped = drop.ok && !ghStatus().scopes.includes('delete_repo');
  if (!res.scopeDropped) {
    say('Quyền xoá kho GitHub vẫn còn; ghi chú vào project.json.');
    const data = readProjectJson(p);
    data.cloud = { ...(data.cloud || {}), scopeNote: `${viDate()}: quyền xoá kho GitHub (delete_repo) chưa gỡ được sau khi gỡ khỏi mạng.` };
    writeProjectJson(p, data);
  }

  const v = verifyAll(p, wr, owner, { ...names, repo: repoFull });
  Object.assign(res, { worker: v.worker, d1: v.db, repo: v.repo, allGone: v.allGone });
  sayVerify(v);
  if (!v.allGone) throw fail('kiểm tra đã xoá hết', 'Trên mạng vẫn còn một phần của dự án (xem dòng "còn" ở trên); chưa thể nói là đã gỡ.');
  git(p.dir, ['remote', 'remove', 'origin']);
  const data = readProjectJson(p);
  data.cloud = { app: null, db: null, repo: null, url: null, status: 'removed', removedAt: viDate() };
  data.updatedAt = new Date().toISOString().slice(0, 10);
  writeProjectJson(p, data);
  if (fs.existsSync(p.wrangler)) {
    const w = fs.readFileSync(p.wrangler, 'utf8');
    const strip = (x) => x.replace(/,[ \t]*"database_id"\s*:\s*"[^"]*"/g, '').replace(/"database_id"\s*:\s*"[^"]*"[ \t]*,?[ \t]*/g, '');
    const n = w
      .split('\n')
      .map((l) => (/^\s*\/\//.test(l) ? l : strip(l)))
      .filter((l, i, arr) => !(l.trim() === '' && w.split('\n')[i].trim() !== ''))
      .join('\n');
    if (n !== w) fs.writeFileSync(p.wrangler, n);
  }
  gitCommitAll(p, 'Gỡ khỏi mạng');
  res.web = 'removed';
  say('Đã gỡ khỏi mạng.');
  return true;
}

function removeLocal(p, res) {
  run('sh', ['scripts/dev-stop.sh'], { cwd: p.dir, timeout: MIN });
  const home = os.homedir();
  const trash = process.platform === 'darwin' ? path.join(home, '.Trash') : path.join(home, '.local/share/Trash/files');
  const attempts = [trash, path.join(ROOT, 'projects', '.da-xoa')];
  let moved = null;
  for (let i = 0; i < attempts.length && !moved; i++) {
    const parent = attempts[i];
    try {
      fs.mkdirSync(parent, { recursive: true });
      const base = i === 0 ? p.slug : `${p.slug}-${stamp()}`;
      let target = path.join(parent, base);
      if (fs.existsSync(target)) target = path.join(parent, `${p.slug}-${stamp()}`);
      if (fs.existsSync(target)) continue;
      fs.renameSync(p.dir, target);
      moved = target;
    } catch {
      /* try the next place */
    }
  }
  if (!moved) throw fail('chuyển thư mục vào Thùng rác', 'Không chuyển được thư mục dự án vào Thùng rác hay thư mục projects/.da-xoa.');
  res.movedTo = moved;
  say(`Đã chuyển thư mục dự án tới: ${moved}`);
}

function cmdRemove(p, wr, res, opts) {
  if (!opts.mode) throw fail('đọc lệnh', 'Thiếu lựa chọn: thêm --web, --local hoặc --all.');
  const release = takeFlag(p, 'allow-cleanup');
  try {
    if (opts.mode === 'web' || opts.mode === 'all') removeWeb(p, wr, res, opts);
    release(); // before the folder moves, so the flag does not travel to the Trash
    if (opts.mode === 'local' || opts.mode === 'all') removeLocal(p, res);
  } finally {
    release();
  }
}

// ---------- main ----------

function parseArgs(argv) {
  const a = { cmd: argv[0], slug: undefined, json: false, apply: false, mode: null, backup: true };
  const rest = [];
  for (const x of argv.slice(1)) {
    if (x === '--json') a.json = true;
    else if (x === '--apply') a.apply = true;
    else if (x === '--web') a.mode = a.mode && a.mode !== 'web' ? 'all' : 'web';
    else if (x === '--local') a.mode = a.mode && a.mode !== 'local' ? 'all' : 'local';
    else if (x === '--all') a.mode = 'all';
    else if (x === '--no-backup') a.backup = false;
    else if (x.startsWith('--')) throw fail('đọc lệnh', `Không hiểu tuỳ chọn ${x}.`);
    else rest.push(x);
  }
  a.slug = rest[0];
  return a;
}

const HELP = `Cách dùng (chạy từ thư mục vibecode/):
  node kit/tools/cloud.mjs check  <dự án>
  node kit/tools/cloud.mjs names  <dự án> [--apply]
  node kit/tools/cloud.mjs deploy <dự án>
  node kit/tools/cloud.mjs remove <dự án> --web|--local|--all [--no-backup]
  node kit/tools/cloud.mjs verify <dự án>
Thêm --json để in kết quả dạng JSON. Mã thoát: 0 xong, 2 chờ khách đăng nhập hoặc cấp quyền, 1 lỗi.`;

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    return 0;
  }
  let json = argv.includes('--json');
  const res = {};
  let code = 0;
  let command = argv[0];
  let slug;
  try {
    const a = parseArgs(argv);
    json = a.json;
    command = a.cmd;
    slug = a.slug;
    if (!['check', 'names', 'deploy', 'remove', 'verify'].includes(a.cmd)) throw fail('đọc lệnh', `Không có lệnh "${a.cmd}". Các lệnh: check, names, deploy, remove, verify.`);
    const p = projectPaths(a.slug);
    const wr = wranglerRunner(p);
    if (a.cmd === 'check') cmdCheck(p, wr, res);
    else if (a.cmd === 'names') cmdNames(p, wr, res, a);
    else if (a.cmd === 'deploy') await cmdDeploy(p, wr, res);
    else if (a.cmd === 'remove') cmdRemove(p, wr, res, a);
    else cmdVerify(p, wr, res);
  } catch (e) {
    if (!(e instanceof Stop)) {
      code = 1;
      res.error = { step: 'không rõ', message: `Lỗi không mong đợi: ${e?.message ?? e}` };
    } else {
      code = e.code;
      Object.assign(res, e.extra);
      if (e.code === 1) res.error = { step: e.step, message: e.message };
      else res.waiting = { step: e.step, message: e.message };
    }
  }
  if (json) {
    console.log(JSON.stringify({ ok: code === 0, command, project: slug ?? null, ...res, messages: lines }, null, 2));
  } else {
    for (const l of lines) console.log(l);
    if (res.error) console.error(`Lỗi ở bước "${res.error.step}": ${res.error.message}`);
    else if (res.waiting) console.log(`Đang chờ khách (${res.waiting.step}): ${res.waiting.message}`);
  }
  return code;
}

process.exitCode = await main();
