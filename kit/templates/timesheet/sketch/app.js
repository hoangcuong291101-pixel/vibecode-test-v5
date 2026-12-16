/* Phiên mẫu, điều hướng, modal và điều khiển sketch. */
const LS = 'timesheet-sketch-v5', LP = LS + '-prefs';
const query = new URLSearchParams(location.search);
function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
let DB = readLocal(LS, null) || makeSeed();
const P = Object.assign({ user: null, mode: 'light', sim: '08:15', date: SEED_TODAY }, readLocal(LP, {}));
if (query.get('role') === 'admin') P.user = 'admin';
if (query.get('role') === 'staff') P.user = 'e3';
TODAY = P.date;
const save = () => localStorage.setItem(LS, JSON.stringify(DB));
const saveP = () => localStorage.setItem(LP, JSON.stringify(P));
const isAdmin = () => P.user === 'admin';
const empById = id => DB.employees.find(employee => employee.id === id);
const meEmp = () => empById(P.user);
const activeSession = () => isAdmin() || Boolean(meEmp()?.account && employeeIsActive(meEmp()));
const NOW = () => TODAY + 'T' + P.sim;
const UI = { sheet: null, dialog: null, state: 'normal', drawer: false, skOpen: false, week: weekStart(TODAY) };

/* Thông báo trong app: admin chọn loại cần báo trong Cài đặt. */
const NOTICE_KIND = { clock: ['clock', 'violet', 'Chấm công'], late: ['alarm', 'amber', 'Đến muộn'], leave: ['plane', 'sky', 'Xin nghỉ'],
  advance: ['banknote', 'teal', 'Ứng lương'], report: ['flag', 'rose', 'Báo sai'], period: ['circlecheck', 'slate', 'Kỳ công, lương'] };
function notify(to, kind, text, link) {
  if (to === 'admin' && !DB.settings.notify[kind]) return;
  DB.notices.unshift({ id: uid('n'), to, kind, text, at: NOW(), link: link || '', read: false });
}
const myNotices = () => DB.notices.filter(row => row.to === (isAdmin() ? 'admin' : P.user));

