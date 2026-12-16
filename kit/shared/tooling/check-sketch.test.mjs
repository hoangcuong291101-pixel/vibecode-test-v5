// Tests for check-sketch.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { checkSketch } from './check-sketch.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'check-sketch.mjs');

const HTML = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="style.css"></head><body><div id="app"></div><script src="data.js"></script><script src="app.js"></script></body></html>';
const DATA = 'var DB = { items: [\n' + Array.from({ length: 12 }, (_, i) => `  { id: ${i + 1}, name: "Mục ${i + 1}" },`).join('\n') + '\n], users: [] };\n' + '// mẫu\n'.repeat(20);
const APP = `var ACT = { add: function () { localStorage.setItem('k', '1'); }, 'open-item': function () {} };
function render() { document.getElementById('app').innerHTML = '<button type="button" data-act="add">Thêm</button><button data-act="open-item">Mở</button>'; if (!DB.items.length) return 'empty'; }
var route = '/items';
`;
const CSS = ':root{} [data-mode="dark"]{} @media (max-width: 480px){ body{} } .skeleton{} .error{}';
const DESIGN = '# D\n\n| Route | Sketch | Module |\n|---|---|---|\n| `/` | – | `core` |\n| `/items` | [index.html](../sketch/index.html) | `items` |\n| `/items/:id` | [index.html](../sketch/index.html) | `items` |\n';

function make(over = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-sketch-'));
  const sk = path.join(root, 'sketch'); fs.mkdirSync(sk); fs.mkdirSync(path.join(root, 'specs'));
  const f = { 'index.html': HTML, 'data.js': DATA, 'app.js': APP, 'style.css': CSS, ...over };
  for (const [n, c] of Object.entries(f)) if (c !== null) fs.writeFileSync(path.join(sk, n), c);
  fs.writeFileSync(path.join(root, 'specs/DESIGN.md'), over.design ?? DESIGN);
  return sk;
}
const gates = (r) => r.fails.map((x) => x.gate);

test('sketch tốt tối thiểu không có FAIL', () => {
  const r = checkSketch(make());
  assert.deepEqual(r.fails, []);
});

test('S1 nút chết', () => {
  const r = checkSketch(make({ 'app.js': APP + `document.body.innerHTML += '<button data-act="ghost-btn">x</button>';` }));
  assert.deepEqual(gates(r), ['S1']);
  assert.match(r.fails[0].message, /ghost-btn/);
});

test('S1 cho phép waiver', () => {
  const r = checkSketch(make({ 'app.js': APP + `/* sketch-lint: allow ghost-btn */ document.body.innerHTML += '<button data-act="ghost-btn">x</button>';` }));
  assert.deepEqual(r.fails, []);
});

test('S2 href="#"', () => {
  const r = checkSketch(make({ 'index.html': HTML.replace('<div id="app">', '<a href="#">x</a><div id="app">') }));
  assert.deepEqual(gates(r), ['S2']);
});

test('S3 thiếu viewport', () => {
  const r = checkSketch(make({ 'index.html': HTML.replace(/<meta name="viewport"[^>]*>/, '') }));
  assert.deepEqual(gates(r), ['S3']);
});

test('S4 route thiếu xử lý', () => {
  const r = checkSketch(make({ design: DESIGN + '| `/reports` | [index.html](../sketch/index.html) | `r` |\n' }));
  assert.deepEqual(gates(r), ['S4']);
  assert.match(r.fails[0].message, /\/reports/);
});

test('S5 thiếu dữ liệu', () => {
  const r = checkSketch(make({ 'data.js': 'var DB = { items: [{ id: 1 }] };' }));
  assert.deepEqual(gates(r), ['S5']);
});

test('S6 trang trống', () => {
  const r = checkSketch(make({ 'app.js': 'var route = "/items"; var ACT = {}; document.getElementById("app").textContent = "Xin chào";' }));
  assert.deepEqual(gates(r), ['S6']);
});

test('WARN không làm hỏng: thiếu dark và viewport hẹp', () => {
  const r = checkSketch(make({ 'style.css': 'body{}' }));
  assert.deepEqual(r.fails, []);
  assert.ok(r.warns.some((w) => w.gate === 'W3') && r.warns.some((w) => w.gate === 'W4'));
});

test('CLI: mã thoát 1 khi có FAIL, nhận tệp trong sketch', () => {
  const sk = make({ 'index.html': HTML.replace(/<meta name="viewport"[^>]*>/, '') });
  const bad = spawnSync(process.execPath, [SCRIPT, path.join(sk, 'app.js')], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /S3/);
  const ok = spawnSync(process.execPath, [SCRIPT, '--json', make()], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  assert.deepEqual(JSON.parse(ok.stdout).fails, []);
});

test('5 sketch kit thật cho 0 FAIL', (t) => {
  const base = path.join(DIR, '..', '..', 'templates');
  if (!fs.existsSync(base)) return t.skip('không có thư mục templates');
  for (const id of ['cashbook', 'hr-management', 'inventory', 'team-checklist', 'timesheet']) {
    const sk = path.join(base, id, 'sketch');
    if (!fs.existsSync(sk)) continue;
    const r = checkSketch(sk);
    assert.deepEqual(r.fails, [], `${id}: ${JSON.stringify(r.fails)}`);
  }
});
