#!/usr/bin/env node
// Lists the customer's projects with a short overview of each (read-only: it never changes a file).
// Usage (run from vibecode/):
//   node kit/tools/list-projects.mjs [--root <dir>] [--json]
//   --root   base folder that holds projects/ (default: vibecode/, the parent of kit/)
//   --json   print a JSON object { projects: [...], staleFlags: [...] } (English camelCase keys) instead of the Vietnamese list
// Reads per project: project.json (template, version, cloud), specs/PLAN.md (Trạng thái, Đang chờ, ## Đang làm),
// and git (uncommitted changes, date of the last commit) when the project has its own .git.
// Skips folders starting with "." (for example .da-xoa) and folders without project.json (or marked notKit: true).
// Sorted by the latest change: newest mtime of project.json / specs/ or newest commit. Also warns about leftover flags of an earlier session.
// Node >= 22, no dependencies. Exit codes: 0 ok, 1 error (message in Vietnamese on stderr).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT_FLAGS = ['allow-deploy', 'allow-data-change', 'allow-cleanup', 'allow-test-edit'];
const NONE = '(chưa ghi)';

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { root: path.resolve(KIT, '..'), json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--root') {
      if (i + 1 >= argv.length) fail('Thiếu giá trị sau --root.');
      args.root = path.resolve(argv[++i]);
    } else fail(`Không hiểu tuỳ chọn ${a}.`);
  }
  return args;
}

const isDir = (p) => fs.existsSync(p) && fs.statSync(p).isDirectory();
const readIf = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
const oneLine = (s) => s.replace(/\s+/g, ' ').trim();

// "## Title" sections of a markdown file -> { Title: rawBody }.
function sections(text) {
  const out = {};
  let key = null;
  for (const line of text.split(/\r?\n/)) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m) {
      key = m[1];
      out[key] = [];
    } else if (key) out[key].push(line);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join('\n').trim()]));
}

function appName(dir, slug) {
  const cfg = /export const appName = '((?:[^'\\]|\\.)*)'/.exec(readIf(path.join(dir, 'web-app-frontend/core/app-config.ts')));
  if (cfg) return cfg[1].replace(/\\(.)/g, '$1');
  try {
    const name = JSON.parse(readIf(path.join(dir, 'package.json'))).name;
    if (name) return name;
  } catch {}
  return slug;
}

function parsePlan(dir) {
  const planFile = path.join(dir, 'specs/PLAN.md');
  if (!fs.existsSync(planFile)) {
    return { doing: NONE, waiting: NONE, done: 0, total: 0 };
  }
  const text = fs.readFileSync(planFile, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const state = /^\s*Trạng thái:\s*(.+?)\s*$/m.exec(text)?.[1] ?? null;
  const waitingRaw = /^\s*Đang chờ:\s*(.+?)\s*$/m.exec(text)?.[1] ?? null;
  const waiting = !waitingRaw
    ? NONE
    : waitingRaw === '–' || waitingRaw === '-' || /^chưa có\b/i.test(waitingRaw)
      ? 'Chưa có.'
      : waitingRaw;

  const s = sections(text);
  const doingBody = s['Đang làm'];
  let done = 0;
  let total = 0;
  let doing = NONE;

  if (doingBody !== undefined) {
    const lines = doingBody
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^-\s*`<tính năng>`/.test(l));
    const taskLines = lines.filter((l) => /\[[ xX ]\]/.test(l));
    total = taskLines.length;
    done = taskLines.filter((l) => /\[x\]/i.test(l) && !/\[\s*\]/.test(l)).length;
    const active = lines.filter((l) => !/^-\s*Chưa có\b/i.test(l) && !/^Chưa có\b/i.test(l));
    if (active.length > 0) {
      const summary = oneLine(active.map((l) => l.replace(/^-\s*/, '')).join('; '));
      doing = state ? `${state} · ${summary}` : summary;
    } else {
      doing = 'Chưa có việc đang làm.';
    }
  } else if (state) {
    doing = state === 'san-sang' || state === 'xong' ? 'Chưa có việc đang làm.' : state;
  }

  return { doing, waiting, done, total };
}

function latestMtime(dir) {
  let latest = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    latest = Math.max(latest, e.isDirectory() ? latestMtime(p) : fs.statSync(p).mtimeMs);
  }
  return latest;
}

const git = (dir, argv) => spawnSync('git', argv, { cwd: dir, encoding: 'utf8' });

// { has, dirty, lastCommit (ISO string or null) }. Only a .git of the project itself counts.
function gitInfo(dir) {
  const none = { has: false, dirty: false, lastCommit: null };
  if (!fs.existsSync(path.join(dir, '.git')) || git(dir, ['--version']).status !== 0) return none;
  const status = git(dir, ['status', '--short']);
  if (status.status !== 0) return none;
  const log = git(dir, ['log', '-1', '--format=%cI']);
  return { has: true, dirty: status.stdout.trim() !== '', lastCommit: log.status === 0 && log.stdout.trim() ? log.stdout.trim() : null };
}