function csvCell(value) {
  if (typeof value === 'number') return String(value);
  let text = String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(text)) text = '\t' + text;
  else if (/^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
function downloadCsv(name, rows) {
  const text = '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast(rows.length > 1 ? 'Đã xuất tệp ' + name + '.' : 'Không có dòng nào, tệp chỉ có tiêu đề cột.');
}
function toast(msg, type) {
  const el = document.createElement('div'); el.className = 'toast ' + (type || ''); el.setAttribute('role', 'status'); el.textContent = msg;
  $('#toast-root').replaceChildren(el); setTimeout(() => el.remove(), 3200);
}
function confirmBox(o) { UI.dialog = o; renderDialog(); }
function renderDialog() {
  const o = UI.dialog, root = $('#dialog-root');
  if (!o) { root.innerHTML = ''; syncModal(); return; }
  root.innerHTML = '<div class="ov top" data-act="dlg-cancel"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-label="' + esc(o.title) + '"><h3>' + esc(o.title) + '</h3>' +
    (o.body ? '<p class="muted dlg-body">' + esc(o.body) + '</p>' : '') +
    (o.input ? '<div class="field"><label for="dlg-input">' + esc(o.input.label) + '</label><textarea id="dlg-input" placeholder="' + esc(o.input.placeholder || '') + '"></textarea><span class="err" id="dlg-err"></span></div>' : '') +
    '<div class="actions"><button class="btn" data-act="dlg-cancel">Huỷ</button><button class="btn pill ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-act="dlg-ok">' + esc(o.confirm || 'Đồng ý') + '</button></div></div>';
  applyTestHooks(root, 'confirm');
  syncModal(true);
}
function openSheet(kind, props) { UI.sheet = { kind, props: props || {}, shown: false }; renderSheet(); }
function closeSheet() { UI.sheet = null; $('#sheet-root').innerHTML = ''; syncModal(); }
function renderSheet() {
  const root = $('#sheet-root'), s = UI.sheet;
  if (!s) { root.innerHTML = ''; return; }
  const v = SHEETS[s.kind](s.props);
  const firstOpen = !s.shown;
  const keep = root.querySelector('.sheet-b'), sc = keep ? keep.scrollTop : 0;
  root.innerHTML = '<div class="ov" data-act="close-sheet"></div><aside class="sheet" ' + (s.shown ? 'style="animation:none"' : '') + ' role="dialog" aria-modal="true" aria-label="' + esc(v.title) + '"><div class="sheet-h"><div><h2>' + esc(v.title) + '</h2>' + (v.desc ? '<p class="muted sm sheet-desc">' + v.desc + '</p>' : '') + '</div><button class="btn btn-ghost btn-icon btn-sm" data-act="close-sheet" aria-label="Đóng">' + icon('x') + '</button></div><form class="sheet-b" id="sheet-form" data-form="' + s.kind + '" novalidate>' + v.body + '</form>' + (v.footer ? '<div class="sheet-f">' + v.footer + '</div>' : '') + '</aside>';
  s.shown = true; const nb = root.querySelector('.sheet-b'); if (nb) nb.scrollTop = sc;
  if (v.after) v.after(root);
  applyTestHooks(root, kebabTestName(s.kind));
  syncModal(firstOpen);
}
let modalReturnFocus;
function syncModal(focus) {
  const overlay = $('#dialog-root .dialog') || $('#sheet-root .sheet');
  if (overlay && !modalReturnFocus) modalReturnFocus = document.activeElement;
  $('#app').inert = !!overlay;
  $('#sheet-root').inert = !!UI.dialog;
  $('#sk').hidden = !!overlay||UI.drawer;
  document.body.classList.toggle('modal-open', !!overlay);
  if (focus) (overlay?.querySelector('#dlg-input') || overlay?.querySelector('button'))?.focus();
  if (!overlay && modalReturnFocus) {
    if (modalReturnFocus.isConnected) modalReturnFocus.focus({preventScroll:true});
    modalReturnFocus = null;
  }
}
const fd = form => { const o = {}; new FormData(form).forEach((v, k) => { o[k] = v; }); return o; };
function showErrs(form, errs) {
  $$('[data-err]', form).forEach(el => { el.textContent = errs[el.dataset.err] || ''; });
  const first = Object.keys(errs)[0];
  if (first) { const control = form.elements[first]; (control?.focus ? control : control?.[0])?.focus(); }
  return !first;
}
const fieldHelp = (label, rules, test) => '<span class="help-tip" data-open="false">' +
  '<button type="button" class="help-btn" data-act="help-tip" data-test="' + test + '" aria-label="Định dạng ' + esc(label) + '" aria-expanded="false">' + icon('info') + '</button>' +
  '<div class="help-pop" role="tooltip"><ul>' + rules.map(rule => '<li>' + esc(rule) + '</li>').join('') + '</ul></div></span>';
const field = (label, name, inner, hint, test, help) => {
  const control = test ? inner.replace('id="f-' + name + '"', 'id="f-' + name + '" data-test="' + test + '"') : inner;
  const head = help ? '<div class="field-head"><label for="f-' + name + '">' + label + '</label>' + help + '</div>' : '<label for="f-' + name + '">' + label + '</label>';
  return '<div class="field">' + head + control +
    (hint ? '<span class="hint"' + (test ? ' data-test="' + test + '-hint"' : '') + '>' + hint + '</span>' : '') +
    '<span class="err" data-err="' + name + '"' + (test ? ' data-test="' + test + '-error"' : '') + '></span></div>';
};
const textInput = (name, val, extra) => '<input class="input" id="f-' + name + '" name="' + name + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || '') + '>';
const selectIn = (name, opts, cur, extra) => '<select class="select" id="f-' + name + '" name="' + name + '" ' + (extra || '') + '>' + opts.map(o => '<option value="' + o[0] + '" ' + (String(cur) === String(o[0]) ? 'selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
const emptyState = (ic, msg, btn) => '<div class="empty">' + icon(ic) + '<p>' + msg + '</p>' + (btn || '') + '</div>';
const pageHead = (sub, right) => (sub || right) ? '<div class="page-head"><div class="page-sub">' + (sub || '') + '</div><div class="row wrap">' + (right || '') + '</div></div>' : '';
const seg = (act, items, current, label) => '<div class="seg" role="group" aria-label="' + label + '">' + items.map(([key, text]) =>
  '<button type="button" data-act="' + act + '" data-key="' + key + '" aria-pressed="' + (key === current) + '">' + text + '</button>').join('') + '</div>';
const panel = (title, body, right = '', cls = '') => '<section class="card panel ' + cls + '"><div class="panel-h"><h2>' + title + '</h2>' + right + '</div>' + body + '</section>';

const NAV = [
  ['Vận hành', [['', 'Chấm công', 'clock'], ['schedule', 'Lịch làm việc', 'caldays'], ['leave', 'Đơn xin nghỉ', 'plane']]],
  ['Lương', [['records', 'Công và lương', 'table'], ['advances', 'Ứng lương', 'banknote']]],
  ['Quản lý', [['people', 'Nhân viên', 'users', true], ['settings', 'Cài đặt', 'settings', true]]]
];
function navBadge(id) {
  if (!isAdmin()) return 0;
  if (id === 'leave') return DB.leaves.filter(row => row.status === 'pending').length;
  if (id === 'advances') return DB.advances.filter(row => row.status === 'pending').length;
  if (id === 'records') return DB.reports.filter(row => row.status === 'open').length;
  return 0;
}
const SCREENS = {}, AUTH = {};
const action = (name, label, attrs = '', primary = false) => {
  const extra = /class="([^"]*)"/.exec(attrs);
  const rest = extra ? attrs.replace(extra[0], '') : attrs;
  const icn = /^<svg[^]*<\/svg>$/.test(label) ? ' btn-icon' : '';
  return '<button type="button" class="btn' + (primary ? ' btn-primary' : '') + icn + (extra ? ' ' + extra[1] : '') + '" data-act="' + name + '" ' + rest + '>' + label + '</button>';
};
const submitSheet = label => '<button class="btn btn-primary" type="submit" form="sheet-form">' + label + '</button>';
const dateField = (label, name, value, type = 'date') => field(label, name, textInput(name, value, 'type="' + type + '"'));
const options = (label, name, choices, value, extra = '') => field(label, name, selectIn(name, choices, value, extra));

