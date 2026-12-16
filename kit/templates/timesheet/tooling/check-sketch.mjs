#!/usr/bin/env node
// check-sketch: kiểm tĩnh một thư mục sketch/ (index.html + style.css + *.js, chạy bằng file://).
// Chặn: nút chết, href="#", thiếu viewport, route không có chỗ xử lý, dữ liệu mẫu nghèo, trang trống.
// Dùng: node check-sketch.mjs [--json] <thư mục sketch hoặc tệp trong đó>...
// Ra: FAIL rồi WARN dạng "gate  file:dòng  thông điệp". Mã thoát 1 nếu có FAIL. Zero dependencies, Node 20+.
// Giới hạn: chỉ heuristic tĩnh (regex), không chạy trình duyệt; tên act sinh động không kiểm được.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ACT_ATTRS = ['data-act', 'data-action', 'data-submit', 'data-go'];
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function resolveSketchDir(p) {
  let d = path.resolve(p);
  if (fs.existsSync(d) && fs.statSync(d).isFile()) d = path.dirname(d);
  while (d !== path.dirname(d)) { if (path.basename(d) === 'sketch') return d; d = path.dirname(d); }
  return null;
}

export function checkSketch(dir) {
  const fails = [], warns = [];
  const add = (list, gate, file, line, msg) => list.push({ gate, file, line, message: msg });
  const F = (g, f, l, m) => add(fails, g, f, l, m), W = (g, f, l, m) => add(warns, g, f, l, m);
  const files = fs.readdirSync(dir).filter((n) => /\.(html|js|css)$/.test(n)).sort();
  const src = {}; for (const n of files) src[n] = fs.readFileSync(path.join(dir, n), 'utf8');
  const js = files.filter((n) => n.endsWith('.js')), css = files.filter((n) => n.endsWith('.css'));
  const markup = files.filter((n) => !n.endsWith('.css'));
  const allJs = js.map((n) => src[n]).join('\n');
  const allCss = css.map((n) => src[n]).join('\n');
  const allCode = markup.map((n) => src[n]).join('\n');
  const rel = (n) => `${path.basename(path.dirname(dir)) === 'sketch' ? '' : 'sketch/'}${n}`;

  // S3 viewport
  if (!src['index.html']) F('S3', 'index.html', 1, 'Không có index.html trong thư mục sketch.');
  else if (!/<meta[^>]+name=["']viewport["']/i.test(src['index.html'])) F('S3', 'index.html', 1, 'Thiếu <meta name="viewport">.');

  // S2 href="#"
  for (const n of markup) {
    for (const m of src[n].matchAll(/href\s*=\s*(["'])\s*(#|javascript:[^"']*)\s*\1/gi)) F('S2', rel(n), lineOf(src[n], m.index), `Cấm ${m[0]}: dùng nút <button> hoặc đường dẫn thật.`);
  }

  // S1 nút chết
  const waived = new Set([...allCode.matchAll(/sketch-lint:\s*allow\s+([\w:.\-/]+)/g)].map((m) => m[1]));
  const attrRe = new RegExp(`(${ACT_ATTRS.join('|')})\\s*=\\s*(["'])([^"'<>]*?)\\2`, 'g');
  const used = new Map(); // tên -> [file, dòng] đầu tiên
  for (const n of markup) for (const m of src[n].matchAll(attrRe)) {
    const name = m[3].trim();
    if (!name || /[+${}()\s]/.test(name) || /^\d/.test(name)) continue; // chuỗi ghép/sinh động: bỏ qua
    if (!used.has(name)) used.set(name, [n, lineOf(src[n], m.index)]);
  }
  const noAttrs = allCode.replace(attrRe, ' ');
  for (const [name, [n, line]] of used) {
    if (waived.has(name)) continue;
    const e = esc(name);
    const defRe = new RegExp(`['"\`]${e}['"\`]|(?:^|[\\s,{(])['"\`]?${e}['"\`]?\\s*:|\\.${e}\\b|\\bcase\\s+['"\`]${e}|\\b${e}\\s*(?:=|\\()`, 'm');
    // ["']name["'] cũng khớp lời gọi btn('x','name'); chấp nhận (heuristic) vì handler thường khoá bằng chuỗi.
    if (!defRe.test(noAttrs)) F('S1', rel(n), line, `Nút chết: "${name}" không có handler trong JS.`);
  }

  // S4 route
  const designPath = path.join(path.dirname(dir), 'specs', 'DESIGN.md');
  if (fs.existsSync(designPath)) {
    const lines = fs.readFileSync(designPath, 'utf8').split('\n');
    lines.forEach((ln, i) => {
      const t = ln.trim();
      if (!t.startsWith('|') || /^\|\s*[-:]+/.test(t) || /^\|\s*Route\s*\|/i.test(t)) return;
      const cells = t.split('|').slice(1, -1).map((c) => c.trim());
      const route = (cells[0] || '').replace(/`/g, '').trim();
      if (!route || route.includes('[') || route === '–' || route === '-' || !route.startsWith('/')) return;
      const segs = route.split('/').filter(Boolean).filter((s) => !s.startsWith(':'));
      if (segs.length) {
        const first = segs[0], whole = '/' + segs.join('/');
        const found = allJs.includes(whole) || new RegExp(`['"\`/#]${esc(first)}['"\`/?]`).test(allJs) || new RegExp(`\\b${esc(first)}\\b`).test(allJs);
        // route đăng nhập/đăng ký thiếu chỉ WARN (inventory kit có /sign-up trong specs mà sketch không vẽ)
        if (!found) (/^\/(sign-in|sign-up|login|register)$/.test(route) ? W : F)('S4', 'specs/DESIGN.md', i + 1, `Route "${route}" không có chỗ xử lý trong JS sketch.`);
      } else if (!/\b(route|path|hash|location|view|page|screen|state)\b/i.test(allJs)) F('S4', 'specs/DESIGN.md', i + 1, 'Route "/" không có router/màn chính trong JS sketch.');
      const link = (cells[1] || '').match(/\]\(([^)]+)\)/);
      if (link && !/^https?:/.test(link[1])) {
        const target = path.resolve(path.join(path.dirname(dir), 'specs'), link[1].split('#')[0]);
        if (!fs.existsSync(target) || fs.statSync(target).size === 0) F('S4', 'specs/DESIGN.md', i + 1, `Tệp sketch "${link[1]}" của route "${route}" không tồn tại hoặc rỗng.`);
      }
    });
  }

  // S5 dữ liệu mẫu nghèo: phần tử của mảng/đối tượng dữ liệu lớn nhất (đếm theo số "{" bắt đầu mục trong dòng của mảng) + tổng dòng
  const dataFiles = js.filter((n) => /data|seed|mock|fixture/i.test(n));
  let maxItems = 0; let dataLines = 0;
  for (const n of (dataFiles.length ? dataFiles : js)) {
    dataLines += src[n].split('\n').length;
    for (const m of src[n].matchAll(/[:=]\s*\[/g)) {
      let depth = 0, items = 0, i = m.index + m[0].length - 1, inStr = null;
      for (; i < src[n].length && i < m.index + 60000; i++) {
        const c = src[n][i];
        if (inStr) { if (c === '\\') i++; else if (c === inStr) inStr = null; continue; }
        if (c === '"' || c === "'" || c === '`') { inStr = c; if (depth === 1) items++; continue; }
        if (c === '[' || c === '{') { depth++; if (depth === 2 && c === '{') items++; continue; }
        if (c === ']' || c === '}') { depth--; if (depth === 0) break; continue; }
        if (depth === 1 && /[\d]/.test(c) && /[\[,\s]/.test(src[n][i - 1])) items++;
      }
      if (items > maxItems) maxItems = items;
    }
  }
  if (!dataFiles.length && maxItems < 8) F('S5', rel('data.js'), 1, 'Sketch không có dữ liệu mẫu (thiếu data.js hoặc tương đương).');
  else if (maxItems < 8) F('S5', rel(dataFiles[0]), 1, `Dữ liệu mẫu nghèo: mảng lớn nhất chỉ ${maxItems} phần tử (cần >= 8).`);
  else if (dataLines < 30) F('S5', rel(dataFiles[0] || 'data.js'), 1, `Dữ liệu mẫu nghèo: chỉ ${dataLines} dòng (cần >= 30).`);

  // S6 trang trống
  if (!/<button\b/i.test(allCode)) F('S6', 'index.html', 1, 'Trang trống: không tạo nổi <button> nào (kể cả trong JS).');

  // W1 dialog: chỗ mở + Esc
  const hasDialog = /role=["']dialog["']|<dialog\b|\bsheet\b|\bmodal\b/i.test(allCode);
  if (hasDialog) {
    if (!/Escape|Esc\b|keyCode\s*={2,3}\s*27/.test(allJs)) W('W1', 'index.html', 1, 'Có dialog/sheet nhưng JS không xử lý phím Esc để đóng.');
    if (!/(open|new|add|edit|detail|create|show)[\w-]*['"`]|['"`][\w-]*(open|new|add|edit|detail|create|show)|\.showModal\(|\bopen\w*\s*[(=:]/i.test(allCode)) W('W1', 'index.html', 1, 'Có dialog/sheet nhưng không thấy chỗ mở (open/new/add/edit/detail).');
  }
  // W2 trạng thái
  const bothAll = allJs + '\n' + allCss;
  const miss = [['loading|skeleton|skel|spinner', 'đang tải'], ['empty|trống|trong-', 'rỗng'], ['error|lỗi|invalid', 'lỗi']].filter(([re]) => !new RegExp(re, 'i').test(bothAll)).map((x) => x[1]);
  if (miss.length) W('W2', 'style.css', 1, `Thiếu trạng thái: ${miss.join(', ')}.`);
  // W3 dark
  if (!/\[data-mode=["']?dark["']?\]|prefers-color-scheme:\s*dark/.test(allCss)) W('W3', 'style.css', 1, 'Thiếu token chế độ tối ([data-mode="dark"] hoặc prefers-color-scheme: dark).');
  // W4 responsive hẹp
  const maxW = [...allCss.matchAll(/max-width:\s*(\d+)px/g)].map((m) => +m[1]);
  const hasMobile = maxW.some((w) => w <= 480) || /min-width:\s*(5\d\d|6\d\d|7\d\d)px/.test(allCss) && !maxW.length;
  if (!hasMobile) W('W4', 'style.css', 1, 'Thiếu breakpoint màn hẹp (<= 480px, đo 390px).');
  // W5 lưu trạng thái
  if (/<form\b|data-submit|\bdelete\b|\bremove\b|\.push\(/.test(allCode) && !/localStorage|sessionStorage/.test(allJs)) W('W5', 'app.js', 1, 'Có thêm/sửa/xoá nhưng không lưu localStorage/sessionStorage: tải lại là mất.');
  // W6 mạng ngoài
  for (const n of markup) for (const m of src[n].matchAll(/\b(?:src|href)\s*=\s*["'](https?:\/\/[^"']+)["']/gi)) {
    if (/<a\b[^>]*$/i.test(src[n].slice(Math.max(0, m.index - 80), m.index))) continue; // liên kết <a> ra ngoài thì được
    W('W6', rel(n), lineOf(src[n], m.index), `Phụ thuộc mạng ngoài: ${m[1]}. Sketch phải chạy offline.`);
  }
  for (const n of css) for (const m of src[n].matchAll(/@import\s+(?:url\()?["']?(https?:\/\/[^"')\s]+)/g)) W('W6', rel(n), lineOf(src[n], m.index), `Phụ thuộc mạng ngoài: ${m[1]}.`);
  // W7 validate form
  if (/<form\b|data-submit/.test(allCode) && !/(Vui lòng|không được để trống|bắt buộc|không hợp lệ|required|error|lỗi)/i.test(allJs)) W('W7', 'app.js', 1, 'Có form nhưng JS không có thông báo lỗi validate.');

  return { fails, warns };
}

export const fmt = (x) => `  ${x.gate}  ${x.file}:${x.line}  ${x.message}`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const paths = argv.filter((a) => !a.startsWith('--'));
  if (!paths.length) { console.error('dùng: node check-sketch.mjs [--json] <thư mục sketch hoặc tệp trong đó>...'); process.exit(2); }
  const dirs = [...new Set(paths.map((p) => resolveSketchDir(p) || (fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.resolve(p) : null)).filter(Boolean))];
  if (!dirs.length) { console.error('check-sketch: không tìm thấy thư mục sketch.'); process.exit(2); }
  let bad = 0; const out = {};
  for (const d of dirs) {
    const r = checkSketch(d); out[d] = r; bad += r.fails.length;
    if (json) continue;
    console.log(`# ${d}`);
    if (r.fails.length) { console.log(`FAIL (${r.fails.length})`); r.fails.forEach((x) => console.log(fmt(x))); }
    if (r.warns.length) { console.log(`WARN (${r.warns.length})`); r.warns.forEach((x) => console.log(fmt(x))); }
    console.log(`check-sketch: ${r.fails.length} FAIL, ${r.warns.length} WARN`);
  }
  if (json) console.log(JSON.stringify(dirs.length === 1 ? out[dirs[0]] : out, null, 2));
  process.exit(bad ? 1 : 0);
}
