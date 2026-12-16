/* Sổ thu chi - sketch: lõi (tiện ích, lưu trữ, router, khung, toast, hộp thoại, sheet). Không build, mở bằng file://. */
(function () {
  'use strict';
  var CB = (window.CB = window.CB || {});
  var KEY = 'cashbook.sketch.v3', MKEY = 'cashbook.sketch.mode', CKEY = 'cashbook.sketch.collapsed';
  CB.forced = 'normal';
  CB.views = {};
  CB.sheets = {};
  CB.actions = {};
  CB.inputs = {};
  var U = (CB.U = {});

  /* ---------- tiện ích ---------- */
  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  U.icon = function (n, s, cls) {
    s = s || 18;
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (window.ICONS[n] || '') + '</svg>';
  };
  U.num = function (n) {
    var s = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (n < 0 ? '-' : '') + s;
  };
  U.money = function (n) { return U.num(n) + ' đ'; };
  U.short = function (n) {
    var a = Math.abs(n);
    if (a >= 1e6) return (Math.round(a / 1e5) / 10).toString().replace('.', ',') + 'tr';
    if (a >= 1e3) return Math.round(a / 1e3) + 'k';
    return String(a);
  };
  U.norm = function (s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').trim();
  };
  U.parseMoney = function (str) {
    var s = String(str || '').toLowerCase().replace(/\s/g, '');
    if (!s) return null;
    var neg = false;
    if (s[0] === '-') { neg = true; s = s.slice(1); }
    var m = s.match(/^(\d+(?:[.,]\d+)*)(k|tr|m|triệu|nghìn|ngàn)?$/);
    if (!m) return NaN;
    var mult = 1;
    if (m[2]) mult = /^(k|nghìn|ngàn)$/.test(m[2]) ? 1e3 : 1e6;
    var v = m[2] ? parseFloat(m[1].replace(',', '.')) : parseInt(m[1].replace(/[.,]/g, ''), 10);
    if (isNaN(v)) return NaN;
    v = Math.round(v * mult);
    return neg ? -v : v;
  };
  U.pad = function (n) { return n < 10 ? '0' + n : '' + n; };
  U.iso = function (d) { return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()); };
  U.parse = function (s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  var vnDate = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });
  U.today = function () {
    if (U.skewDays) return U.addDays(U.realToday(), U.skewDays);
    return U.realToday();
  };
  U.realToday = function () {
    var parts = Object.fromEntries(vnDate.formatToParts(new Date()).map(function (p) { return [p.type, p.value]; }));
    return parts.year + '-' + parts.month + '-' + parts.day;
  };
  U.skewDays = 0;
  U.addDays = function (s, n) { var d = U.parse(s); d.setDate(d.getDate() + n); return U.iso(d); };
  U.addMonths = function (s, n) {
    var d = U.parse(s), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return U.iso(d);
  };
  U.dayDiff = function (a, b) { return Math.round((U.parse(a) - U.parse(b)) / 864e5); };
  U.dmy = function (s) { var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
  U.WD = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  U.dayHead = function (s) {
    var t = U.today();
    var pre = s === t ? 'Hôm nay' : s === U.addDays(t, -1) ? 'Hôm qua' : U.WD[U.parse(s).getDay()];
    return pre + ', ' + U.dmy(s);
  };
  U.mkey = function (s) { return s.slice(0, 7); };
  U.curMonth = function () { return U.mkey(U.today()); };
  U.addMonthKey = function (k, n) { return U.mkey(U.addMonths(k + '-01', n)); };
  U.mlabel = function (k) { return 'Tháng ' + k.slice(5) + '/' + k.slice(0, 4); };
  U.mdays = function (k) { var p = k.split('-'); return new Date(+p[0], +p[1], 0).getDate(); };
  U.mrange = function (k) { return [k + '-01', k + '-' + U.pad(U.mdays(k))]; };
  U.badge = function (txt, kind) { return '<span class="badge ' + (kind || '') + '">' + txt + '</span>'; };

  /* ---------- lưu trữ ---------- */
  var accounts = Object.create(null);
  CB.S = null;
  CB.session = null;
  function selectAccount(user) {
    CB.session = { user: user };
    CB.S = accounts[user].ledger;
    U.skewDays = CB.S.skew || 0;
  }
  CB.load = function () {
    var state = null, session = null;
    try { state = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* dùng dữ liệu mẫu nếu không đọc được kho lưu trữ */ }
    if (state && state.accounts) {
      Object.assign(accounts, state.accounts);
      session = state.session;
    } else {
      session = { user: 'demo' };
    }
    if (!accounts.demo) accounts.demo = { ledger: CB.seed() };
    if (session && accounts[session.user]) selectAccount(session.user);
    CB.save();
    CB.autoRun();
  };
  CB.save = function () {
    try {
      localStorage.setItem(KEY, JSON.stringify({ accounts: accounts, session: CB.session }));
    } catch (e) { /* bỏ qua */ }
  };
  async function passwordDigest(password, salt) {
    var data = new TextEncoder().encode(password);
    var key = await crypto.subtle.importKey('raw', data, 'PBKDF2', false, ['deriveBits']);
    var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new Uint8Array(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
    return Array.from(new Uint8Array(bits)).join('.');
  }
  CB.register = async function (user, password, display) {
    if (user === 'demo' || (accounts[user] && accounts[user].password)) return false;
    var salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
    var digest = await passwordDigest(password, salt);
    if (accounts[user] && accounts[user].password) return false;
    var ledger = accounts[user] ? accounts[user].ledger : CB.newUser(display);
    ledger.user = user;
    ledger.display = display;
    ledger.skew = 0;
    accounts[user] = { ledger: ledger, salt: salt, password: digest };
    CB.openAccount(user);
    return true;
  };
  CB.authenticate = async function (user, password) {
    if (user === 'demo') return password === 'demo123' ? 'ok' : 'invalid';
    var account = accounts[user];
    if (!account) return 'invalid';
    if (!account.password) return 'legacy';
    return account.password === await passwordDigest(password, account.salt) ? 'ok' : 'invalid';
  };
  CB.openAccount = function (user) {
    selectAccount(user);
    CB.forced = 'normal';
    document.getElementById('sk-state').value = 'normal';
    CB.save();
    document.getElementById('root').removeAttribute('data-shell');
    CB.closeDialog();
    CB.go('/');
    CB.autoRun();
  };
  CB.D = function () { return CB.forced === 'empty' ? CB.emptyData() : CB.S; };
  CB.nid = function () { CB.S.seq = (CB.S.seq || 1000) + 1; return CB.S.seq; };
  /* Sau khi dữ liệu đổi: lưu, thoát chế độ "xem rỗng", vẽ lại màn. */
  CB.commit = function (keep) {
    if (CB.forced !== 'normal') { CB.forced = 'normal'; var sel = document.getElementById('sk-state'); if (sel) sel.value = 'normal'; }
    CB.save();
    CB.render(keep === true);
  };
  CB.setMode = function (m) {
    document.documentElement.setAttribute('data-mode', m);
    try { localStorage.setItem(MKEY, m); } catch (e) { /* */ }
    var b = document.getElementById('mode-btn');
    if (b) b.innerHTML = U.icon(m === 'dark' ? 'sun' : 'moon', 18);
  };

  /* ---------- router (hash) ---------- */
  CB.route = function () {
    var h = location.hash.replace(/^#/, '') || '/';
    var i = h.indexOf('?'), path = i < 0 ? h : h.slice(0, i);
    var q = i < 0 ? {} : Object.fromEntries(new URLSearchParams(h.slice(i + 1)));
    if (q.month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(q.month)) delete q.month;
    ['from', 'to'].forEach(function (key) {
      var date = q[key];
      if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || U.iso(U.parse(date)) !== date)) delete q[key];
    });
    if (q.from && q.to && q.from > q.to) { delete q.from; delete q.to; }
    return { path: path, q: q };
  };
  CB.hash = function (path, q) {
    var parts = [];
    Object.keys(q || {}).forEach(function (k) {
      if (q[k] != null && q[k] !== '') parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(q[k]));
    });
    return '#' + path + (parts.length ? '?' + parts.join('&') : '');
  };
  CB.go = function (path, q, replace) {
    var nh = CB.hash(path, q);
    if (nh === location.hash) { CB.render(); return; }
    if (replace) { history.replaceState(null, '', nh); CB.render(); } else location.hash = nh;
  };
  CB.setQuery = function (patch, replace) {
    var r = CB.route(), q = {};
    Object.keys(r.q).forEach(function (k) { q[k] = r.q[k]; });
    Object.keys(patch).forEach(function (k) { if (patch[k] == null) delete q[k]; else q[k] = patch[k]; });
    CB.go(r.path, q, replace);
  };
  CB.quietQuery = function (patch) { /* đổi địa chỉ nhưng không vẽ lại */
    var r = CB.route(), q = r.q;
    Object.keys(patch).forEach(function (k) { if (patch[k] == null || patch[k] === '') delete q[k]; else q[k] = patch[k]; });
    history.replaceState(null, '', CB.hash(r.path, q));
  };

  /* ---------- khung ---------- */
  var NAV = [
    { g: '', items: [['/', 'Tổng quan', 'layout-dashboard']] },
    { g: 'Sổ sách', items: [['/transactions', 'Giao dịch', 'arrow-left-right'], ['/wallets', 'Ví', 'wallet'], ['/debts', 'Công nợ', 'handshake']] },
    { g: 'Kế hoạch', items: [['/budgets', 'Ngân sách', 'target'], ['/goals', 'Mục tiêu', 'piggy-bank'], ['/reports', 'Báo cáo', 'chart-pie']] },
    { g: 'Thiết lập', items: [['/categories', 'Hạng mục', 'tags']] }
  ];
  var TITLES = { '/': 'Tổng quan', '/transactions': 'Giao dịch', '/wallets': 'Ví', '/debts': 'Công nợ', '/budgets': 'Ngân sách', '/goals': 'Mục tiêu', '/reports': 'Báo cáo', '/categories': 'Hạng mục' };
  var VIEWS = { '/': 'overview', '/transactions': 'transactions', '/wallets': 'wallets', '/debts': 'debts', '/budgets': 'budgets', '/goals': 'goals', '/reports': 'reports', '/categories': 'categories' };

  /* nút viên thuốc có vòng tròn "+" (ảnh 07) */
  CB.pill = function (label, act, opts) {
    opts = opts || {};
    return '<button class="btn pill' + (opts.outline ? ' outline' : '') + (opts.cls ? ' ' + opts.cls : '') + '" data-act="' + act + '"' + (opts.attrs ? ' ' + opts.attrs : '') + '><span class="pl">' + U.icon('plus', 18) + '</span>' + label + '</button>';
  };
  /* mỗi màn gọi pageHead để khai báo mô tả và nút chính riêng; trả về rỗng, phần đầu trang do render dựng */
  CB.pageActs = ''; CB.pageDesc = '';
  CB.pageHead = function (desc, acts) { CB.pageDesc = desc || ''; CB.pageActs = acts || ''; return ''; };

  CB.shellHtml = function () {
    var nav = NAV.map(function (g, index) {
      return '<div class="nav-g"'+(g.g?' role="group" aria-labelledby="nav-heading-'+index+'"':'')+'>'+
        (g.g?'<div class="gt" id="nav-heading-'+index+'">'+g.g+'</div>':'')+g.items.map(function (it) {
        var cnt = it[0] === '/debts' ? '<span class="cnt" id="debt-badge" hidden></span>' : '';
        return '<a class="nav-i" href="#' + it[0] + '" data-nav="' + it[0] + '" title="' + it[1] + '"><span class="ni">' + U.icon(it[2], 20) + '</span><span class="t">' + it[1] + '</span>' + cnt + '</a>';
      }).join('') + '</div>';
    }).join('');
    var name = (CB.S.display || 'Bạn');
    return '<div class="app' + (localStorage.getItem(CKEY) === '1' ? ' collapsed' : '') + '" id="app">' +
      '<aside class="sidebar" id="sidebar"><div class="sb-head"><span class="logo">' + U.icon('wallet', 22) + '</span><span class="tt"><span class="t">Sổ thu chi</span><span class="s">Thu chi cá nhân</span></span></div>' +
      '<nav class="sb-nav" aria-label="Menu chính">' + nav + '</nav>' +
      '<div class="sb-foot"><div class="sb-who"><span class="avatar">' + U.esc(name.charAt(0).toUpperCase()) + '</span><span class="who ell">' + U.esc(name) + '</span></div>' +
      '<button class="btn ghost sm" data-act="sign-out" title="Đăng xuất">' + U.icon('log-out', 16) + '<span class="tx">Đăng xuất</span></button>' +
      '</div></aside>' +
      '<div class="scrim" data-act="drawer-close"></div>' +
      '<div class="main"><main class="content" id="page"></main></div>' +
      '<button class="fab" data-act="tx-new" aria-label="Thêm giao dịch">' + U.icon('plus', 26) + '</button></div>';
  };
  function topHtml(title) {
    var acts = CB.pageActs;
    return '<div class="top"><button class="btn ghost icon round only-m" data-act="drawer-open" aria-label="Mở menu">' + U.icon('menu', 20) + '</button>' +
      '<button class="btn ghost icon round only-d" data-act="sb-collapse" aria-label="Thu gọn thanh bên">' + U.icon('panel-left', 20) + '</button>' +
      '<div class="tt"><h1>' + title + '</h1>' + (CB.pageDesc ? '<div class="sub">' + CB.pageDesc + '</div>' : '') + '</div>' +
      '<div class="acts"><button class="btn ghost icon round" id="mode-btn" data-act="mode" aria-label="Đổi sáng/tối"></button>' + acts +
      '<span class="only-d">' + CB.pill('Giao dịch', 'tx-new', { outline: !!acts, attrs: 'aria-label="Thêm giao dịch"' }) + '</span></div></div>';
  }

  function skeleton() {
    var b = '<div class="skel h1"></div>';
    return '<div class="grid g4 kp">' + b + b + b + b + '</div><div class="grid g21 mt"><div class="skel h2"></div><div class="skel h2"></div></div><div class="skel h3 mt"></div>';
  }
  CB.emptyBox = function (icon, title, text, acts) {
    return '<div class="empty"><span class="ei">' + U.icon(icon, 24) + '</span><h2>' + title + '</h2><p>' + text + '</p>' + (acts ? '<div class="acts">' + acts + '</div>' : '') + '</div>';
  };

  CB.render = function (keep) {
    var r = CB.route(), root = document.getElementById('root');
    var isAuth = r.path === '/sign-in' || r.path === '/sign-up';
    if (keep !== true) { CB.sheet.close(true); CB.afterRender = null; }
    if (!CB.session) {
      if (!isAuth) { history.replaceState(null, '', '#/sign-in'); r = CB.route(); isAuth = true; }
      root.innerHTML = CB.views[r.path === '/sign-up' ? 'signUp' : 'signIn']();
      root.removeAttribute('data-shell');
      document.title = (r.path === '/sign-up' ? 'Đăng ký' : 'Đăng nhập') + ' - Sổ thu chi';
      return;
    }
    if (isAuth) { history.replaceState(null, '', '#/'); r = CB.route(); }
    if (root.getAttribute('data-shell') !== '1') {
      root.innerHTML = CB.shellHtml();
      root.setAttribute('data-shell', '1');
    }
    var view = VIEWS[r.path];
    if (!view) { history.replaceState(null, '', '#/'); r = CB.route(); view = 'overview'; }
    document.title = TITLES[r.path] + ' - Sổ thu chi';
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === r.path);
      if (a.getAttribute('data-nav') === r.path) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var page = document.getElementById('page'), html;
    CB.pageActs = ''; CB.pageDesc = '';
    if (CB.forced === 'loading') html = skeleton();
    else if (CB.forced === 'error') html = '<div class="card">' + CB.emptyBox('circle-alert', 'Không tải được dữ liệu', 'Có lỗi khi tải màn này. Kiểm tra kết nối rồi thử lại.', '<button class="btn" data-act="retry">' + U.icon('refresh-cw', 16) + ' Thử lại</button>') + '</div>';
    else html = CB.views[view](r.q);
    var y = window.scrollY;
    page.innerHTML = topHtml(TITLES[r.path]) + html;
    CB.setMode(document.documentElement.getAttribute('data-mode') || 'light');
    if (keep === true) window.scrollTo(0, y);
    var badge = document.getElementById('debt-badge');
    if (badge) { var n = CB.Q.overdueCount(CB.D()); badge.textContent = n + ' quá hạn'; badge.hidden = !n; }
    var app = document.getElementById('app'); if (app) app.classList.remove('drawer');
    if (keep !== true && CB.forced === 'normal' && CB.afterRender) CB.afterRender();
  };

  /* các phần tử có data-p (tiến độ 0-100) nhận --p sau khi chèn vào trang, không dùng style= trong chuỗi HTML */
  new MutationObserver(function () {
    document.querySelectorAll('[data-p]:not([data-pd])').forEach(function (el) {
      el.style.setProperty('--p', el.getAttribute('data-p'));
      el.setAttribute('data-pd', '1');
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- toast, hộp thoại, sheet ---------- */
  var toastActs = {};
  CB.toast = function (msg, kind, action) {
    var box = document.getElementById('toasts');
    var t = document.createElement('div');
    t.className = 'toast' + (kind === 'err' ? ' err' : '');
    t.setAttribute('role', 'status');
    var id = 't' + Date.now() + Math.floor(Math.random() * 1000);
    t.innerHTML = U.icon(kind === 'err' ? 'circle-alert' : 'check', 16) + '<span>' + U.esc(msg) + '</span>' + (action ? '<button class="tact" data-act="toast-act" data-id="' + id + '">' + U.esc(action.label) + '</button>' : '');
    if (action) toastActs[id] = { fn: action.fn, el: t };
    box.appendChild(t);
    if (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(function () { t.remove(); delete toastActs[id]; }, action ? 8000 : 3600);
  };
  CB.actions['toast-act'] = function (el) {
    var a = toastActs[el.getAttribute('data-id')];
    if (a) { a.el.remove(); a.fn(); }
  };
  CB.dialog = function (o) {
    var root = document.getElementById('dialog-root');
    root.innerHTML = '<div class="dlg-wrap" data-act="dlg-bg"><div class="dlg" role="alertdialog" aria-modal="true"><h3>' + U.esc(o.title) + '</h3><p>' + U.esc(o.text || '') + '</p><div class="f">' +
      (o.okLabel ? '<button class="btn outline" data-act="dlg-close">Huỷ</button><button class="btn ' + (o.danger ? 'danger solid' : '') + '" data-act="dlg-ok">' + U.esc(o.okLabel) + '</button>' : '<button class="btn" data-act="dlg-close">Đã hiểu</button>') +
      '</div></div></div>';
    CB.dlgOk = o.onOk || null;
    var b = root.querySelector('[data-act="dlg-ok"],[data-act="dlg-close"]'); if (b) b.focus();
  };
  CB.closeDialog = function () { document.getElementById('dialog-root').innerHTML = ''; CB.dlgOk = null; };

  CB.sheet = {
    open: function (html, onClose) {
      var root = document.getElementById('sheet-root');
      root.innerHTML = '<div class="overlay" data-act="sheet-close"></div><aside class="sheet" role="dialog" aria-modal="true">' + html + '</aside>';
      document.body.classList.add('sheet-open');
      CB.sheetOnClose = onClose || null;
    },
    set: function (html) { var s = document.querySelector('#sheet-root .sheet'); if (s) s.innerHTML = html; },
    isOpen: function () { return !!document.querySelector('#sheet-root .sheet'); },
    close: function (silent) {
      var root = document.getElementById('sheet-root');
      if (!root || !root.firstChild) return;
      root.innerHTML = '';
      document.body.classList.remove('sheet-open');
      var cb = CB.sheetOnClose; CB.sheetOnClose = null;
      if (cb && !silent) cb();
    }
  };
  CB.sheetHead = function (title) {
    return '<div class="sheet-h"><h2>' + title + '</h2><button class="btn ghost icon" data-act="sheet-close" aria-label="Đóng">' + U.icon('x', 18) + '</button></div>';
  };
  CB.fieldErr = function (errs, k) { return errs && errs[k] ? '<span class="err-text" role="alert">' + errs[k] + '</span>' : ''; };

  /* ---------- sự kiện toàn cục ---------- */
  document.addEventListener('click', function (e) {
    var open = document.querySelectorAll('.menu-wrap.open');
    var menuBtn = e.target.closest('[data-menu]');
    open.forEach(function (w) { if (!menuBtn || w !== menuBtn.parentNode) w.classList.remove('open'); });
    if (menuBtn) { e.stopPropagation(); menuBtn.parentNode.classList.toggle('open'); return; }
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var a = el.getAttribute('data-act');
    if (a === 'dlg-bg') { if (e.target === el) CB.closeDialog(); return; }
    var fn = CB.actions[a];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.hasAttribute && el.hasAttribute('data-money')) CB.liveMoney(el);
    var k = el.getAttribute && el.getAttribute('data-input');
    if (k && CB.inputs[k]) CB.inputs[k](el, e);
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.hasAttribute && el.hasAttribute('data-money')) CB.liveMoney(el, true);
    var k = el.getAttribute && el.getAttribute('data-change');
    if (k && CB.inputs[k]) CB.inputs[k](el, e);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (document.querySelector('#dialog-root .dlg')) CB.closeDialog();
    else if (CB.sheet.isOpen()) CB.sheet.close();
    else { var app = document.getElementById('app'); if (app) app.classList.remove('drawer'); document.querySelectorAll('.menu-wrap.open').forEach(function (w) { w.classList.remove('open'); }); }
  });
  /* ô nhập tiền: gõ 45k, 1,5tr, 1.500.000 */
  CB.liveMoney = function (el, final) {
    var raw = el.value.trim().toLowerCase();
    if (raw === '' || raw === '-') return;
    var neg = raw[0] === '-' && el.hasAttribute('data-neg');
    if (raw[0] === '-' && !neg) raw = raw.slice(1);
    var set = function (n) { el.value = (n < 0 ? '-' : '') + U.num(Math.abs(n)); };
    if (/^\d+(?:[.,]\d+)?(k|tr|m|triệu|nghìn)$/.test(raw.replace('-', ''))) { var v = U.parseMoney(raw.replace('-', '')); if (!isNaN(v)) { set(neg ? -v : v); } return; }
    var body = raw.replace('-', '');
    if (/^\d+$/.test(body) || /^\d{1,3}(\.\d{3})+$/.test(body)) { set((neg ? -1 : 1) * parseInt(body.replace(/\./g, ''), 10)); return; }
    if (final) { var p = U.parseMoney(body); if (!isNaN(p) && p !== null) set(neg ? -p : p); }
  };

  /* ---------- hành động chung ---------- */
  CB.actions['sheet-close'] = function () { CB.sheet.close(); };
  CB.actions['dlg-close'] = function () { CB.closeDialog(); };
  CB.actions['dlg-ok'] = function () { var f = CB.dlgOk; CB.closeDialog(); if (f) f(); };
  CB.actions.mode = function () { CB.setMode(document.documentElement.getAttribute('data-mode') === 'dark' ? 'light' : 'dark'); };
  CB.actions['drawer-open'] = function () { document.getElementById('app').classList.add('drawer'); };
  CB.actions['drawer-close'] = function () { document.getElementById('app').classList.remove('drawer'); };
  CB.actions['sb-collapse'] = function () {
    var a = document.getElementById('app'); a.classList.toggle('collapsed');
    try { localStorage.setItem(CKEY, a.classList.contains('collapsed') ? '1' : '0'); } catch (e) { /* */ }
  };
  CB.actions.retry = function () { CB.forced = 'normal'; document.getElementById('sk-state').value = 'normal'; CB.render(); };
  CB.actions['sign-out'] = function () {
    CB.session = null;
    CB.S = null;
    CB.save();
    CB.closeDialog();
    CB.go('/sign-in');
  };
  CB.actions['tx-new'] = function () { CB.sheets.tx({}); };
  CB.actions['period-shift'] = function (el) {
    var q = CB.route().q, cur = q.month || U.curMonth();
    CB.setQuery({ month: U.addMonthKey(cur, +el.getAttribute('data-dir')), page: null, from: null, to: null });
  };
  document.addEventListener('click', function (e) {
    if (e.target.closest('.nav-i')) { var app = document.getElementById('app'); if (app) app.classList.remove('drawer'); }
  });

  /* ---------- thanh công cụ sketch ---------- */
  CB.toolbar = function () {
    return '<details class="sk" id="sk"><summary>' + U.icon('wrench', 14) + ' Công cụ sketch (không thuộc sản phẩm)</summary><div class="in">' +
      '<div class="note">Chỉ có trong bản phác thảo. Đăng nhập thử: demo / demo123.</div>' +
      '<button data-act="mode">Đổi sáng / tối</button>' +
      '<label>Trạng thái màn hiện tại<select id="sk-state" data-change="sk-state"><option value="normal">Bình thường</option><option value="loading">Đang tải</option><option value="empty">Rỗng</option><option value="error">Lỗi</option></select></label>' +
      '<label>Giả lập mở app sau N ngày (ghi định kỳ)<span class="pair"><select id="sk-days"><option value="1">1 ngày</option><option value="7" selected>7 ngày</option><option value="31">31 ngày</option><option value="90">90 ngày</option></select><button data-act="sk-sim">Mở app</button></span></label>' +
      '<button data-act="sk-reset">Đặt lại dữ liệu mẫu</button>' +
      '<button data-act="sk-new">Bắt đầu như người mới</button>' +
      '<button data-act="sk-expire">Giả lập phiên hết hạn (401)</button></div></details>';
  };
  CB.inputs['sk-state'] = function (el) { CB.forced = el.value; CB.render(); };
  CB.actions['sk-reset'] = function () {
    accounts.demo = { ledger: CB.seed() };
    CB.openAccount('demo');
    CB.toast('Đã đặt lại dữ liệu mẫu.');
  };
  CB.actions['sk-new'] = function () {
    accounts[''] = { ledger: CB.newUser('Bạn mới') };
    CB.openAccount('');
    CB.toast('Đã tạo sổ mới, chưa có giao dịch.');
  };
  CB.actions['sk-expire'] = function () {
    CB.actions['sign-out']();
    CB.toast('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.', 'err');
  };
  CB.actions['sk-sim'] = function () {
    if (!CB.S) return;
    var n = +document.getElementById('sk-days').value || 1;
    CB.S.skew = (CB.S.skew || 0) + n; U.skewDays = CB.S.skew;
    CB.save();
    if (!CB.autoRun()) { CB.toast('Đã chuyển sang ngày ' + U.dmy(U.today()) + ', chưa có định kỳ nào đến hạn.'); CB.render(); }
  };
  /* ghi các lần định kỳ đã đến hạn khi vào app; trả về số giao dịch đã ghi */
  CB.autoRun = function () {
    if (!CB.S) return 0;
    var n = CB.runRecurring(CB.S);
    if (n) {
      CB.save();
      CB.toast('Đã tự ghi ' + n + ' giao dịch định kỳ.', 'ok', { label: 'Xem', fn: function () { CB.go('/transactions', { month: U.curMonth() }); } });
      if (document.getElementById('page')) CB.render();
    }
    return n;
  };

  CB.boot = function () {
    var m = 'light';
    try { m = localStorage.getItem(MKEY) || 'light'; } catch (e) { /* */ }
    document.documentElement.setAttribute('data-mode', m);
    document.body.insertAdjacentHTML('beforeend', '<div id="root"></div><div id="sheet-root"></div><div id="dialog-root"></div><div class="toasts" id="toasts" aria-live="polite"></div>' + CB.toolbar());
    CB.load();
    window.addEventListener('hashchange', function () { CB.render(); });
    CB.render();
  };
})();