function navAllowed([id, , , adminOnly]) {
  if (adminOnly && !isAdmin()) return false;
  if (id !== 'schedule') return true;
  return isAdmin() || typeIsEnabled(meEmp()?.scheduleType);
}
function shell(screen) {
  const groups = NAV.map(([group, items]) => {
    const links = items.filter(navAllowed).map(([id, label, glyph]) => '<a class="nav-item ' + (id === screen ? 'active' : '') +
      '" data-test="sidebar-' + (id || 'clock') + '" href="#/' + id + '"' + (id === screen ? ' aria-current="page"' : '') +
      '>' + icon(glyph, 'lg') + '<span class="lbl">' + label + '</span>' +
      (navBadge(id) ? '<span class="nav-badge" data-test="sidebar-badge" data-id="' + id + '">' + navBadge(id) + '</span>' : '') + '</a>').join('');
    return links ? '<div class="nav-group"><p class="nav-label">' + group + '</p>' + links + '</div>' : '';
  }).join('');
  const page = NAV.flatMap(([, items]) => items).filter(navAllowed).find(([id]) => id === screen);
  let body;
  if (!page || !SCREENS[screen]) body = emptyState('alert', 'Bạn không có quyền xem trang này.', '<a class="btn" href="#/">Về chấm công</a>');
  else if (UI.state === 'loading') body = '<div class="card card-b loading-card" role="status"><span class="skel"></span><span class="skel"></span><span class="skel short"></span><span class="sr-only">Đang tải dữ liệu…</span></div>';
  else if (UI.state === 'error') body = '<div class="err-box card card-b">' + icon('alert', 'lg') + '<p>Không tải được dữ liệu. Kiểm tra kết nối rồi thử lại.</p>' + action('retry', 'Thử lại', '', true) + '</div>';
  else if (UI.state === 'empty') body = emptyState('inbox', 'Chưa có dữ liệu.');
  else body = SCREENS[screen]();
  const me = isAdmin() ? { id: 'e0', fullName: 'Admin' } : meEmp();
  return '<div class="app"><aside class="sidebar ' + (UI.drawer ? 'open' : '') +
    '"><div class="sb-head"><span class="sb-logo" aria-hidden="true"></span><div><div class="sb-title">Chấm công</div><div class="sb-sub">Quán cà phê Mộc</div></div></div>' +
    '<nav class="sb-nav" aria-label="Menu chính">' + groups + '</nav><div class="sb-foot">' + avatar(me) + '<div class="grow"><strong>' +
    esc(isAdmin() ? 'Admin' : me.fullName) + '</strong><small class="muted">' + (isAdmin() ? 'Quản trị' : scheduleLabels[me.scheduleType]) + '</small></div>' +
    action('mode', icon(P.mode === 'dark' ? 'sun' : 'moon'), 'class="btn btn-ghost btn-icon" aria-label="' + (P.mode === 'dark' ? 'Chế độ sáng' : 'Chế độ tối') + '"') +
    action('logout', icon('logout'), 'aria-label="Đăng xuất"') + '</div></aside><div class="backdrop ' + (UI.drawer ? 'show' : '') +
    '" data-act="drawer"></div><div class="main"><header class="topbar">' +
    '<button type="button" class="menu-btn btn btn-icon" data-act="drawer" aria-label="Mở menu">' + icon('menu') + '</button>' +
    '<h1>' + (page?.[1] || 'Trang không khả dụng') + '</h1><span class="top-date">' + icon('calendar') + vnLong(TODAY) +
    '</span>' + bellButton() + '</header><main id="content" class="content">' + body + '</main></div></div>';
}

