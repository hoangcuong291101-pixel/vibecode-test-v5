/* Sổ thu chi - sketch: mục tiêu tiết kiệm (vòng tiến độ, sheet thêm/sửa, góp/rút, chi tiết, lưu trữ, xoá). */
(function () {
  'use strict';
  var CB = window.CB, U = CB.U, Q = CB.Q, S = CB.sheets, A = CB.actions, I = CB.inputs;

  function opt(v, label, sel) { return '<option value="' + U.esc(v) + '"' + (String(sel) === String(v) ? ' selected' : '') + '>' + U.esc(label) + '</option>'; }
  function field(label, inner, err, id) {
    return '<div class="field"><label' + (id ? ' for="' + id + '"' : '') + '>' + label + '</label>' + inner + (err ? '<span class="err-text" role="alert">' + err + '</span>' : '') + '</div>';
  }
  function focus(id) { setTimeout(function () { var e = document.getElementById(id); if (e) { e.focus(); if (e.select && e.type !== 'date') e.select(); } }, 30); }
  function keepScroll(fn) {
    var b = document.querySelector('#sheet-root .sheet-b'), y = b ? b.scrollTop : 0;
    fn();
    b = document.querySelector('#sheet-root .sheet-b'); if (b) b.scrollTop = y;
  }
  function lastWallet(d) {
    var a = Q.walletOptions(d);
    return (a.find(function (w) { return w.id === d.lastWallet; }) || a[0] || {}).id || '';
  }

  /* vòng tiến độ SVG: một vòng, track --color-line, phần đã có theo màu mục tiêu, nét tròn đầu */
  CB.ring = function (pct, color, small) {
    var R = 52, C = 2 * Math.PI * R, len = C * Math.max(0, Math.min(100, pct)) / 100;
    return '<div class="ring ' + color + (small ? ' sm' : '') + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true"><circle class="track" cx="60" cy="60" r="' + R + '"/>' +
      (len > 0 ? '<circle class="fg" cx="60" cy="60" r="' + R + '" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '"/>' : '') + '</svg><div class="mid">' + pct + '%</div></div>';
  };

  /* ---------- thêm / sửa mục tiêu ---------- */
  var G = null;
  S.goal = function (id) {
    CB.leaveForced();
    var d = CB.S, g = id ? Q.goal(d, id) : null;
    G = { id: id || null, name: g ? g.name : '', target: g ? U.num(g.target) : '', date: g ? g.date : '', color: g ? g.color : Q.nextColor(d), icon: g ? g.icon : 'piggy-bank', errs: {} };
    CB.sheet.open(goalHtml()); focus('g-name');
  };
  function goalPreview() {
    var d = CB.S, g = G.id ? Q.goal(d, G.id) : null, saved = g ? Q.goalSaved(d, g) : 0, tg = U.parseMoney(G.target), pct = tg > 0 ? Math.min(100, Math.floor(saved / tg * 100)) : 0;
    return '<div class="preview">' + CB.ring(pct, G.color, true) + '<div class="grow"><b id="g-pv">' + U.esc(G.name || 'Tên mục tiêu') + '</b><div class="tiny tn" id="g-pv-amt">' + U.num(saved) + ' / ' + U.money(tg > 0 ? tg : 0) + '</div></div><span class="cicon lg round ' + G.color + '">' + U.icon(G.icon, 22) + '</span></div>';
  }
  function goalHtml() {
    var E = G.errs, today = U.today();
    var chips = [['none', 'Không hạn', ''], ['6', '+6 tháng', U.addMonths(today, 6)], ['12', '+12 tháng', U.addMonths(today, 12)]].map(function (c) {
      return '<button type="button" class="chip" aria-pressed="' + (c[2] === G.date) + '" data-act="g-due" data-v="' + c[2] + '">' + c[1] + '</button>';
    }).join('');
    return CB.sheetHead(G.id ? 'Sửa mục tiêu' : 'Thêm mục tiêu') + '<div class="sheet-b">' + goalPreview() +
      field('Tên mục tiêu', '<input class="input' + (E.name ? ' err' : '') + '" id="g-name" maxlength="60" data-input="g-name" placeholder="Ví dụ: Mua xe máy" value="' + U.esc(G.name) + '">', E.name, 'g-name') +
      field('Số tiền cần', '<input class="input tn' + (E.target ? ' err' : '') + '" id="g-target" inputmode="decimal" data-money data-input="g-target" placeholder="Ví dụ: 30tr" value="' + U.esc(G.target) + '">', E.target, 'g-target') +
      '<div class="field"><label for="g-date">Hạn (tuỳ chọn)</label><div class="chips">' + chips + '</div><input class="input' + (E.date ? ' err' : '') + '" type="date" id="g-date" data-change="g-date" value="' + G.date + '">' + (E.date ? '<span class="err-text" role="alert">' + E.date + '</span>' : '') + '</div>' +
      '<div class="field"><span class="label">Màu</span>' + CB.swatches(CB.WCOLORS, G.color, 'g-color') + '</div>' +
      '<div class="field"><span class="label">Biểu tượng</span><div class="icon-grid">' + CB.GOAL_ICONS.map(function (n) {
        return '<button type="button" class="ib" title="' + n + '" aria-label="' + n + '" aria-pressed="' + (G.icon === n) + '" data-act="g-icon" data-v="' + n + '">' + U.icon(n, 20) + '</button>';
      }).join('') + '</div></div></div>' +
      '<div class="sheet-f"><button class="btn outline" data-act="sheet-close">Huỷ</button><button class="btn" data-act="g-save">Lưu</button></div>';
  }
  function gRe() { keepScroll(function () { CB.sheet.set(goalHtml()); }); }
  function gLive() {
    var n = document.getElementById('g-pv'), a = document.getElementById('g-pv-amt');
    if (n) n.textContent = G.name || 'Tên mục tiêu';
    if (a) { var tg = U.parseMoney(G.target), g = G.id ? Q.goal(CB.S, G.id) : null; a.textContent = U.num(g ? Q.goalSaved(CB.S, g) : 0) + ' / ' + U.money(tg > 0 ? tg : 0); }
  }
  I['g-name'] = function (el) { G.name = el.value; gLive(); };
  I['g-target'] = function (el) { G.target = el.value; gLive(); };
  I['g-date'] = function (el) { G.date = el.value; delete G.errs.date; gRe(); };
  A['g-due'] = function (el) { G.date = el.getAttribute('data-v'); delete G.errs.date; gRe(); };
  A['g-color'] = function (el) { G.color = el.getAttribute('data-v'); gRe(); };
  A['g-icon'] = function (el) { G.icon = el.getAttribute('data-v'); gRe(); };
  A['g-save'] = function () {
    var d = CB.S, E = {}, name = G.name.trim(), tg = U.parseMoney(G.target);
    if (!name) E.name = 'Nhập tên mục tiêu.';
    else if (d.wallets.some(function (w) { return (!G.id || w.id !== Q.goal(d, G.id).wallet) && U.norm(w.name) === U.norm(name); })) E.name = 'Đã có mục tiêu hoặc ví tên này.';
    if (tg === null || isNaN(tg) || tg <= 0) E.target = 'Nhập số tiền cần lớn hơn 0.';
    if (G.date && G.date <= U.today()) E.date = 'Hạn phải sau hôm nay.';
    if (Object.keys(E).length) { G.errs = E; gRe(); return; }
    if (G.id) {
      var g = Q.goal(d, G.id), w = Q.wallet(d, g.wallet);
      g.name = name; g.target = tg; g.date = G.date; g.color = G.color; g.icon = G.icon; w.name = name; w.color = G.color;
      var saved = Q.goalSaved(d, g);
      if (saved >= tg && !g.achievedAt) g.achievedAt = U.today(); else if (saved < tg) g.achievedAt = '';
      CB.toast('Đã lưu thay đổi.');
    } else {
      var wid = CB.nid();
      d.wallets.push({ id: wid, name: name, kind: 'goal', color: G.color, opening: 0, archived: false });
      d.goals.push({ id: CB.nid(), wallet: wid, name: name, target: tg, date: G.date, color: G.color, icon: G.icon, achievedAt: '', celebrated: false, archived: false });
      CB.toast('Đã thêm mục tiêu.');
    }
    CB.sheet.close(true); CB.commit();
  };

  /* ---------- góp / rút ---------- */
  var M = null;
  S.goalMove = function (id, mode) {
    CB.leaveForced();
    M = { id: id, mode: mode, amount: '', wallet: lastWallet(CB.S), date: U.today(), errs: {} };
    CB.sheet.open(moveHtml()); focus('m-amount');
  };
  function moveHtml() {
    var d = CB.S, g = Q.goal(d, M.id), info = Q.goalInfo(d, g), add = M.mode === 'add', E = M.errs;
    return CB.sheetHead((add ? 'Góp vào ' : 'Rút từ ') + U.esc(g.name)) + '<div class="sheet-b">' +
      '<div class="preview">' + CB.ring(info.pct, g.color, true) + '<div class="grow"><b class="tn">' + U.money(info.saved) + '</b><div class="tiny tn">Cần ' + U.money(g.target) + '</div></div></div>' +
      field('Số tiền', '<input class="input tn' + (E.amount ? ' err' : '') + '" id="m-amount" inputmode="decimal" data-money data-input="m-amount" placeholder="0" value="' + U.esc(M.amount) + '">' + (add ? '' : '<div class="chips"><button type="button" class="chip" data-act="m-all">Rút hết</button></div>'), E.amount, 'm-amount') +
      field(add ? 'Từ ví' : 'Về ví', '<select class="select' + (E.wallet ? ' err' : '') + '" id="m-wallet" data-change="m-wallet"><option value="">Chọn ví</option>' + Q.walletOptions(d).map(function (w) { return opt(w.id, w.name, M.wallet); }).join('') + '</select><span class="warn-text" id="m-warn" role="status"></span>', E.wallet, 'm-wallet') +
      field('Ngày', '<input class="input' + (E.date ? ' err' : '') + '" type="date" id="m-date" data-change="m-date" value="' + M.date + '">', E.date, 'm-date') +
      '</div><div class="sheet-f"><button class="btn outline" data-act="sheet-close">Huỷ</button><button class="btn" data-act="m-save">Lưu</button></div>';
  }
  function mWarn() {
    var el = document.getElementById('m-warn'); if (!el) return;
    var d = CB.S, a = U.parseMoney(M.amount), w = Q.wallet(d, M.wallet);
    el.textContent = M.mode === 'add' && w && a > 0 && Q.balance(d, w) - a < 0 ? 'Số dư ' + w.name + ' sẽ âm.' : '';
  }
  I['m-amount'] = function (el) { M.amount = el.value; mWarn(); };
  I['m-wallet'] = function (el) { M.wallet = el.value ? +el.value : ''; mWarn(); };
  I['m-date'] = function (el) { M.date = el.value; };
  A['m-all'] = function () { var g = Q.goal(CB.S, M.id); M.amount = U.num(Q.goalSaved(CB.S, g)); keepScroll(function () { CB.sheet.set(moveHtml()); }); mWarn(); };
  A['m-save'] = function () {
    var d = CB.S, g = Q.goal(d, M.id), saved = Q.goalSaved(d, g), E = {}, a = U.parseMoney(M.amount), add = M.mode === 'add';
    if (a === null || isNaN(a) || a <= 0) E.amount = 'Nhập số tiền lớn hơn 0.';
    else if (!add && a > saved) E.amount = 'Mục tiêu chỉ còn ' + U.money(saved) + '.';
    if (!Q.walletOptions(d).some(function (w) { return w.id === M.wallet; })) E.wallet = 'Chọn ví đang dùng.';
    if (!M.date) E.date = 'Chọn ngày.';
    if (Object.keys(E).length) { M.errs = E; keepScroll(function () { CB.sheet.set(moveHtml()); }); mWarn(); return; }
    d.tx.push({ id: CB.nid(), type: 'transfer', amount: a, wallet: add ? M.wallet : g.wallet, toWallet: add ? g.wallet : M.wallet, cat: null, debt: null, date: M.date, note: '', rec: null });
    d.lastWallet = M.wallet;
    CB.toast((add ? 'Đã góp ' : 'Đã rút ') + U.money(a) + '.');
    var now = Q.goalSaved(d, g);
    if (now >= g.target) {
      if (!g.achievedAt) g.achievedAt = U.today();
      if (!g.celebrated) { g.celebrated = true; CB.toast('Chúc mừng, bạn đã đạt mục tiêu ' + g.name + '.'); }
    } else g.achievedAt = '';
    CB.sheet.close(true); CB.commit();
  };

  /* ---------- chi tiết ---------- */
  S.goalDetail = function (id) {
    CB.leaveForced();
    CB.sheet.open(detailHtml(id));
  };
  function detailHtml(id) {
    var d = CB.S, g = Q.goal(d, id), info = Q.goalInfo(d, g);
    var badge = info.done ? U.badge('Đã đạt', 'ok') : info.over ? U.badge('Quá hạn', 'bad') : '';
    var rows = Q.goalTx(d, g).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id; }).map(function (t) {
      var inn = t.toWallet === g.wallet, other = Q.wallet(d, inn ? t.wallet : t.toWallet);
      return '<div class="hist-row"><div class="grow"><b>' + (inn ? 'Góp tiền' : 'Rút tiền') + '</b><div class="sub">' + U.dmy(t.date) + (other ? ' · ' + U.esc(other.name) : '') + '</div></div><b class="tn ' + (inn ? 'pos' : 'neg') + '">' + (inn ? '+' : '−') + U.money(t.amount) + '</b></div>';
    }).join('') || '<p class="muted">Chưa có lần góp nào.</p>';
    return CB.sheetHead(U.esc(g.name) + ' ' + badge) + '<div class="sheet-b">' +
      '<div class="preview">' + CB.ring(info.pct, g.color, false) + '<div class="grow"><div class="kv-l tiny">Đã có</div><b class="tn">' + U.money(info.saved) + '</b><div class="tiny tn">Cần ' + U.money(g.target) + '</div><div class="tiny">' + goalHint(g, info) + '</div></div></div>' +
      '<h3 class="hist-h">Lịch sử góp và rút</h3>' + rows + '</div>' +
      '<div class="sheet-f"><button class="btn outline" data-act="g-edit" data-id="' + g.id + '">' + U.icon('pencil', 16) + ' Sửa</button><span class="sp"></span><button class="btn outline" data-act="g-sub" data-id="' + g.id + '"' + (info.saved > 0 ? '' : ' disabled') + '>Rút tiền</button><button class="btn" data-act="g-add" data-id="' + g.id + '">Góp tiền</button></div>';
  }
  function goalHint(g, info) {
    if (info.done) return 'Đã đạt mục tiêu.';
    if (info.over) return 'Còn thiếu ' + U.money(info.missing) + '.';
    if (info.need) return 'Cần góp ' + U.money(info.need) + ' mỗi tháng.';
    return 'Chưa đặt hạn.';
  }
  CB.goalHint = goalHint;

  /* ---------- hành động từ thẻ và menu ---------- */
  function gid(el) { return +el.getAttribute('data-id'); }
  A['g-new'] = function () { S.goal(); };
  A['g-open'] = function (el) { S.goalDetail(gid(el)); };
  A['g-edit'] = function (el) { CB.sheet.close(true); S.goal(gid(el)); };
  A['g-add'] = function (el) { CB.sheet.close(true); S.goalMove(gid(el), 'add'); };
  A['g-sub'] = function (el) {
    var g = Q.goal(CB.S, gid(el));
    if (Q.goalSaved(CB.S, g) <= 0) { CB.dialog({ title: 'Chưa có tiền để rút', text: 'Mục tiêu này chưa có tiền để rút.' }); return; }
    CB.sheet.close(true); S.goalMove(gid(el), 'sub');
  };
  A['g-archive'] = function (el) {
    CB.leaveForced();
    var g = Q.goal(CB.S, gid(el));
    if (Q.goalSaved(CB.S, g) !== 0) { CB.dialog({ title: 'Chưa lưu trữ được', text: 'Hãy rút hết tiền về ví khác trước khi lưu trữ mục tiêu.' }); return; }
    g.archived = true; Q.wallet(CB.S, g.wallet).archived = true;
    CB.toast('Đã lưu trữ mục tiêu.'); CB.commit();
  };
  A['g-restore'] = function (el) {
    CB.leaveForced();
    var g = Q.goal(CB.S, gid(el)); g.archived = false; Q.wallet(CB.S, g.wallet).archived = false;
    CB.toast('Đã khôi phục mục tiêu.'); CB.commit();
  };
  A['g-del'] = function (el) {
    CB.leaveForced();
    var id = gid(el), g = Q.goal(CB.S, id);
    if (Q.goalTx(CB.S, g).length) { CB.dialog({ title: 'Không xoá được mục tiêu', text: 'Mục tiêu đã có lịch sử góp, hãy lưu trữ thay vì xoá.' }); return; }
    CB.dialog({ title: 'Xoá mục tiêu này?', text: 'Mục tiêu chưa có lần góp nào nên xoá không ảnh hưởng số dư.', okLabel: 'Xoá', danger: true, onOk: function () {
      CB.S.goals = CB.S.goals.filter(function (x) { return x.id !== id; });
      CB.S.wallets = CB.S.wallets.filter(function (w) { return w.id !== g.wallet; });
      CB.toast('Đã xoá mục tiêu.'); CB.commit();
    } });
  };
})();
