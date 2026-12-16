/* Sổ thu chi - sketch: các màn (đăng nhập, tổng quan, giao dịch + định kỳ, ví). Màn còn lại ở views2.js. */
(function () {
  'use strict';
  var CB = window.CB, U = CB.U, Q = CB.Q, V = CB.views, A = CB.actions, I = CB.inputs, S = CB.sheets, esc = U.esc, ic = U.icon;
  var H = (CB.h = {});

  /* ---------- thành phần dùng chung ---------- */
  var pageHead = CB.pageHead;
  H.menu = function (items) {
    return '<div class="menu-wrap"><button class="btn ghost icon round" data-menu aria-haspopup="menu" aria-label="Thao tác">' + ic('ellipsis-vertical', 18) + '</button><div class="menu" role="menu">' +
      items.map(function (i) { return '<button role="menuitem" class="' + (i.dng ? 'dng' : '') + '" data-act="' + i.act + '" data-id="' + i.id + '">' + ic(i.icon, 16) + i.label + '</button>'; }).join('') + '</div></div>';
  };
  H.progress = function (spent, budget) {
    var pct = budget > 0 ? spent / budget * 100 : 0, cls = pct > 100 ? ' over' : pct >= 80 ? ' near' : '';
    return '<div class="progress' + cls + '" role="progressbar" aria-valuenow="' + Math.round(pct) + '" aria-valuemin="0" aria-valuemax="100"><i data-p="' + Math.round(Math.min(100, pct)) + '"></i></div>';
  };
  H.monthPicker = function (mk) {
    return '<div class="period"><button class="btn ghost icon sm round" data-act="period-shift" data-dir="-1" aria-label="Tháng trước">' + ic('chevron-left', 16) + '</button><span class="lbl">' + U.mlabel(mk) + '</span><button class="btn ghost icon sm round" data-act="period-shift" data-dir="1" aria-label="Tháng sau">' + ic('chevron-right', 16) + '</button></div>';
  };
  function sgn(t) { return t.type === 'income' || t.type === 'debt_in' ? 1 : t.type === 'expense' || t.type === 'debt_out' ? -1 : 0; }
  H.amt = function (t) {
    var s = sgn(t);
    return '<span class="' + (t.type === 'income' ? 'pos' : t.type === 'expense' ? 'neg' : 'neu') + '">' + (s > 0 ? '+' : s < 0 ? '−' : '') + U.money(t.amount) + '</span>';
  };
  H.txLabel = function (d, t) {
    if (t.type === 'transfer') {
      var to = Q.wallet(d, t.toWallet), fr = Q.wallet(d, t.wallet);
      if (to && to.kind === 'goal') return { name: 'Góp vào ' + to.name, icon: '<span class="cicon ' + to.color + '">' + ic('piggy-bank', 20) + '</span>', debt: false };
      if (fr && fr.kind === 'goal') return { name: 'Rút từ ' + fr.name, icon: '<span class="cicon ' + fr.color + '">' + ic('piggy-bank', 20) + '</span>', debt: false };
      return { name: 'Chuyển ví', icon: CB.catIcon(null), debt: false };
    }
    if (t.debt) { var x = Q.debt(d, t.debt); return { name: x ? x.who : 'Công nợ', icon: '<span class="cicon neutral">' + ic('handshake', 20) + '</span>', debt: true }; }
    var c = Q.cat(d, t.cat); return { name: c ? c.name : 'Chưa phân loại', icon: CB.catIcon(c), debt: false };
  };
  H.walletText = function (d, t) {
    var a = Q.wallet(d, t.wallet), b = t.toWallet ? Q.wallet(d, t.toWallet) : null;
    return (a ? a.name : '—') + (b ? ' → ' + b.name : '');
  };
  var txLabel = H.txLabel, walletText = H.walletText;
  H.sortTx = function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id; };
  var sortTx = H.sortTx;
  H.small = function (d, t) {
    var l = txLabel(d, t);
    return '<div class="list-row" data-act="tx-open" data-id="' + t.id + '" role="button" tabindex="0">' + l.icon + '<div class="grow"><div class="nm">' + esc(t.note || l.name) + '</div><div class="sub">' + esc(l.name) + ' · ' + U.dmy(t.date) + '</div></div><div class="amt">' + H.amt(t) + '</div></div>';
  };
  H.kpi = function (label, val, sub, act, iconName, valCls, color) {
    var ico = iconName ? '<span class="cicon sm round ' + (color || 'c1') + '">' + ic(iconName, 16) + '</span>' : '';
    var inner = '<div class="k-label"><span>' + label + '</span>' + ico + '</div><div class="k-val tn ' + (valCls || '') + '">' + val + '</div><div class="k-sub">' + (sub || '') + '</div>';
    return act ? '<button class="card kpi" data-act="go" data-to="' + act + '">' + inner + '</button>' : '<div class="card kpi">' + inner + '</div>';
  };
  H.delta = function (cur, prev, badUp, label) {
    label = label || 'so với kỳ trước';
    if (!prev) return cur ? 'Kỳ trước chưa có số liệu' : '';
    var pc = Math.round((cur - prev) / Math.abs(prev) * 100), up = pc > 0;
    if (!pc) return '0% ' + label;
    return '<span class="' + ((up === !!badUp) ? 'bad-t' : 'pos') + '">' + (up ? '+' : '−') + Math.abs(pc) + '%</span> ' + label;
  };
  H.debtSorted = function (d) {
    return d.debts.map(function (x) { return { x: x, i: Q.debtInfo(d, x) }; }).filter(function (o) { return o.i.status !== 'done'; }).sort(function (a, b) {
      var ra = a.i.status === 'overdue' ? 0 : 1, rb = b.i.status === 'overdue' ? 0 : 1;
      if (ra !== rb) return ra - rb;
      if (ra === 0) return b.i.over - a.i.over;
      var da = a.x.due || '9999', db = b.x.due || '9999';
      return da < db ? -1 : da > db ? 1 : 0;
    });
  };

  /* ---------- biểu đồ SVG thuần ---------- */
  function niceMax(m) {
    if (m <= 0) return 1000000;
    var p = Math.pow(10, Math.floor(Math.log(m) / Math.LN10)), n = m / p;
    var steps = [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) if (n <= steps[i]) return steps[i] * p;
    return 10 * p;
  }
  H.barChart = function (data) {
    var W = 600, Ht = 240, L = 48, B = 28, T = 10, iw = W - L - 8, ih = Ht - B - T;
    var top = niceMax(Math.max.apply(null, data.map(function (x) { return Math.max(x.income, x.expense); }).concat([0])));
    var g = '', i;
    for (i = 0; i <= 4; i++) {
      var y = T + ih - ih * i / 4;
      g += '<line class="grid-l" x1="' + L + '" x2="' + (W - 8) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + U.short(top * i / 4) + '</text>';
    }
    var gw = iw / data.length, bw = Math.min(26, gw * 0.3);
    data.forEach(function (x, k) {
      var cx = L + gw * k + gw / 2, hi = ih * x.income / top, he = ih * x.expense / top;
      g += '<rect class="bar-i" x="' + (cx - bw - 2) + '" y="' + (T + ih - hi) + '" width="' + bw + '" height="' + Math.max(hi, 0) + '" rx="4"><title>' + x.label + ' - Thu ' + U.money(x.income) + '</title></rect>' +
        '<rect class="bar-e" x="' + (cx + 2) + '" y="' + (T + ih - he) + '" width="' + bw + '" height="' + Math.max(he, 0) + '" rx="4"><title>' + x.label + ' - Chi ' + U.money(x.expense) + '</title></rect>' +
        '<text x="' + cx + '" y="' + (Ht - 8) + '" text-anchor="middle">' + x.label + '</text>';
    });
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + Ht + '" role="img" aria-label="Biểu đồ cột thu chi 6 tháng">' + g + '</svg>' +
      '<div class="legend"><span><i class="in"></i>Thu</span><span><i class="ex"></i>Chi</span></div>';
  };
  H.lineChart = function (pts) {
    var W = 600, Ht = 220, L = 48, B = 26, T = 10, iw = W - L - 12, ih = Ht - B - T;
    var top = niceMax(Math.max.apply(null, pts.map(function (p) { return p.value; }).concat([0]))), g = '', i;
    for (i = 0; i <= 4; i++) {
      var y = T + ih - ih * i / 4;
      g += '<line class="grid-l" x1="' + L + '" x2="' + (W - 12) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + U.short(top * i / 4) + '</text>';
    }
    var n = pts.length, xs = function (k) { return L + (n > 1 ? iw * k / (n - 1) : iw / 2); }, ys = function (v) { return T + ih - ih * v / top; };
    var line = pts.map(function (p, k) { return (k ? 'L' : 'M') + xs(k).toFixed(1) + ' ' + ys(p.value).toFixed(1); }).join('');
    g += '<path class="ar" d="' + line + 'L' + xs(n - 1).toFixed(1) + ' ' + (T + ih) + 'L' + xs(0).toFixed(1) + ' ' + (T + ih) + 'Z"/>';
    g += '<path class="ln" d="' + line + '"/>';
    var step = Math.max(1, Math.ceil(n / 8));
    pts.forEach(function (p, k) {
      g += '<circle class="pt" cx="' + xs(k).toFixed(1) + '" cy="' + ys(p.value).toFixed(1) + '" r="' + (n <= 31 ? 3 : 2) + '"><title>' + p.label + ' - ' + U.money(p.value) + '</title></circle>';
      if (k % step === 0) g += '<text x="' + xs(k).toFixed(1) + '" y="' + (Ht - 6) + '" text-anchor="middle">' + p.label + '</text>';
    });
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + Ht + '" role="img" aria-label="Đường chi theo ngày">' + g + '</svg>';
  };
  /* donut theo ảnh 07: vòng dày 24px, khe 2px, giữa là hình tròn trắng có bóng chứa số % và nhãn; slices = [{ value, cls, name }] */
  H.donut = function (slices, total, main, sub, label) {
    var R = 100, C = 2 * Math.PI * R, acc = 0, g = '<circle class="slice track" cx="120" cy="120" r="' + R + '"/>';
    slices.forEach(function (s) {
      var len = total ? C * s.value / total : 0, vis = Math.max(len - 2, 0.5);
      g += '<circle class="slice ' + s.cls + '" cx="120" cy="120" r="' + R + '" stroke-dasharray="' + vis.toFixed(2) + ' ' + (C - vis).toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '" transform="rotate(-90 120 120)"><title>' + esc(s.name) + ' - ' + U.money(s.value) + '</title></circle>';
      acc += len;
    });
    return '<div class="donut"><svg class="chart" viewBox="0 0 240 240" role="img" aria-label="' + esc(label || 'Biểu đồ tròn') + '">' + g + '</svg><div class="mid' + (String(main).length > 5 ? ' long' : '') + '"><b>' + main + '</b><span>' + esc(sub || '') + '</span></div></div>';
  };
  H.legend = function (items) {
    return '<div class="donut-legend">' + items.map(function (it) {
      return '<div class="it"><i class="dot ' + it.cls + '"></i><span class="n">' + esc(it.name) + '</span><span class="tiny tn">' + it.amount + '</span></div>';
    }).join('') + '</div>';
  };
  H.sixMonths = function (d, endKey) {
    var out = [];
    for (var k = -5; k <= 0; k++) {
      var mk = U.addMonthKey(endKey, k), r = U.mrange(mk), s = Q.sum(d, r[0], r[1]);
      out.push({ label: 'T' + (+mk.slice(5)), income: s.income, expense: s.expense });
    }
    return out;
  };

  A.go = function (el) { location.hash = el.getAttribute('data-to'); };
  A['tx-open'] = function (el) { S.tx({ id: +el.getAttribute('data-id') }); };
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('role') === 'button' && e.target.hasAttribute('data-act')) { e.preventDefault(); e.target.click(); }
  });

  /* =========================================================
     Đăng nhập, đăng ký (chia đôi theo ảnh 08)
     ========================================================= */
  function authPage(inner) {
    return '<div class="auth"><div class="auth-banner"><span class="alogo">' + ic('wallet', 24) + '</span><b>Sổ thu chi</b><span>Ghi thu chi trong vài giây, biết tiền đang ở đâu.</span></div>' +
      '<aside class="auth-side"><span class="alogo">' + ic('wallet', 32) + '</span><h2>Sổ thu chi</h2><p class="lead">Ghi thu chi trong vài giây, biết tiền đang ở đâu.</p>' +
      '<ul class="perks"><li>' + ic('circle-check', 20) + 'Số dư từng ví luôn đúng</li><li>' + ic('circle-check', 20) + 'Ngân sách và mục tiêu tiết kiệm</li><li>' + ic('circle-check', 20) + 'Báo cáo tháng rõ ràng</li></ul></aside>' +
      '<div class="auth-form"><div class="auth-box">' + inner + '</div></div></div>';
  }
  V.signIn = function () {
    return authPage('<h1>Đăng nhập</h1><p class="sub">Vào sổ thu chi của bạn.</p>' +
      '<form id="f-in" novalidate>' +
      '<div class="field"><label for="a-user">Tên đăng nhập</label><input class="input" id="a-user" autocomplete="username" value="demo"><span class="err-text" id="e-user" role="alert"></span></div>' +
      '<div class="field"><label for="a-pass">Mật khẩu</label><input class="input" id="a-pass" type="password" autocomplete="current-password" value="demo123"><span class="err-text" id="e-pass" role="alert"></span></div>' +
      '<span class="err-text" id="e-form" role="alert"></span>' +
      '<div class="btns"><button class="btn pill flat" type="submit">Đăng nhập</button><a class="btn pill flat outline" href="#/sign-up">Đăng ký</a></div></form>' +
      '<p class="foot">Chưa có tài khoản? <a href="#/sign-up">Đăng ký</a></p>');
  };
  V.signUp = function () {
    return authPage('<h1>Tạo tài khoản</h1><p class="sub">Ghi thu chi chỉ trong vài giây.</p>' +
      '<form id="f-up" novalidate>' +
      '<div class="field"><label for="a-name">Tên hiển thị</label><input class="input" id="a-name" autocomplete="name"><span class="err-text" id="e-name" role="alert"></span></div>' +
      '<div class="field"><label for="a-user">Tên đăng nhập</label><input class="input" id="a-user" autocomplete="username"><span class="err-text" id="e-user" role="alert"></span></div>' +
      '<div class="field"><label for="a-pass">Mật khẩu</label><input class="input" id="a-pass" type="password" autocomplete="new-password"><span class="err-text" id="e-pass" role="alert"></span></div>' +
      '<span class="err-text" id="e-form" role="alert"></span>' +
      '<div class="btns"><button class="btn pill flat" type="submit">Tạo tài khoản</button><a class="btn pill flat outline" href="#/sign-in">Đăng nhập</a></div></form>' +
      '<p class="foot">Đã có tài khoản? <a href="#/sign-in">Đăng nhập</a></p>');
  };
  function setErr(id, t) { var e = document.getElementById(id); if (e) e.textContent = t || ''; }
  document.addEventListener('submit', async function (e) {
    var f = e.target.id;
    if (f !== 'f-in' && f !== 'f-up') return;
    e.preventDefault();
    var submit = e.target.querySelector('[type="submit"]');
    if (submit.disabled) return;
    var u = document.getElementById('a-user').value.trim().toLowerCase(), p = document.getElementById('a-pass').value, ok = true;
    setErr('e-user'); setErr('e-pass'); setErr('e-form'); setErr('e-name');
    if (f === 'f-up') {
      var nm = document.getElementById('a-name').value.trim();
      if (!nm) { setErr('e-name', 'Nhập tên hiển thị.'); ok = false; }
      if (u.length > 0 && u.length < 3) { setErr('e-user', 'Tên đăng nhập tối thiểu 3 ký tự.'); ok = false; }
      if (p.length < 6) { setErr('e-pass', 'Mật khẩu tối thiểu 6 ký tự.'); ok = false; }
    } else if (!p) {
      setErr('e-pass', 'Nhập mật khẩu.'); ok = false;
    }
    if (!u) { setErr('e-user', 'Nhập tên đăng nhập.'); ok = false; }
    if (!ok) return;
    var label = submit.textContent;
    submit.disabled = true;
    submit.textContent = f === 'f-up' ? 'Đang tạo tài khoản…' : 'Đang đăng nhập…';
    try {
      if (f === 'f-up') {
        if (await CB.register(u, p, nm)) CB.toast('Đã tạo tài khoản. Chào ' + nm + '!');
        else setErr('e-user', 'Tên đăng nhập đã được sử dụng.');
      } else {
        var result = await CB.authenticate(u, p);
        if (!e.target.isConnected) return;
        if (result === 'ok') CB.openAccount(u);
        else if (result === 'legacy') setErr('e-form', 'Hãy đăng ký lại bằng tên này để đặt mật khẩu cho sổ đã lưu.');
        else setErr('e-form', 'Tên đăng nhập hoặc mật khẩu không đúng.');
      }
    } catch (error) {
      setErr('e-form', 'Không thể xác thực trong trình duyệt này.');
    } finally {
      if (submit.isConnected) { submit.disabled = false; submit.textContent = label; }
    }
  });

  /* =========================================================
     Thẻ ví (dùng ở Ví và bản thu nhỏ ở Tổng quan)
     ========================================================= */
  function walletCard(d, w, small) {
    var bal = Q.balance(d, w), n = Q.monthCount(d, w.id), kind = CB.WALLET_KINDS[w.kind];
    return '<a class="wcard ' + (small ? 'sm ' : '') + w.color + '" href="#/transactions?wallet=' + w.id + '" data-wid="' + w.id + '" aria-label="' + esc(w.name) + ', số dư ' + U.money(bal) + '"><div class="wc-name"><span class="ell">' + esc(w.name) + '</span>' + (bal < 0 ? '<span class="wc-neg">Đang âm</span>' : '') + '</div>' +
      '<div class="wc-bal">' + U.money(bal) + '</div>' +
      (small ? '<div class="wc-kind">' + kind[0] + '</div><span class="wc-ring">' + ic(kind[1], 20) + '</span>' :
        '<div class="wc-ring">' + ic(kind[1], 24) + '</div><div class="wc-foot"><div><div class="l">Loại</div><div class="v">' + kind[0] + '</div></div><div><div class="l">Giao dịch tháng này</div><div class="v tn">' + n + '</div></div></div>') + '</a>';
  }
  function totals(d) {
    var live = d.wallets.filter(function (w) { return !w.archived; });
    var total = live.reduce(function (a, w) { return a + Q.balance(d, w); }, 0);
    var inGoals = d.goals.filter(function (g) { return !g.archived; }).reduce(function (a, g) { return a + Q.goalSaved(d, g); }, 0);
    return { total: total, inGoals: inGoals, count: live.filter(function (w) { return w.kind !== 'goal'; }).length };
  }
  H.totals = totals;

  /* =========================================================
     Tổng quan
     ========================================================= */
  V.overview = function () {
    var d = CB.D(), cm = U.curMonth(), r = U.mrange(cm), s = Q.sum(d, r[0], r[1]), today = U.today();
    var pr = U.mrange(U.addMonthKey(cm, -1)), ps = Q.sum(d, pr[0], pr[1]);
    var tt = totals(d);
    var bs = Q.budgetsOf(d, cm), bTotal = 0, bSpent = 0;
    var brows = bs.map(function (b) { var sp = Q.spentCat(d, cm, b.cat); bTotal += b.amount; bSpent += sp; return { b: b, sp: sp }; });
    var remain = bs.length ? bTotal - bSpent : null;
    var h = pageHead('Tình hình thu chi ' + U.mlabel(cm).toLowerCase() + '.');
    h += '<div class="grid g4 kp">' +
      H.kpi('Tổng số dư', U.money(tt.total), tt.count + ' ví đang dùng', '#/wallets', 'wallet', '', 'c1') +
      H.kpi('Thu tháng này', '+' + U.money(s.income), H.delta(s.income, ps.income, false, 'so với tháng trước'), '#/transactions?type=income&month=' + cm, 'trending-up', 'pos', 'c2') +
      H.kpi('Chi tháng này', '−' + U.money(s.expense), H.delta(s.expense, ps.expense, true, 'so với tháng trước'), '#/transactions?type=expense&month=' + cm, 'trending-down', 'neg', 'c5') +
      H.kpi('Ngân sách còn lại', U.money(remain == null ? 0 : remain), remain == null ? 'Chưa đặt ngân sách' : 'Đã chi ' + U.num(bSpent) + ' / ' + U.money(bTotal), '#/budgets', 'target', remain != null && remain < 0 ? 'bad-t' : '', 'c6') + '</div>';

    var live = d.wallets.filter(function (w) { return !w.archived && w.kind !== 'goal'; }).slice(0, 4);
    h += '<div class="sec-h"><h2>Ví của bạn</h2><a class="linkbtn" href="#/wallets">Xem tất cả</a></div><div class="wrow">' + live.map(function (w) { return walletCard(d, w, true); }).join('') + '</div>';

    if (!d.tx.length) {
      return h + '<div class="card">' + CB.emptyBox('inbox', 'Chưa có giao dịch nào', 'Chưa có giao dịch nào. Ghi khoản thu chi đầu tiên để xem tổng quan.', '<button class="btn" data-act="tx-new">' + ic('plus', 16) + ' Thêm giao dịch</button><button class="btn outline" data-act="w-new">Thêm ví</button>') + '</div>';
    }

    var top4 = brows.sort(function (a, b) { return b.sp - a.sp; }).slice(0, 4);
    var bh = top4.length ? top4.map(function (o) {
      var c = Q.cat(d, o.b.cat), left = o.b.amount - o.sp;
      return '<div class="b-row click" role="button" tabindex="0" data-act="go" data-to="#/budgets"><div class="b-top">' + CB.catIcon(c, 'sm') + '<span class="grow">' + esc(c.name) + '</span><span class="tn tiny">' + U.num(o.sp) + ' / ' + U.money(o.b.amount) + '</span></div>' + H.progress(o.sp, o.b.amount) + '<div class="b-meta"><span>' + Math.round(o.sp / o.b.amount * 100) + '%</span><span class="' + (left < 0 ? 'bad-t' : '') + '">' + (left < 0 ? 'Vượt ' + U.money(-left) : 'Còn ' + U.money(left)) + '</span></div></div>';
    }).join('') : '<p class="muted">Chưa đặt ngân sách tháng này. <a class="linkbtn" href="#/budgets">Đặt ngân sách</a></p>';
    h += '<div class="grid g21 mt"><div class="card"><div class="card-h"><div><h2>Thu chi 6 tháng</h2><p>Thu và chi theo từng tháng</p></div></div>' + H.barChart(H.sixMonths(d, cm)) + '</div>' +
      '<div class="card"><div class="card-h"><div><h2>Ngân sách tháng này</h2><p>4 hạng mục chi nhiều nhất</p></div><a class="linkbtn" href="#/budgets">Xem tất cả</a></div>' + bh + '</div></div>';

    var recent = d.tx.filter(function (t) { return t.date <= today; }).sort(sortTx).slice(0, 8).map(function (t) { return H.small(d, t); }).join('');
    var week = d.rec.filter(function (x) { return !x.paused && !Q.ended(x) && Q.next(x) >= today && Q.next(x) <= U.addDays(today, 7); }).sort(function (a, b) { return Q.next(a) < Q.next(b) ? -1 : 1; }).slice(0, 3);
    var recCard = d.rec.length ? '<div class="card"><div class="card-h"><div><h2>Sắp ghi tự động</h2><p>Định kỳ trong 7 ngày tới</p></div><a class="linkbtn" href="#/transactions?tab=recurring">Xem tất cả</a></div>' +
      (week.length ? week.map(function (x) {
        var c = Q.cat(d, x.cat), w = Q.wallet(d, x.wallet);
        return '<div class="list-row" role="button" tabindex="0" data-act="go" data-to="#/transactions?tab=recurring">' + CB.catIcon(c) + '<div class="grow"><div class="nm">' + esc(x.note || (c ? c.name : 'Chuyển ví')) + '</div><div class="sub">' + U.dmy(Q.next(x)) + ' · ' + esc(w ? w.name : '') + '</div></div><div class="amt ' + (x.type === 'income' ? 'pos' : 'neg') + '">' + (x.type === 'income' ? '+' : x.type === 'expense' ? '−' : '') + U.money(x.amount) + '</div></div>';
      }).join('') : '<p class="muted">Không có khoản nào trong 7 ngày tới.</p>') + '</div>' : '';
    var goals = d.goals.filter(function (g) { return !g.archived; }).sort(function (a, b) { return Q.goalInfo(d, a).done - Q.goalInfo(d, b).done; }).slice(0, 2);
    var goalCard = goals.length ? '<div class="card"><div class="card-h"><div><h2>Mục tiêu</h2><p>Tiền đang để dành</p></div><a class="linkbtn" href="#/goals">Xem tất cả</a></div>' + goals.map(function (g) {
      var i = Q.goalInfo(d, g);
      return '<div class="list-row" role="button" tabindex="0" data-act="go" data-to="#/goals">' + CB.ring(i.pct, g.color, true) + '<div class="grow"><div class="nm">' + esc(g.name) + '</div><div class="sub tn">' + U.num(i.saved) + ' / ' + U.money(g.target) + '</div></div>' + (i.done ? U.badge('Đã đạt', 'ok') : '') + '</div>';
    }).join('') + '</div>' : '';
    var dl = H.debtSorted(d).slice(0, 5).map(function (o) {
      return '<div class="list-row" role="button" tabindex="0" data-act="go" data-to="#/debts?open=' + o.x.id + '"><span class="avatar">' + esc(o.x.who.charAt(0)) + '</span><div class="grow"><div class="nm">' + esc(o.x.who) + '</div><div class="sub">' + (o.x.kind === 'lend' ? 'Nợ bạn' : 'Bạn nợ') + ' ' + U.money(o.i.remaining) + '</div></div>' + CB.dueBadge(o.i, o.x) + '</div>';
    }).join('') || '<p class="muted">Không có khoản nợ nào đang mở.</p>';
    h += '<div class="grid g32 mt"><div class="card"><div class="card-h"><div><h2>Giao dịch gần đây</h2><p>8 giao dịch mới nhất</p></div><a class="linkbtn" href="#/transactions">Xem tất cả</a></div>' + recent + '</div>' +
      '<div class="stack">' + recCard + goalCard + '<div class="card"><div class="card-h"><div><h2>Công nợ sắp đến hạn</h2><p>Quá hạn xếp trước</p></div><a class="linkbtn" href="#/debts">Xem tất cả</a></div>' + dl + '</div></div></div>';
    return h;
  };
  A['w-new'] = function () { S.wallet(); };

  /* =========================================================
     Giao dịch + tab Định kỳ
     ========================================================= */
  CB.filterTx = function (d, q) {
    var from, to;
    if (q.from || q.to) { from = q.from || '0000-01-01'; to = q.to || '9999-12-31'; }
    else { var r = U.mrange(q.month || U.curMonth()); from = r[0]; to = r[1]; }
    var nq = U.norm(q.q || '');
    return d.tx.filter(function (t) {
      if (t.date < from || t.date > to) return false;
      if (q.type && q.type !== 'all') {
        if (q.type === 'debt') { if (!t.debt) return false; } else if (t.type !== q.type) return false;
      }
      if (q.wallet && t.wallet !== +q.wallet && t.toWallet !== +q.wallet) return false;
      if (q.category && t.cat !== +q.category) return false;
      if (nq) {
        var l = txLabel(d, t);
        if (U.norm(t.note + ' ' + l.name + ' ' + walletText(d, t) + ' ' + t.amount).indexOf(nq) < 0) return false;
      }
      return true;
    }).sort(sortTx);
  };
  function txRow(d, t) {
    var l = txLabel(d, t), future = t.date > U.today();
    var note = t.note || (t.debt ? (t.open ? 'Khoản nợ ban đầu' : 'Lần trả') : '');
    var sub = (note ? esc(note) + ' · ' : '') + esc(walletText(d, t));
    return '<div class="tr cols-tx click' + (CB.flashId === t.id ? ' flash' : '') + '" role="button" tabindex="0" data-act="tx-open" data-id="' + t.id + '"><div class="cell-name">' + l.icon + '<div class="tx-lbl"><div class="nm">' + esc(l.name) +
      (t.rec ? '<span class="rep" title="Ghi tự động từ định kỳ" aria-label="Ghi tự động từ định kỳ">' + ic('repeat', 14) + '</span>' : '') + (l.debt ? ' ' + U.badge('Công nợ') : '') + (future ? ' ' + U.badge('Sắp tới', 'warn') : '') + '</div><div class="sub">' + sub + '</div></div></div>' +
      '<div class="cell-muted hm">' + esc(note) + '</div><div class="cell-muted hm">' + esc(walletText(d, t)) + '</div><div class="amt">' + H.amt(t) + '</div></div>';
  }
  function txResults(q) {
    var d = CB.D(), list = CB.filterTx(d, q), page = Math.max(1, +q.page || 1), per = 50, pages = Math.max(1, Math.ceil(list.length / per));
    if (page > pages) page = pages;
    var inc = 0, exp = 0, daily = {};
    list.forEach(function (t) {
      if (t.type === 'income') inc += t.amount;
      else if (t.type === 'expense') exp += t.amount;
      daily[t.date] = (daily[t.date] || 0) + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0);
    });
    var h = '<div class="summary"><div class="card"><div class="l">Thu</div><div class="v tn pos">+' + U.money(inc) + '</div></div><div class="card"><div class="l">Chi</div><div class="v tn neg">−' + U.money(exp) + '</div></div><div class="card"><div class="l">Chênh lệch</div><div class="v tn ' + (inc - exp < 0 ? 'neg' : 'pos') + '">' + (inc - exp < 0 ? '−' : '+') + U.money(Math.abs(inc - exp)) + '</div></div></div>';
    if (!list.length) {
      var filtered = q.type || q.wallet || q.category || q.q;
      return h + '<div class="card">' + (filtered ? CB.emptyBox('search', 'Không có giao dịch khớp', 'Thử đổi bộ lọc hoặc tìm từ khoá khác.', '<button class="btn outline" data-act="tx-clear">Xoá lọc</button>')
        : CB.emptyBox('inbox', 'Chưa có giao dịch', 'Chưa có giao dịch nào trong kỳ này. Bấm "+ Giao dịch" để ghi khoản đầu tiên.', '<button class="btn" data-act="tx-new">' + ic('plus', 16) + ' Thêm giao dịch</button>')) + '</div>';
    }
    var slice = list.slice((page - 1) * per, page * per), groups = [], cur = null;
    slice.forEach(function (t) { if (!cur || cur.date !== t.date) { cur = { date: t.date, rows: [] }; groups.push(cur); } cur.rows.push(t); });
    h += '<div class="card flush"><div class="tr th cols-tx"><span>Hạng mục</span><span class="hm">Ghi chú</span><span class="hm">Ví</span><span class="right">Số tiền</span></div>';
    groups.forEach(function (g) {
      var day = daily[g.date];
      h += '<div class="tx-day"><span>' + U.dayHead(g.date) + '</span><span class="tn ' + (day < 0 ? 'neg' : day > 0 ? 'pos' : 'muted') + '">' + (day < 0 ? '−' : day > 0 ? '+' : '') + U.money(Math.abs(day)) + '</span></div>' + g.rows.map(function (t) { return txRow(d, t); }).join('');
    });
    h += '<div class="pager"><span>' + ((page - 1) * per + 1) + '–' + Math.min(page * per, list.length) + ' / ' + list.length + ' giao dịch</span><div class="row"><button class="btn outline sm" data-act="tx-page" data-p="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>' + ic('chevron-left', 14) + ' Trước</button><span>Trang ' + page + '/' + pages + '</span><button class="btn outline sm" data-act="tx-page" data-p="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>Sau ' + ic('chevron-right', 14) + '</button></div></div></div>';
    setTimeout(function () { CB.flashId = null; }, 1200);
    return h;
  }
  function hasTxFilters(q) { return !!(q.type || q.wallet || q.category || q.q || q.month || q.from || q.to); }
  function txExport(n) {
    return '<button class="btn outline" data-act="tx-csv"' + (n ? '' : ' disabled') + '>' + ic('download', 16) + ' Xuất CSV</button>' +
      (n ? '' : '<span class="hint">Không có giao dịch để xuất.</span>');
  }
  function txTabs(tab) {
    return '<div class="tabs mb-s" role="tablist"><button role="tab" aria-selected="' + (tab === 'list') + '" data-act="tx-tab" data-v="list">Giao dịch</button><button role="tab" aria-selected="' + (tab === 'recurring') + '" data-act="tx-tab" data-v="recurring">' + ic('repeat', 16) + 'Định kỳ</button></div>';
  }
  V.transactions = function (q) {
    var d = CB.D(), mk = q.month || U.curMonth(), type = q.type || 'all', tab = q.tab === 'recurring' ? 'recurring' : 'list';
    if (tab === 'recurring') return recurringTab(d);
    pageHead('Toàn bộ thu, chi, chuyển ví và công nợ.');
    var chips = [['all', 'Tất cả'], ['expense', 'Chi'], ['income', 'Thu'], ['transfer', 'Chuyển ví'], ['debt', 'Công nợ']].map(function (c) {
      return '<button class="chip" aria-pressed="' + (type === c[0]) + '" data-act="tx-type-f" data-v="' + c[0] + '">' + c[1] + '</button>';
    }).join('');
    var wsel = '<select class="select sm" data-change="tx-fw" aria-label="Lọc theo ví"><option value="">Mọi ví</option>' + d.wallets.map(function (w) { return '<option value="' + w.id + '"' + (+q.wallet === w.id ? ' selected' : '') + '>' + esc(w.name) + '</option>'; }).join('') + '</select>';
    var csel = '<select class="select sm" data-change="tx-fc" aria-label="Lọc theo hạng mục"><option value="">Mọi hạng mục</option>' + ['expense', 'income'].map(function (k) {
      return '<optgroup label="' + (k === 'expense' ? 'Chi' : 'Thu') + '">' + d.cats.filter(function (c) { return c.kind === k; }).map(function (c) { return '<option value="' + c.id + '"' + (+q.category === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</optgroup>';
    }).join('') + '</select>';
    var range = q.from || q.to;
    var picker = range ? '<div class="period"><span class="lbl">' + (q.from ? U.dmy(q.from) : '…') + ' – ' + (q.to ? U.dmy(q.to) : '…') + '</span><button class="btn ghost icon sm round" data-act="tx-month-back" aria-label="Về theo tháng">' + ic('x', 14) + '</button></div>' : H.monthPicker(mk);
    return txTabs(tab) + '<div class="bar-row">' + picker + '<div class="chips">' + chips + '</div></div>' +
      '<div class="bar-row filters">' + wsel + csel + '<div class="search">' + ic('search', 16) + '<input class="input sm" type="search" data-input="tx-q" placeholder="Tìm ghi chú, hạng mục, ví" aria-label="Tìm giao dịch" value="' + esc(q.q || '') + '"></div>' +
      '<span id="tx-clear-control"' + (hasTxFilters(q) ? '' : ' hidden') + '><button class="btn ghost sm" data-act="tx-clear">' + ic('x', 14) + ' Xoá lọc</button></span><span class="grow"></span><span class="row" id="tx-export">' + txExport(CB.filterTx(d, q).length) + '</span></div>' +
      '<div id="tx-results">' + txResults(q) + '</div>';
  };
  A['tx-tab'] = function (el) { var v = el.getAttribute('data-v'); CB.go('/transactions', v === 'recurring' ? { tab: 'recurring' } : {}); };
  A['tx-type-f'] = function (el) { var v = el.getAttribute('data-v'); CB.setQuery({ type: v === 'all' ? null : v, page: null }); };
  I['tx-fw'] = function (el) { CB.setQuery({ wallet: el.value || null, page: null }); };
  I['tx-fc'] = function (el) { CB.setQuery({ category: el.value || null, page: null }); };
  I['tx-q'] = function (el) {
    CB.quietQuery({ q: el.value.trim() || null, page: null });
    var q = CB.route().q;
    document.getElementById('tx-results').innerHTML = txResults(q);
    document.getElementById('tx-export').innerHTML = txExport(CB.filterTx(CB.D(), q).length);
    document.getElementById('tx-clear-control').hidden = !hasTxFilters(q);
  };
  A['tx-clear'] = function () { CB.go('/transactions', {}); };
  A['tx-month-back'] = function () { CB.setQuery({ from: null, to: null, month: U.curMonth() }); };
  A['tx-page'] = function (el) { CB.setQuery({ page: +el.getAttribute('data-p') > 1 ? el.getAttribute('data-p') : null }); window.scrollTo(0, 0); };
  A['tx-csv'] = function () {
    var q = CB.route().q, d = CB.D(), list = CB.filterTx(d, q);
    if (!list.length) return;
    var TN = { income: 'Thu', expense: 'Chi', transfer: 'Chuyển ví', debt_in: 'Công nợ (nhận)', debt_out: 'Công nợ (chi)' };
    var rows = [['Ngày', 'Loại', 'Hạng mục', 'Ví', 'Đến ví', 'Số tiền', 'Ghi chú']];
    list.forEach(function (t) {
      var w = Q.wallet(d, t.wallet), w2 = t.toWallet ? Q.wallet(d, t.toWallet) : null;
      rows.push([U.dmy(t.date), TN[t.type], txLabel(d, t).name, w ? w.name : '', w2 ? w2.name : '', t.amount, t.note]);
    });
    var csv = '﻿' + rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n;]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    var name = 'giao-dich-' + ((q.from || q.to) ? (q.from || '') + '_' + (q.to || '') : (q.month || U.curMonth())) + '.csv';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    CB.toast('Đã xuất ' + list.length + ' giao dịch.');
  };

  /* ---------- tab Định kỳ ---------- */
  function recRow(d, r) {
    var c = Q.cat(d, r.cat), w = Q.wallet(d, r.wallet), to = r.toWallet ? Q.wallet(d, r.toWallet) : null, ended = Q.ended(r);
    var icon = r.type === 'transfer' ? CB.catIcon(null) : CB.catIcon(c);
    var nm = r.note || (c ? c.name : 'Chuyển ví');
    var next = ended ? 'Đã kết thúc' : r.paused ? 'Tạm dừng' : U.dmy(Q.next(r));
    var sign = r.type === 'income' ? '+' : r.type === 'expense' ? '−' : '';
    return '<div class="tr cols-rec click' + (r.paused || ended ? ' dim' : '') + '" role="button" tabindex="0" data-act="rc-open" data-id="' + r.id + '"><div class="cell-name">' + icon + '<div class="tx-lbl"><div class="nm">' + esc(nm) + '</div><div class="sub">' + Q.recDesc(r) + ' · ' + next + '</div></div></div>' +
      '<div class="cell-muted hm">' + Q.recDesc(r) + '</div><div class="cell-muted hm">' + next + '</div><div class="cell-muted hm">' + esc(w ? w.name : '') + (to ? ' → ' + esc(to.name) : '') + '</div>' +
      '<div class="amt ' + (r.type === 'income' ? 'pos' : r.type === 'expense' ? 'neg' : 'neu') + '">' + sign + U.money(r.amount) + '</div>' +
      '<div class="row"><button class="switch" role="switch" aria-checked="' + (!r.paused && !ended) + '" aria-label="Đang chạy: ' + esc(nm) + '" data-act="rc-toggle" data-id="' + r.id + '"' + (ended ? ' disabled' : '') + '></button><span class="tiny hm">' + (ended ? '' : r.paused ? 'Tạm dừng' : 'Đang chạy') + '</span></div></div>';
  }
  function recurringTab(d) {
    pageHead('Khoản lặp lại như lương, tiền nhà, cước điện thoại.', CB.pill('Thêm định kỳ', 'rc-new'));
    var act = d.rec.filter(function (r) { return !Q.ended(r); }), ended = d.rec.filter(Q.ended);
    var run = act.filter(function (r) { return !r.paused; }).length;
    var head = '<div class="tr th cols-rec"><span>Khoản</span><span class="hm">Lặp lại</span><span class="hm">Lần tới</span><span class="hm">Ví</span><span class="right">Số tiền</span><span class="hm">Đang chạy</span></div>';
    var h = txTabs('recurring');
    if (!d.rec.length) return h + '<div class="card">' + CB.emptyBox('repeat', 'Chưa có giao dịch định kỳ', 'Thêm khoản lặp lại như lương hay tiền nhà để app tự ghi đúng hạn.', '<button class="btn" data-act="rc-new">' + ic('plus', 16) + ' Thêm định kỳ</button>') + '</div>';
    h += '<div class="card flush"><div class="card-h"><div><h2>Giao dịch định kỳ</h2><p>' + run + ' đang chạy, ' + (act.length - run) + ' tạm dừng. App tự ghi khi bạn mở sổ.</p></div></div>' + head + act.map(function (r) { return recRow(d, r); }).join('') + '</div>';
    if (ended.length) h += '<details class="fold"><summary>' + ic('chevron-down', 16) + ' Đã kết thúc (' + ended.length + ')</summary><div class="card flush">' + head + ended.map(function (r) { return recRow(d, r); }).join('') + '</div></details>';
    return h;
  }
  A['rc-new'] = function () { S.rec(); };
  A['rc-open'] = function (el) { S.rec(+el.getAttribute('data-id')); };
  A['rc-toggle'] = function (el) {
    CB.leaveForced();
    var r = CB.S.rec.filter(function (x) { return x.id === +el.getAttribute('data-id'); })[0];
    if (r.paused) { r.paused = false; r.idx = Q.firstIdxFrom(r, U.today()); CB.toast('Đã bật lại. Các lần bị lỡ không ghi bù.'); }
    else { r.paused = true; CB.toast('Đã tạm dừng.'); }
    CB.commit();
  };

  /* =========================================================
     Ví (theo ảnh 07: hàng thẻ, bảng, donut)
     ========================================================= */
  CB.walletSort = 'balance';
  function walletRow(d, w) {
    var bal = Q.balance(d, w), kind = CB.WALLET_KINDS[w.kind];
    var items = [{ act: 'w-view', id: w.id, icon: 'arrow-left-right', label: 'Xem giao dịch' }, { act: 'w-edit', id: w.id, icon: 'pencil', label: 'Sửa' }, { act: 'w-hide', id: w.id, icon: w.archived ? 'eye' : 'eye-off', label: w.archived ? 'Hiện lại' : 'Ẩn ví' }, { act: 'w-del', id: w.id, icon: 'trash-2', label: 'Xoá', dng: true }];
    return '<div class="tr cols-wallet click' + (w.archived ? ' dim' : '') + '" role="button" tabindex="0" data-act="w-view" data-id="' + w.id + '"><span class="thumb ' + w.color + '"></span>' +
      '<div class="cell-name"><div class="tx-lbl"><div class="nm">' + esc(w.name) + '</div><div class="sub">' + kind[0] + '</div></div></div>' +
      '<div class="cell-muted hm">' + kind[0] + '</div><div class="amt ' + (bal < 0 ? 'neg' : '') + '">' + U.money(bal) + '</div><div class="cell-muted hm tn">' + Q.monthCount(d, w.id) + ' giao dịch</div>' + H.menu(items) + '</div>';
  }
  V.wallets = function () {
    var d = CB.D(), all = d.wallets.filter(function (w) { return w.kind !== 'goal'; }), act = all.filter(function (w) { return !w.archived; }), hid = all.filter(function (w) { return w.archived; });
    var tt = totals(d);
    pageHead('Tiền của bạn đang nằm ở đâu.', CB.pill('Thêm ví', 'w-new'));
    var sorted = act.slice().sort(function (a, b) { return CB.walletSort === 'name' ? a.name.localeCompare(b.name, 'vi') : Q.balance(d, b) - Q.balance(d, a); });
    var main = '<a class="wcard main" href="#/transactions"><div class="wc-name"><span>Tổng số dư</span></div><div class="wc-bal">' + U.money(tt.total) + '</div><div class="wc-ring">' + ic('wallet', 24) + '</div><div class="wc-foot"><div><div class="l">Ví đang dùng</div><div class="v tn">' + tt.count + '</div></div><div><div class="l">Trong đó ở mục tiêu</div><div class="v tn">' + U.money(tt.inGoals) + '</div></div></div></a>';
    var h = '<div class="wrow" id="w-row">' + main + act.map(function (w) { return walletCard(d, w, false); }).join('') + '</div>';
    var head = '<div class="tr th cols-wallet"><span></span><span>Tên</span><span class="hm">Loại</span><span class="right">Số dư</span><span class="hm">Giao dịch tháng này</span><span></span></div>';
    var pos = act.filter(function (w) { return Q.balance(d, w) > 0; }), tot = pos.reduce(function (a, w) { return a + Q.balance(d, w); }, 0), big = pos.slice().sort(function (a, b) { return Q.balance(d, b) - Q.balance(d, a); })[0];
    var donut = tot ? H.donut(pos.map(function (w) { return { value: Q.balance(d, w), cls: w.color, name: w.name }; }), tot, Math.round(Q.balance(d, big) / tot * 100) + '%', big.name, 'Tỷ trọng số dư theo ví') + H.legend(pos.map(function (w) { return { cls: w.color, name: w.name, amount: U.short(Q.balance(d, w)) }; })) : '<p class="muted">Chưa có ví nào có số dư dương.</p>';
    h += '<div class="grid g21 mt"><div class="card flush"><div class="card-h"><div><h2>Danh sách ví</h2><p>' + act.length + ' ví đang dùng, cập nhật hôm nay</p></div>' +
      '<select class="select pillsel" data-change="w-sort" aria-label="Sắp xếp"><option value="balance"' + (CB.walletSort === 'balance' ? ' selected' : '') + '>Số dư cao nhất</option><option value="name"' + (CB.walletSort === 'name' ? ' selected' : '') + '>Tên A–Z</option></select></div>' +
      head + sorted.map(function (w) { return walletRow(d, w); }).join('') + '</div>' +
      '<div class="card"><div class="card-h"><div><h2>Tỷ trọng số dư</h2><p>Mỗi ví chiếm bao nhiêu phần</p></div></div>' + donut + '</div></div>';
    if (hid.length) h += '<details class="fold"><summary>' + ic('chevron-down', 16) + ' Ví đã ẩn (' + hid.length + ')</summary><div class="card flush">' + head + hid.map(function (w) { return walletRow(d, w); }).join('') + '</div></details>';
    CB.afterRender = function () {
      var id = CB.walletFocus; CB.walletFocus = null;
      var el = id && document.querySelector('.wcard[data-wid="' + id + '"]'), row = document.getElementById('w-row');
      if (el && row) row.scrollTo({ left: Math.max(0, el.offsetLeft - 24), behavior: 'smooth' });
    };
    return h;
  };
  I['w-sort'] = function (el) { CB.walletSort = el.value; CB.render(true); };
  A['w-view'] = function (el) { CB.go('/transactions', { wallet: el.getAttribute('data-id') }); };
  A['w-edit'] = function (el) { S.wallet(+el.getAttribute('data-id')); };
  A['w-hide'] = function (el) {
    CB.leaveForced();
    var w = Q.wallet(CB.S, +el.getAttribute('data-id')); w.archived = !w.archived;
    CB.toast(w.archived ? 'Đã ẩn ví.' : 'Đã hiện lại ví.'); CB.commit();
  };
  A['w-del'] = function (el) {
    CB.leaveForced();
    var id = +el.getAttribute('data-id');
    if (Q.txCount(CB.S, id)) { CB.dialog({ title: 'Không xoá được ví', text: 'Ví đang có giao dịch, hãy ẩn ví thay vì xoá.' }); return; }
    CB.dialog({ title: 'Xoá ví này?', text: 'Ví chưa có giao dịch nào nên xoá không ảnh hưởng số liệu.', okLabel: 'Xoá', danger: true, onOk: function () {
      CB.S.wallets = CB.S.wallets.filter(function (w) { return w.id !== id; }); CB.toast('Đã xoá ví.'); CB.commit();
    } });
  };
})();