function bellButton() {
  const unread = myNotices().filter(row => !row.read).length;
  return '<button type="button" class="btn btn-icon top-icon bell" data-act="notices" data-test="topbar-notices" aria-label="Thông báo' + (unread ? ', ' + unread + ' chưa đọc' : '') + '">' +
    icon('bell') + (unread ? '<span class="bell-count" data-test="topbar-unread">' + unread + '</span>' : '') + '</button>';
}
function landingRoute() { return isAdmin() ? '#/schedule' : '#/'; }
function render() {
  if (!location.hash && activeSession()) { go(landingRoute()); return; }
  const [path, search] = location.hash.replace(/^#\/?/, '').split('?');
  const screen = ['schedule', 'leave', 'records', 'advances', 'people', 'settings', 'sign-in', ''].includes(path) ? path : 'unknown';
  UI.routeQuery = new URLSearchParams(search);
  const root = $('#app');
  document.documentElement.dataset.mode = P.mode;
  if (!activeSession() && screen !== 'sign-in') { go('#/sign-in'); return; }
  root.innerHTML = screen === 'sign-in' ? AUTH.signIn() : shell(screen);
  applyTestHooks(root, screen || 'clock');
  renderSk();
  syncModal();
}
function refresh() { save(); render(); if (UI.sheet) renderSheet(); }
function go(route) { if (location.hash === route) render(); else location.hash = route; }
window.addEventListener('hashchange', () => {
  UI.rosterEdit = null; UI.hoursEdit = null;
  UI.drawer = false; UI.skOpen = false; UI.state = 'normal'; UI.dialog = null; renderDialog(); closeSheet(); render();
});
function renderSk() {
  const choice = (act, key, label, selected) => action(act, label, 'data-key="' + key + '" aria-pressed="' + selected + '"');
  const roles = Object.entries(scheduleLabels).map(([kind, label]) => {
    const employee = DB.employees.find(row => row.scheduleType === kind && employeeIsActive(row) && row.account);
    return employee ? choice('sk-role', employee.id, label, employee.id === P.user) : '<button class="btn" disabled>' + label + '</button>';
  }).join('');
  $('#sk').innerHTML = (UI.skOpen ? '<div class="sk-panel"><fieldset><legend>Xem như ai</legend><div>' +
    choice('sk-role', 'admin', 'Admin', isAdmin()) + roles + '</div></fieldset>' +
    '<fieldset><legend>Ngày giờ mô phỏng</legend><div><label>Ngày <input id="sk-date" type="date" value="' + TODAY +
    '" data-change="sk-date"></label><label>Giờ <input id="sk-time" type="time" value="' + P.sim + '"></label></div></fieldset>' +
    '<fieldset><legend>Trạng thái màn hình</legend><div>' +
    Object.entries({ normal: 'Bình thường', loading: 'Đang tải', empty: 'Rỗng', error: 'Lỗi' }).map(([key, label]) =>
      choice('sk-state', key, label, UI.state === key)).join('') + '</div></fieldset>' +
    action('sk-reset', 'Đặt lại dữ liệu mẫu') + '</div>' : '') +
    '<button class="sk-pill" aria-expanded="' + UI.skOpen + '" data-act="sk-toggle">' + icon('sliders') + 'Công cụ sketch</button>';
  applyTestHooks($('#sk'), 'sketch');
}
function setSim(date, time) {
  TODAY = P.date = date; P.sim = time; UI.week = weekStart(date); UI.scheduleMonth = monthOf(date); saveP(); render();
}
const ACTS = {};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const f = ACTS[t.dataset.act]; if (f) { if (t.tagName === 'A' && t.dataset.act !== 'logout') e.preventDefault(); f(t, e); }
});
document.addEventListener('submit', e => {
  const form = e.target.closest('[data-form]'); if (!form) return; e.preventDefault();
  const h = FORMS[form.dataset.form]; if (h) h(form, fd(form));
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'dlg-input') $('#dlg-err').textContent = '';
  if (el.form && el.name) {
    const error = $$('[data-err]', el.form).find(item => item.dataset.err === el.name);
    if (error) error.textContent = '';
    const signInError = $('[data-test="sign-in-error"]', el.form);
    if (signInError) signInError.textContent = '';
  }
  if (el.dataset.money && /^-?\d+$/.test(el.value)) {
    const amount = parseMoney(el.value);
    if (amount !== null && Math.abs(amount) <= MAX_MONEY) {
      const digitsAfter = el.value.slice(el.selectionStart).replace(/\D/g, '').length;
      el.value = (amount < 0 ? '-' : '') + fmtNum(amount);
      let cursor = el.value.length, remaining = digitsAfter;
      while (remaining > 0 && cursor > 0) {
        if (/\d/.test(el.value[--cursor])) remaining--;
      }
      el.setSelectionRange(cursor, cursor);
    }
  }
  if (el.dataset && el.dataset.live) { const h = LIVE[el.dataset.live]; if (h) h(el); }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'sk-time') { setSim(TODAY, el.value || '06:20'); return; }
  if (el.dataset && el.dataset.change) { const h = ACTS[el.dataset.change]; if (h) h(el, e); }
});
document.addEventListener('keydown', e => {
  if(e.key==='Tab'&&(UI.dialog||UI.sheet)) {
    const panel=$('#dialog-root .dialog')||$('#sheet-root .sheet');
    const controls=$$('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]',panel).filter(el=>el.getClientRects().length);
    const first=controls[0], last=controls.at(-1);
    if(e.shiftKey&&document.activeElement===first) {e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&document.activeElement===last) {e.preventDefault();first?.focus();}
    return;
  }
  if (e.key !== 'Escape') return;
  if (UI.dialog) { UI.dialog = null; renderDialog(); } else if (UI.sheet) closeSheet(); else if (UI.drawer) { UI.drawer = false; render(); }
});
const LIVE = {}; const FORMS = {}; const SHEETS = {};