function inspect(projectsDir, slug) {
  const dir = path.join(projectsDir, slug);
  const projectFile = path.join(dir, 'project.json');
  if (!fs.existsSync(projectFile)) return null;
  let proj;
  try {
    proj = JSON.parse(fs.readFileSync(projectFile, 'utf8'));
  } catch {
    return null;
  }
  if (!proj || typeof proj !== 'object' || proj.notKit) return null;

  const plan = parsePlan(dir);
  const g = gitInfo(dir);
  const projMtime = fs.statSync(projectFile).mtimeMs;
  const specsMtime = isDir(path.join(dir, 'specs')) ? latestMtime(path.join(dir, 'specs')) : 0;
  const lastChange = Math.max(projMtime, specsMtime, g.lastCommit ? Date.parse(g.lastCommit) : 0);

  const url = proj.cloud?.url || null;
  const address = url
    ? url
    : proj.cloud?.status === 'removed'
      ? `Đã gỡ khỏi mạng${proj.cloud.removedAt ? ` ngày ${proj.cloud.removedAt}` : ''}`
      : 'Chưa đưa lên mạng';

  return {
    slug,
    name: appName(dir, slug),
    template: proj.template ?? null,
    version: proj.version != null ? `Phiên bản ${proj.version}` : NONE,
    doing: plan.doing,
    waiting: plan.waiting,
    address,
    online: Boolean(url),
    url,
    tasksDone: plan.done,
    tasksTotal: plan.total,
    hasGit: g.has,
    uncommitted: g.dirty,
    lastCommit: g.lastCommit,
    lastChange: new Date(lastChange).toISOString(),
    _ms: lastChange,
  };
}

function staleFlags(root, projectsDir) {
  const found = [];
  const add = (rel, project) => fs.existsSync(path.join(root, rel)) && found.push({ path: rel, project });
  add('.kit/agent-running', null);
  for (const e of fs.readdirSync(projectsDir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue;
    for (const f of PROJECT_FLAGS) add(`projects/${e.name}/.kit/${f}`, e.name);
  }
  return found;
}

const day = (iso) => {
  const d = new Date(iso);
  return [d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/') + '/' + d.getFullYear();
};
// "Chưa có ..." in a section means nothing there.
const empty = (text) => /^chưa có\b/i.test(text);

function describe(p, i) {
  const version = p.version.split('·')[0].trim();
  const doing = empty(p.doing) ? 'không có việc đang làm' : p.doing;
  const waiting = empty(p.waiting) ? 'không' : p.waiting;
  const tasks = p.tasksTotal ? `${p.tasksDone}/${p.tasksTotal} việc xong` : 'chưa có kế hoạch việc';
  const online = p.online ? `đã lên mạng (${p.url})` : /^chưa đưa lên mạng/i.test(p.address) ? 'chưa lên mạng' : p.address;
  const saved = !p.hasGit
    ? 'không có git (chưa lưu phiên bản)'
    : `${p.uncommitted ? 'có thay đổi chưa lưu' : 'không có thay đổi chưa lưu'}${p.lastCommit ? `, lưu lần cuối ${day(p.lastCommit)}` : ''}`;
  return `${i + 1}. ${p.name} (${p.slug}) | ${version} | Đang làm: ${doing} | Đang chờ khách: ${waiting} | ${tasks} | ${online} | ${saved} | sửa lần cuối ${day(p.lastChange)}`;
}

const args = parseArgs(process.argv.slice(2));
if (!isDir(args.root)) fail(`Không tìm thấy thư mục "${args.root}". Kiểm tra lại --root.`);
const projectsDir = path.join(args.root, 'projects');
if (!isDir(projectsDir)) fail(`Không có thư mục projects/ trong "${args.root}". Kiểm tra lại --root.`);

const projects = fs
  .readdirSync(projectsDir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
  .map((e) => inspect(projectsDir, e.name))
  .filter(Boolean)
  .sort((a, b) => b._ms - a._ms || a.slug.localeCompare(b.slug));
const flags = staleFlags(args.root, projectsDir);

if (args.json) {
  console.log(JSON.stringify({ projects: projects.map(({ _ms, ...p }) => p), staleFlags: flags }, null, 2));
} else {
  if (projects.length === 0) console.log('Chưa có dự án nào.');
  else {
    console.log(`Có ${projects.length} dự án (dự án sửa gần nhất ở trên cùng):`);
    projects.forEach((p, i) => console.log(describe(p, i)));
  }
  for (const f of flags) {
    console.log(`Cảnh báo: còn cờ sót lại từ phiên trước: ${f.path}${f.project ? ` (dự án ${f.project})` : ''}.`);
  }
}