ACTS['close-sheet'] = () => closeSheet();
ACTS['dlg-cancel'] = () => { UI.dialog = null; renderDialog(); };
ACTS['dlg-ok'] = () => {
  const o = UI.dialog; if (!o) return; let val = '';
  if (o.input) { const i = $('#dlg-input'); val = i.value.trim(); const message = o.input.required && !val ? o.input.error : o.input.max && [...val].length > o.input.max ? o.input.maxError : ''; if (message) { $('#dlg-err').textContent = message; i.focus(); return; } }
  UI.dialog = null; renderDialog(); o.onOk(val);
};

ACTS.drawer = () => { UI.drawer = !UI.drawer; render(); };
ACTS.mode = () => { P.mode = P.mode === 'dark' ? 'light' : 'dark'; saveP(); render(); };
ACTS.logout = () => { P.user = null; saveP(); go('#/sign-in'); };
ACTS.retry = () => { UI.state = 'normal'; render(); };
ACTS['sk-toggle'] = () => { UI.skOpen = !UI.skOpen; renderSk(); };
ACTS['sk-role'] = el => { UI.skOpen = false; UI.state = 'normal'; P.user = el.dataset.key; saveP(); go(landingRoute()); };
ACTS['sk-state'] = el => { UI.state = el.dataset.key; render(); };
ACTS['sk-date'] = el => { if (el.value) setSim(el.value, P.sim); };
ACTS['sk-reset'] = () => confirmBox({ title: 'Đặt lại dữ liệu mẫu?', confirm: 'Đặt lại', onOk: () => {
  DB = makeSeed(); save(); setSim(SEED_TODAY, '08:15'); P.user = null; saveP(); go('#/sign-in');
}});
ACTS.notices = () => openSheet('notices');
SHEETS.notices = () => {
  const list = myNotices(), today = list.filter(row => dtDate(row.at) === TODAY), before = list.filter(row => dtDate(row.at) !== TODAY);
  const item = row => { const [glyph, tint, label] = NOTICE_KIND[row.kind];
    return '<button type="button" class="notice-row' + (row.read ? '' : ' unread') + '" data-act="notice-open" data-id="' + row.id + '"><span class="notice-ico t-' + tint + '">' + icon(glyph) +
      '</span><span class="grow"><b>' + esc(row.text) + '</b><small>' + label + ' · ' + (dtDate(row.at) === TODAY ? dtTime(row.at) : vnShort(dtDate(row.at)) + ' ' + dtTime(row.at)) + '</small></span></button>'; };
  const group = (title, rows) => rows.length ? '<h3 class="notice-group">' + title + '</h3>' + rows.map(item).join('') : '';
  return { title: 'Thông báo', desc: list.filter(row => !row.read).length + ' chưa đọc',
    body: list.length ? group('Hôm nay', today) + group('Trước đó', before) : emptyState('bell', 'Chưa có thông báo nào.'),
    footer: list.some(row => !row.read) ? action('notices-read', icon('checks') + 'Đánh dấu đã đọc hết') : action('close-sheet', 'Đóng') };
};
ACTS['notice-open'] = button => {
  const row = myNotices().find(item => item.id === button.dataset.id);
  if (!row) return;
  row.read = true; save(); closeSheet();
  if (row.link) go(row.link); else render();
};
ACTS['notices-read'] = () => { myNotices().forEach(row => { row.read = true; }); refresh(); };

document.addEventListener('DOMContentLoaded', render);
