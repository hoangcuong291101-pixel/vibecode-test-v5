/* Sổ thu chi - sketch: các sheet (giao dịch dùng chung, ví, hạng mục, ngân sách, công nợ). */
(function () {
  'use strict';
  var CB = window.CB, U = CB.U, Q = CB.Q, S = CB.sheets, A = CB.actions, I = CB.inputs;

  CB.leaveForced = function () {
    if (CB.forced !== 'normal') { CB.forced = 'normal'; var s = document.getElementById('sk-state'); if (s) s.value = 'normal'; CB.render(); }
  };
  function opt(v, label, sel) { return '<option value="' + U.esc(v) + '"' + (String(sel) === String(v) ? ' selected' : '') + '>' + U.esc(label) + '</option>'; }
  function field(label, inner, err, id) {
    return '<div class="field"><label' + (id ? ' for="' + id + '"' : '') + '>' + label + '</label>' + inner + (err ? '<span class="err-text" role="alert">' + err + '</span>' : '') + '</div>';
  }
  CB.catIcon = function (cat, size) {
    return '<span class="cicon ' + (size || '') + ' ' + (cat ? cat.color : 'neutral') + '">' + U.icon(cat ? cat.icon : 'arrow-left-right', size === 'lg' ? 22 : size === 'sm' ? 15 : 18) + '</span>';
  };
  function focus(id) { setTimeout(function () { var e = document.getElementById(id); if (e) { e.focus(); if (e.select && e.type !== 'date') e.select(); } }, 30); }
  function keepScroll(fn) {
    var b = document.querySelector('#sheet-root .sheet-b'), y = b ? b.scrollTop : 0;
    fn();
    b = document.querySelector('#sheet-root .sheet-b'); if (b) b.scrollTop = y;
  }
  function activeLastWallet(d) {
    var active = Q.walletOptions(d);
    return (active.find(function (w) { return w.id === d.lastWallet; }) || active[0] || {}).id || '';
  }

  /* =========================================================
     Sheet giao dịch (Chi / Thu / Chuyển ví), dùng ở mọi màn.
     Cùng một biểu mẫu dùng cho "Thêm / sửa định kỳ" (T.mode = 'rec').
     ========================================================= */
  var T = null;
  S.tx = function (o) {
    CB.leaveForced();
    o = o || {};
    var d = CB.S, t = o.id ? d.tx.filter(function (x) { return x.id === o.id; })[0] : null;
    if (t && (t.type === 'debt_in' || t.type === 'debt_out')) { CB.go('/debts', { open: t.debt }); return; }
    var def = activeLastWallet(d);
    T = t ? { mode: 'tx', id: t.id, type: t.type, amount: U.num(t.amount), wallet: t.wallet, to: t.toWallet, cat: t.cat, date: t.date, note: t.note, freq: 'none', rec: t.rec, endMode: 'none', end: '', errs: {} }
      : { mode: 'tx', id: null, type: o.type || 'expense', amount: '', wallet: def, to: null, cat: null, date: U.today(), note: '', freq: 'none', rec: null, endMode: 'none', end: '', errs: {} };
    if (T.type === 'transfer') fixTo();
    CB.sheet.open(txHtml());
    focus('tx-amount');
  };
  S.rec = function (id) {
    CB.leaveForced();
    var d = CB.S, r = id ? d.rec.filter(function (x) { return x.id === id; })[0] : null;
    T = r ? { mode: 'rec', id: r.id, type: r.type, amount: U.num(r.amount), wallet: r.wallet, to: r.toWallet, cat: r.cat, date: r.start, note: r.note, freq: r.freq, rec: null, endMode: r.end ? 'date' : 'none', end: r.end || '', errs: {} }
      : { mode: 'rec', id: null, type: 'expense', amount: '', wallet: activeLastWallet(d), to: null, cat: null, date: U.today(), note: '', freq: 'monthly', rec: null, endMode: 'none', end: '', errs: {} };
    if (T.type === 'transfer') fixTo();
    CB.sheet.open(txHtml());
    focus('tx-amount');
  };
  function fixTo() {
    if (T.to && T.to !== T.wallet) return;
    var other = Q.walletOptions(CB.S).filter(function (w) { return w.id !== T.wallet; })[0];
    T.to = other ? other.id : null;
  }
  function walletSel(id, cur, key, errKey, withGoals) {
    var d = CB.S, list = Q.walletOptions(d, cur), goals = withGoals ? Q.goalOptions(d) : [];
    if (withGoals && cur && Q.wallet(d, cur) && Q.wallet(d, cur).kind === 'goal' && goals.indexOf(Q.wallet(d, cur)) < 0) goals.push(Q.wallet(d, cur));
    return '<select class="select' + (T.errs[errKey] ? ' err' : '') + '" id="' + id + '" data-change="' + key + '"><option value="">Chọn ví</option>' +
      list.map(function (w) { return opt(w.id, w.name + (w.archived ? ' (đã ẩn)' : ''), cur); }).join('') +
      (goals.length ? '<optgroup label="Mục tiêu">' + goals.map(function (w) { return opt(w.id, w.name, cur); }).join('') + '</optgroup>' : '') + '</select>';
  }
  function repeatHint() {
    var d = U.dmy(T.date || U.today());
    if (T.freq === 'daily') return 'Ghi tự động mỗi ngày, bắt đầu ' + d + '.';
    if (T.freq === 'weekly') return 'Ghi tự động mỗi ' + U.WD[U.parse(T.date || U.today()).getDay()] + ' hằng tuần, bắt đầu ' + d + '.';
    return 'Ghi tự động ngày ' + (+(T.date || U.today()).slice(8)) + ' hằng tháng, bắt đầu ' + d + '.';
  }
  function txHtml() {
    var d = CB.S, E = T.errs, edit = !!T.id, tr = T.type === 'transfer', rec = T.mode === 'rec';
    var tabs = [['expense', 'Chi', 'arrow-up-right'], ['income', 'Thu', 'arrow-down-left'], ['transfer', 'Chuyển ví', 'arrow-left-right']].map(function (x) {
      return '<button type="button" role="tab" class="t-' + x[0] + '" aria-selected="' + (T.type === x[0]) + '" data-act="tx-type" data-type="' + x[0] + '">' + U.icon(x[2], 16) + x[1] + '</button>';
    }).join('');
    var sign = T.type === 'expense' ? '−' : T.type === 'income' ? '+' : '';
    var h = CB.sheetHead(rec ? (edit ? 'Sửa định kỳ' : 'Thêm định kỳ') : (edit ? 'Sửa giao dịch' : 'Thêm giao dịch'));
    h += '<div class="sheet-b"><div class="tabs full" role="tablist">' + tabs + '</div>';
    h += '<div class="amount-box t-' + T.type + '"><span class="sign" id="tx-sign">' + sign + '</span><input id="tx-amount" inputmode="decimal" autocomplete="off" placeholder="0" data-money data-input="tx-amount" aria-label="Số tiền" value="' + U.esc(T.amount) + '"><span class="cur">đ</span></div>';
    h += '<div class="amount-err">' + CB.fieldErr(E, 'amount') + '<span class="hint">Gõ nhanh: 45k, 1,5tr, 2000000.</span></div>';
    if (tr) {
      h += field('Từ ví', walletSel('tx-wallet', T.wallet, 'tx-wallet', 'wallet', true), E.wallet, 'tx-wallet');
      h += field('Đến ví', walletSel('tx-to', T.to, 'tx-to', 'to', true), E.to, 'tx-to');
    } else {
      h += field('Ví', walletSel('tx-wallet', T.wallet, 'tx-wallet', 'wallet', false), E.wallet, 'tx-wallet');
      var cats = d.cats.filter(function (c) { return c.kind === T.type && (!c.archived || c.id === T.cat); });
      h += '<div class="field"><span class="label">Hạng mục</span><div class="cat-grid">' + cats.map(function (c) {
        return '<button type="button" class="cat-btn" aria-pressed="' + (T.cat === c.id) + '" data-act="tx-cat" data-id="' + c.id + '">' + CB.catIcon(c) + '<span>' + U.esc(c.name) + '</span></button>';
      }).join('') + '</div>' + (E.cat ? '<span class="err-text" role="alert">' + E.cat + '</span>' : '') + '</div>';
    }
    var today = U.today();
    h += '<div class="field"><label for="tx-date">' + (rec ? 'Bắt đầu từ' : 'Ngày') + '</label>' + (rec ? '' : '<div class="chips"><button type="button" class="chip" aria-pressed="' + (T.date === today) + '" data-act="tx-day" data-off="0">Hôm nay</button><button type="button" class="chip" aria-pressed="' + (T.date === U.addDays(today, -1)) + '" data-act="tx-day" data-off="-1">Hôm qua</button></div>') +
      '<input class="input' + (E.date ? ' err' : '') + '" type="date" id="tx-date" data-change="tx-date" value="' + T.date + '">' + (E.date ? '<span class="err-text" role="alert">' + E.date + '</span>' : '') + '</div>';
    h += field('Ghi chú', '<input class="input' + (E.note ? ' err' : '') + '" id="tx-note" maxlength="200" data-input="tx-note" placeholder="Ví dụ: Phở bò" value="' + U.esc(T.note) + '">', E.note, 'tx-note');
    if (rec || !edit) {
      var fo = (rec ? [] : [['none', 'Không lặp']]).concat([['daily', 'Hằng ngày'], ['weekly', 'Hằng tuần'], ['monthly', 'Hằng tháng']]);
      h += '<div class="field"><label for="tx-freq">Lặp lại</label><select class="select" id="tx-freq" data-change="tx-freq">' + fo.map(function (f) { return opt(f[0], f[1], T.freq); }).join('') + '</select>' +
        (T.freq !== 'none' ? '<span class="hint" id="tx-freq-hint">' + repeatHint() + '</span>' : '') + '</div>';
    } else if (T.rec) {
      h += '<p class="hint">' + U.icon('repeat', 14) + ' Giao dịch này được ghi tự động từ định kỳ.</p>';
    }
    if (rec) {
      h += '<div class="field"><span class="label">Kết thúc</span><div class="chips"><button type="button" class="chip" aria-pressed="' + (T.endMode === 'none') + '" data-act="tx-end" data-v="none">Không kết thúc</button><button type="button" class="chip" aria-pressed="' + (T.endMode === 'date') + '" data-act="tx-end" data-v="date">Đến ngày</button></div>' +
        (T.endMode === 'date' ? '<input class="input' + (E.end ? ' err' : '') + '" type="date" id="tx-end" aria-label="Ngày kết thúc" data-change="tx-enddate" value="' + T.end + '">' : '') + (E.end ? '<span class="err-text" role="alert">' + E.end + '</span>' : '') + '</div>';
    }
    h += '</div><div class="sheet-f">' + (edit ? '<button class="btn danger" data-act="tx-delete">' + U.icon('trash-2', 16) + ' Xoá</button><span class="sp"></span>' : '') +
      '<button class="btn outline" data-act="sheet-close">Huỷ</button>' +
      (edit || rec || T.freq !== 'none' ? '' : '<button class="btn outline" data-act="tx-save-more">Lưu và thêm tiếp</button>') +
      '<button class="btn" data-act="tx-save">Lưu</button></div>';
    return h;
  }
  function rr() { keepScroll(function () { CB.sheet.set(txHtml()); }); }
  A['tx-type'] = function (el) {
    T.type = el.getAttribute('data-type'); T.cat = null; T.errs = {};
    if (T.type === 'transfer') fixTo();
    rr(); focus('tx-amount');
  };
  A['tx-cat'] = function (el) { T.cat = +el.getAttribute('data-id'); delete T.errs.cat; rr(); };
  A['tx-day'] = function (el) { T.date = U.addDays(U.today(), +el.getAttribute('data-off')); delete T.errs.date; rr(); };
  A['tx-end'] = function (el) { T.endMode = el.getAttribute('data-v'); if (T.endMode === 'none') { T.end = ''; delete T.errs.end; } rr(); };
  I['tx-amount'] = function (el) { T.amount = el.value; };
  I['tx-note'] = function (el) { T.note = el.value; };
  I['tx-date'] = function (el) { T.date = el.value; delete T.errs.date; rr(); };
  I['tx-enddate'] = function (el) { T.end = el.value; delete T.errs.end; };
  I['tx-freq'] = function (el) { T.freq = el.value; rr(); };
  I['tx-wallet'] = function (el) { T.wallet = el.value ? +el.value : null; delete T.errs.wallet; delete T.errs.to; rr(); };
  I['tx-to'] = function (el) { T.to = el.value ? +el.value : null; delete T.errs.to; rr(); };
  function validateTx() {
    var E = {}, a = U.parseMoney(T.amount);
    if (a === null || isNaN(a) || a <= 0) E.amount = 'Nhập số tiền lớn hơn 0.';
    else if (a > 999999999999) E.amount = 'Số tiền quá lớn.';
    if (!T.wallet) E.wallet = T.type === 'transfer' ? 'Chọn ví chuyển.' : 'Chọn ví.';
    if (T.type === 'transfer') {
      if (!T.to) E.to = 'Chọn ví nhận.';
      else if (T.to === T.wallet) E.to = 'Ví nhận phải khác ví chuyển.';
    } else if (!T.cat) E.cat = 'Chọn hạng mục.';
    if (!T.date) E.date = T.mode === 'rec' ? 'Chọn ngày bắt đầu.' : 'Chọn ngày.';
    else if (T.date > U.addDays(U.today(), 365)) E.date = 'Ngày không được quá 1 năm sau hôm nay.';
    if (T.note.length > 200) E.note = 'Ghi chú tối đa 200 ký tự.';
    if (T.mode === 'rec' && T.endMode === 'date') {
      if (!T.end) E.end = 'Chọn ngày kết thúc.';
      else if (T.date && T.end < T.date) E.end = 'Ngày kết thúc phải sau ngày bắt đầu.';
    }
    return E;
  }
  function saveTx(again) {
    T.errs = validateTx();
    if (Object.keys(T.errs).length) { rr(); var f = document.querySelector('.err-text'); if (f) f.scrollIntoView({ block: 'center' }); return; }
    var d = CB.S, tr = T.type === 'transfer', amount = U.parseMoney(T.amount), id;
    var rec = { type: T.type, amount: amount, wallet: T.wallet, toWallet: tr ? T.to : null, cat: tr ? null : T.cat, debt: null, date: T.date, note: T.note.trim() };
    d.lastWallet = T.wallet;
    if (T.mode === 'rec' || (!T.id && T.freq !== 'none')) {
      var rule = { type: T.type, amount: amount, wallet: T.wallet, toWallet: tr ? T.to : null, cat: tr ? null : T.cat, note: T.note.trim(), freq: T.freq, start: T.date, end: T.mode === 'rec' && T.endMode === 'date' ? T.end : '' };
      if (T.id) {
        var cur = d.rec.filter(function (x) { return x.id === T.id; })[0], moved = cur.start !== rule.start || cur.freq !== rule.freq;
        Object.keys(rule).forEach(function (k) { cur[k] = rule[k]; });
        if (moved) cur.idx = Q.firstIdxFrom(cur, U.today());
        CB.toast('Đã lưu thay đổi. Giao dịch đã ghi trước đó giữ nguyên.');
      } else {
        rule.id = CB.nid(); rule.idx = 0; rule.paused = false; d.rec.push(rule);
        var n = CB.runRecurring(d);
        CB.toast('Đã tạo giao dịch định kỳ.');
        if (n) { var last = d.tx[d.tx.length - 1]; CB.flashId = last && last.rec === rule.id ? last.id : null; }
      }
      CB.sheet.close(true); CB.commit(); return;
    }
    if (T.id) {
      var c2 = d.tx.filter(function (x) { return x.id === T.id; })[0];
      Object.keys(rec).forEach(function (k) { c2[k] = rec[k]; });
      id = T.id; CB.toast('Đã lưu thay đổi.');
    } else {
      rec.id = CB.nid(); rec.rec = null; d.tx.push(rec); id = rec.id; CB.toast('Đã thêm giao dịch.');
    }
    CB.flashId = id;
    if (again && !T.id) {
      T.amount = ''; T.cat = null; T.note = ''; T.errs = {};
      CB.commit(true); rr(); focus('tx-amount');
    } else { CB.sheet.close(true); CB.commit(); }
  }
  A['tx-save'] = function () { saveTx(false); };
  A['tx-save-more'] = function () { saveTx(true); };
  A['tx-delete'] = function () {
    var id = T.id;
    if (T.mode === 'rec') {
      CB.dialog({ title: 'Xoá định kỳ này?', text: 'Các giao dịch đã ghi vẫn được giữ.', okLabel: 'Xoá', danger: true, onOk: function () {
        CB.S.rec = CB.S.rec.filter(function (x) { return x.id !== id; });
        CB.S.tx.forEach(function (t) { if (t.rec === id) t.rec = null; });
        CB.sheet.close(true); CB.toast('Đã xoá định kỳ.'); CB.commit();
      } });
      return;
    }
    CB.dialog({ title: 'Xoá giao dịch này?', text: 'Số dư ví sẽ được tính lại.', okLabel: 'Xoá', danger: true, onOk: function () {
      CB.S.tx = CB.S.tx.filter(function (x) { return x.id !== id; });
      CB.sheet.close(true); CB.toast('Đã xoá giao dịch.'); CB.commit();
    } });
  };

  /* =========================================================
     Sheet ví (có chọn màu thẻ và xem trước)
     ========================================================= */
  var W = null;
  S.wallet = function (id) {
    CB.leaveForced();
    var w = id ? Q.wallet(CB.S, id) : null;
    W = { id: id || null, name: w ? w.name : '', kind: w ? w.kind : 'cash', color: w ? w.color : Q.nextColor(CB.S), opening: w ? U.num(w.opening) : '', errs: {} };
    CB.sheet.open(walletHtml()); focus('w-name');
  };
  function walletPreview() {
    var d = CB.S, op = W.opening.trim() === '' ? 0 : U.parseMoney(W.opening), cur = isNaN(op) || op === null ? 0 : op;
    if (W.id) { var w = Q.wallet(d, W.id); cur += Q.balance(d, w) - w.opening; }
    return '<div class="preview"><div class="wcard ' + W.color + '"><div class="wc-name"><span id="pv-name" class="ell">' + U.esc(W.name || 'Tên ví') + '</span></div><div class="wc-bal" id="pv-bal">' + U.money(cur) + '</div>' +
      '<div class="wc-ring">' + U.icon(CB.WALLET_KINDS[W.kind][1], 24) + '</div><div class="wc-foot"><div><div class="l">Loại</div><div class="v">' + CB.WALLET_KINDS[W.kind][0] + '</div></div></div></div></div>';
  }
  CB.swatches = function (list, cur, act) {
    return '<div class="swatches">' + list.map(function (c) {
      return '<button type="button" class="sw ' + c + '" aria-label="Màu ' + (CB.WCOLOR_NAMES[c] || c.slice(1)) + '" aria-pressed="' + (cur === c) + '" data-act="' + act + '" data-v="' + c + '">' + (cur === c ? U.icon('check', 16) : '') + '</button>';
    }).join('') + '</div>';
  };
  function walletHtml() {
    var E = W.errs, kinds = ['cash', 'bank', 'ewallet', 'other'];
    return CB.sheetHead(W.id ? 'Sửa ví' : 'Thêm ví') + '<div class="sheet-b">' + walletPreview() +
      field('Tên ví', '<input class="input' + (E.name ? ' err' : '') + '" id="w-name" maxlength="60" data-input="w-name" placeholder="Ví dụ: Vietcombank" value="' + U.esc(W.name) + '">', E.name, 'w-name') +
      field('Loại', '<select class="select" id="w-kind" data-change="w-kind">' + kinds.map(function (k) { return opt(k, CB.WALLET_KINDS[k][0], W.kind); }).join('') + '</select>', '', 'w-kind') +
      field('Số dư ban đầu', '<input class="input tn' + (E.opening ? ' err' : '') + '" id="w-open" inputmode="decimal" data-money data-neg data-input="w-open" placeholder="0" value="' + U.esc(W.opening) + '">', E.opening, 'w-open') +
      '<div class="field"><span class="label">Màu thẻ</span>' + CB.swatches(CB.WCOLORS, W.color, 'w-color') + '</div>' +
      '<p class="hint">Số dư hiện tại = số dư ban đầu + thu − chi ± chuyển ví. Ví được phép âm (thẻ tín dụng, thấu chi).</p></div>' +
      '<div class="sheet-f"><button class="btn outline" data-act="sheet-close">Huỷ</button><button class="btn" data-act="w-save">Lưu</button></div>';
  }
  function updPreview() {
    var n = document.getElementById('pv-name'), b = document.getElementById('pv-bal');
    if (n) n.textContent = W.name || 'Tên ví';
    if (b) { var tmp = W.opening; b.textContent = walletPreview().match(/id="pv-bal">([^<]*)</)[1]; void tmp; }
  }
  I['w-name'] = function (el) { W.name = el.value; updPreview(); };
  I['w-kind'] = function (el) { W.kind = el.value; keepScroll(function () { CB.sheet.set(walletHtml()); }); };
  I['w-open'] = function (el) { W.opening = el.value; updPreview(); };
  A['w-color'] = function (el) { W.color = el.getAttribute('data-v'); keepScroll(function () { CB.sheet.set(walletHtml()); }); };
  A['w-save'] = function () {
    var E = {}, d = CB.S, name = W.name.trim(), op = W.opening.trim() === '' ? 0 : U.parseMoney(W.opening);
    if (!name) E.name = 'Nhập tên ví.';
    else if (d.wallets.some(function (w) { return w.id !== W.id && U.norm(w.name) === U.norm(name); })) E.name = 'Đã có ví tên này.';
    if (isNaN(op) || op === null) E.opening = 'Số dư ban đầu không hợp lệ.';
    if (Object.keys(E).length) { W.errs = E; keepScroll(function () { CB.sheet.set(walletHtml()); }); return; }
    if (W.id) { var w = Q.wallet(d, W.id); w.name = name; w.kind = W.kind; w.opening = op; w.color = W.color; CB.toast('Đã lưu thay đổi.'); CB.walletFocus = W.id; }
    else { var nid = CB.nid(); d.wallets.push({ id: nid, name: name, kind: W.kind, color: W.color, opening: op, archived: false }); CB.toast('Đã thêm ví.'); CB.walletFocus = nid; }
    CB.sheet.close(true); CB.commit();
  };

  /* =========================================================
     Sheet hạng mục
     ========================================================= */
  var C = null;
  S.category = function (id, kind) {
    CB.leaveForced();
    var c = id ? Q.cat(CB.S, id) : null;
    C = { id: id || null, kind: c ? c.kind : kind || 'expense', name: c ? c.name : '', color: c ? c.color : 'c1', icon: c ? c.icon : 'utensils', errs: {} };
    CB.sheet.open(catHtml()); focus('c-name');
  };
  function catHtml() {
    var E = C.errs;
    return CB.sheetHead(C.id ? 'Sửa hạng mục' : 'Thêm hạng mục') + '<div class="sheet-b">' +
      '<div class="preview">' + CB.catIcon({ color: C.color, icon: C.icon }, 'lg') + '<b id="c-pv">' + U.esc(C.name || 'Tên hạng mục') + '</b>' + U.badge(C.kind === 'expense' ? 'Chi' : 'Thu') + '</div>' +
      field('Tên', '<input class="input' + (E.name ? ' err' : '') + '" id="c-name" maxlength="40" data-input="c-name" placeholder="Ví dụ: Cà phê" value="' + U.esc(C.name) + '">', E.name, 'c-name') +
      '<div class="field"><span class="label">Màu</span><div class="swatches">' + CB.COLORS.map(function (c) {
        return '<button type="button" class="sw ' + c + '" aria-label="Màu ' + c.slice(1) + '" aria-pressed="' + (C.color === c) + '" data-act="c-color" data-v="' + c + '">' + (C.color === c ? U.icon('check', 14) : '') + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field"><span class="label">Biểu tượng</span><div class="icon-grid">' + CB.ICONS24.map(function (n) {
        return '<button type="button" class="ib" title="' + n + '" aria-label="' + n + '" aria-pressed="' + (C.icon === n) + '" data-act="c-icon" data-v="' + n + '">' + U.icon(n, 18) + '</button>';
      }).join('') + '</div></div></div>' +
      '<div class="sheet-f"><button class="btn outline" data-act="sheet-close">Huỷ</button><button class="btn" data-act="c-save">Lưu</button></div>';
  }
  I['c-name'] = function (el) { C.name = el.value; var p = document.getElementById('c-pv'); if (p) p.textContent = el.value || 'Tên hạng mục'; };
  A['c-color'] = function (el) { C.color = el.getAttribute('data-v'); keepScroll(function () { CB.sheet.set(catHtml()); }); };
  A['c-icon'] = function (el) { C.icon = el.getAttribute('data-v'); keepScroll(function () { CB.sheet.set(catHtml()); }); };
  A['c-save'] = function () {
    var E = {}, d = CB.S, name = C.name.trim();
    if (!name) E.name = 'Nhập tên hạng mục.';
    else if (d.cats.some(function (c) { return c.id !== C.id && c.kind === C.kind && U.norm(c.name) === U.norm(name); })) E.name = 'Đã có hạng mục tên này.';
    if (Object.keys(E).length) { C.errs = E; keepScroll(function () { CB.sheet.set(catHtml()); }); return; }
    if (C.id) { var c = Q.cat(d, C.id); c.name = name; c.color = C.color; c.icon = C.icon; CB.toast('Đã lưu thay đổi.'); }
    else { d.cats.push({ id: CB.nid(), kind: C.kind, name: name, color: C.color, icon: C.icon, archived: false }); CB.toast('Đã thêm hạng mục.'); }
    CB.sheet.close(true); CB.commit();
  };

  /* =========================================================
     Sheet ngân sách
     ========================================================= */
  var B = null;
  S.budget = function (o) {
    CB.leaveForced();
    o = o || {};
    var d = CB.S, mk = o.month || U.curMonth(), cur = o.id ? d.budgets.filter(function (b) { return b.id === o.id; })[0] : null;
    B = { id: cur ? cur.id : null, month: mk, cat: cur ? cur.cat : o.cat || '', amount: cur ? U.num(cur.amount) : o.amount ? U.num(o.amount) : '', errs: {} };
    CB.sheet.open(budgetHtml()); focus(B.cat ? 'b-amount' : 'b-cat');
  };
  function budgetHtml() {
    var d = CB.S, E = B.errs, used = Q.budgetsOf(d, B.month).map(function (b) { return b.cat; });
    var cats = d.cats.filter(function (c) { return c.kind === 'expense' && !c.archived && (used.indexOf(c.id) < 0 || c.id === B.cat); });
    return CB.sheetHead(B.id ? 'Sửa ngân sách' : 'Đặt ngân sách') + '<div class="sheet-b"><p class="muted mb-s">' + U.mlabel(B.month) + '</p>' +
      field('Hạng mục', '<select class="select' + (E.cat ? ' err' : '') + '" id="b-cat" data-change="b-cat"><option value="">Chọn hạng mục</option>' + cats.map(function (c) { return opt(c.id, c.name, B.cat); }).join('') + '</select>', E.cat, 'b-cat') +
      field('Số tiền mỗi tháng', '<input class="input tn' + (E.amount ? ' err' : '') + '" id="b-amount" inputmode="decimal" data-money data-input="b-amount" placeholder="Ví dụ: 4tr" value="' + U.esc(B.amount) + '">', E.amount, 'b-amount') +
      '</div><div class="sheet-f"><button class="btn outline" data-act="sheet-close">Huỷ</button><button class="btn" data-act="b-save">Lưu</button></div>';
  }
  I['b-cat'] = function (el) { B.cat = el.value ? +el.value : ''; };
  I['b-amount'] = function (el) { B.amount = el.value; };
  A['b-save'] = function () {
    var E = {}, d = CB.S, a = U.parseMoney(B.amount);
    if (!B.cat) E.cat = 'Chọn hạng mục.';
    if (a === null || isNaN(a) || a <= 0) E.amount = 'Nhập số tiền lớn hơn 0.';
    if (Object.keys(E).length) { B.errs = E; keepScroll(function () { CB.sheet.set(budgetHtml()); }); return; }
    if (B.id) { var b = d.budgets.filter(function (x) { return x.id === B.id; })[0]; b.cat = B.cat; b.amount = a; CB.toast('Đã lưu thay đổi.'); }
    else { d.budgets.push({ id: CB.nid(), month: B.month, cat: B.cat, amount: a }); CB.toast('Đã đặt ngân sách.'); }
    CB.sheet.close(true); CB.commit();
  };

  /* =========================================================
     Sheet thêm / sửa khoản nợ
     ========================================================= */
  var DA = null;
  S.debtForm = function (id) {
    CB.leaveForced();
    var d = CB.S, x = id ? Q.debt(d, id) : null;
    DA = x ? { id: x.id, kind: x.kind, who: x.who, amount: U.num(x.principal), start: x.start, due: x.due, wallet: '', note: x.note, errs: {} }
      : { id: null, kind: 'lend', who: '', amount: '', start: U.today(), due: '', wallet: activeLastWallet(d), note: '', errs: {} };
    CB.sheet.open(debtFormHtml()); focus('d-who');
  };
  function debtFormHtml() {
    var d = CB.S, E = DA.errs, lend = DA.kind === 'lend', edit = !!DA.id;
    var tabs = edit ? '' : '<div class="tabs full" role="tablist"><button type="button" role="tab" aria-selected="' + lend + '" data-act="df-kind" data-v="lend">Cho vay</button><button type="button" role="tab" aria-selected="' + !lend + '" data-act="df-kind" data-v="borrow">Đi vay</button></div><div class="mb-s"></div>';
    var ch = [['+1 tuần', 7], ['+1 tháng', 30], ['+3 tháng', 90]].map(function (c) { return '<button type="button" class="chip" data-act="df-due" data-n="' + c[1] + '">' + c[0] + '</button>'; }).join('') + '<button type="button" class="chip" aria-pressed="' + (DA.due === '') + '" data-act="df-due" data-n="">Không hạn</button>';
    return CB.sheetHead(edit ? 'Sửa khoản nợ' : 'Thêm khoản nợ') + '<div class="sheet-b">' + tabs +
      field(lend ? 'Người vay' : 'Người cho vay', '<input class="input' + (E.who ? ' err' : '') + '" id="d-who" maxlength="60" data-input="df-who" placeholder="Ví dụ: Anh Tuấn" value="' + U.esc(DA.who) + '">', E.who, 'd-who') +
      field('Số tiền', '<input class="input tn' + (E.amount ? ' err' : '') + '" id="d-amount" inputmode="decimal" data-money data-input="df-amount" placeholder="0" value="' + U.esc(DA.amount) + '">', E.amount, 'd-amount') +
      field('Ngày', '<input class="input' + (E.start ? ' err' : '') + '" type="date" id="d-start" data-change="df-start" value="' + DA.start + '">', E.start, 'd-start') +
      '<div class="field"><label for="d-due">Hạn trả</label><div class="chips">' + ch + '</div><input class="input' + (E.due ? ' err' : '') + '" type="date" id="d-due" data-change="df-duedate" value="' + DA.due + '">' + (E.due ? '<span class="err-text" role="alert">' + E.due + '</span>' : '') + '</div>' +
      (edit ? '' : field(lend ? 'Ghi vào ví (tiền ra khỏi ví)' : 'Ghi vào ví (tiền vào ví)', '<select class="select" id="d-wallet" data-change="df-wallet"><option value="">Không ghi vào ví</option>' + Q.walletOptions(d).map(function (w) { return opt(w.id, w.name, DA.wallet); }).join('') + '</select>', '', 'd-wallet')) +
      field('Ghi chú', '<input class="input" id="d-note" maxlength="200" data-input="df-note" value="' + U.esc(DA.note) + '">', '', 'd-note') +
      '</div><div class="sheet-f"><button class="btn outline" data-act="sheet-close">Huỷ</button><button class="btn" data-act="df-save">Lưu</button></div>';
  }
  I['df-who'] = function (el) { DA.who = el.value; };
  I['df-amount'] = function (el) { DA.amount = el.value; };
  I['df-note'] = function (el) { DA.note = el.value; };
  I['df-wallet'] = function (el) { DA.wallet = el.value ? +el.value : ''; };
  I['df-start'] = function (el) { DA.start = el.value; };
  I['df-duedate'] = function (el) { DA.due = el.value; keepScroll(function () { CB.sheet.set(debtFormHtml()); }); };
  A['df-kind'] = function (el) { DA.kind = el.getAttribute('data-v'); keepScroll(function () { CB.sheet.set(debtFormHtml()); }); };
  A['df-due'] = function (el) {
    var n = el.getAttribute('data-n'), base = DA.start || U.today();
    DA.due = n === '' ? '' : (n === '30' ? U.addMonths(base, 1) : n === '90' ? U.addMonths(base, 3) : U.addDays(base, +n));
    keepScroll(function () { CB.sheet.set(debtFormHtml()); });
  };
  A['df-save'] = function () {
    var E = {}, d = CB.S, a = U.parseMoney(DA.amount), who = DA.who.trim();
    var paid = DA.id ? Q.debtInfo(d, Q.debt(d, DA.id)).paid : 0;
    if (!who) E.who = 'Nhập tên người.';
    if (a === null || isNaN(a) || a <= 0) E.amount = 'Nhập số tiền lớn hơn 0.';
    else if (a < paid) E.amount = 'Số tiền không được nhỏ hơn số đã trả (' + U.money(paid) + ').';
    if (!DA.start || DA.start > U.addDays(U.today(), 365)) E.start = 'Ngày không hợp lệ.';
    else if (DA.id && d.tx.some(function (t) { return t.debt === DA.id && !t.open && t.date < DA.start; })) E.start = 'Ngày bắt đầu phải trước hoặc cùng ngày với lần trả đầu tiên.';
    if (DA.due && DA.start && DA.due < DA.start) E.due = 'Hạn trả phải sau ngày vay.';
    if (Object.keys(E).length) { DA.errs = E; keepScroll(function () { CB.sheet.set(debtFormHtml()); }); return; }
    if (DA.id) {
      var x = Q.debt(d, DA.id); x.who = who; x.principal = a; x.start = DA.start; x.due = DA.due; x.note = DA.note.trim();
      d.tx.forEach(function (t) { if (t.debt === x.id && t.open) { t.amount = a; t.date = x.start; } });
      CB.toast('Đã lưu thay đổi.'); CB.sheet.close(true); CB.commit(); return;
    }
    var id = CB.nid();
    d.debts.push({ id: id, kind: DA.kind, who: who, principal: a, start: DA.start, due: DA.due, note: DA.note.trim() });
    if (DA.wallet) d.tx.push({ id: CB.nid(), type: DA.kind === 'lend' ? 'debt_out' : 'debt_in', amount: a, wallet: DA.wallet, toWallet: null, cat: null, debt: id, date: DA.start, note: '', open: true });
    CB.debtTab = DA.kind; CB.flashDebt = id;
    CB.toast('Đã thêm khoản nợ.'); CB.sheet.close(true); CB.commit();
  };

  /* =========================================================
     Sheet chi tiết khoản nợ + ghi lần trả
     ========================================================= */
  var DD = null;
  S.debt = function (id) {
    CB.leaveForced();
    var x = Q.debt(CB.S, id);
    if (!x) { CB.quietQuery({ open: null }); CB.toast('Không tìm thấy khoản nợ.', 'err'); return; }
    DD = { id: id, form: false, f: { amount: '', wallet: activeLastWallet(CB.S), date: x.start > U.today() ? x.start : U.today(), note: '', errs: {} } };
    CB.sheet.open(debtHtml(), function () { CB.quietQuery({ open: null }); });
    CB.quietQuery({ open: id });
  };
  function dueBadge(info, x) {
    if (info.status === 'done') return U.badge('Đã xong', 'ok');
    if (info.status === 'overdue') return U.badge('Quá hạn ' + info.over + ' ngày', 'bad');
    if (!x.due) return U.badge('Không hạn');
    if (info.left <= 7) return U.badge(info.left === 0 ? 'Đến hạn hôm nay' : 'Còn ' + info.left + ' ngày', 'warn');
    return U.badge('Hạn ' + U.dmy(x.due));
  }
  CB.dueBadge = dueBadge;
  function debtHtml() {
    var d = CB.S, x = Q.debt(d, DD.id), info = Q.debtInfo(d, x), lend = x.kind === 'lend', F = DD.f, E = F.errs;
    var pct = Math.min(100, Math.round(info.paid / x.principal * 100));
    var rows = d.tx.filter(function (t) { return t.debt === x.id; }).sort(function (a, b) { return b.date < a.date ? -1 : b.date > a.date ? 1 : b.id - a.id; });
    var hist = rows.map(function (t) {
      var w = Q.wallet(d, t.wallet);
      return '<div class="hist-row"><div class="grow"><b>' + (t.open ? (lend ? 'Cho vay ban đầu' : 'Đi vay ban đầu') : 'Lần trả') + '</b><div class="sub muted">' + U.dmy(t.date) + (w ? ' · ' + U.esc(w.name) : '') + (t.note ? ' · ' + U.esc(t.note) : '') + '</div></div>' +
        '<b class="tn">' + U.money(t.amount) + '</b>' + (t.open ? '' : '<button class="btn ghost icon sm" data-act="dd-del-pay" data-id="' + t.id + '" aria-label="Xoá lần trả">' + U.icon('trash-2', 15) + '</button>') + '</div>';
    }).join('') || '<p class="muted">Chưa có lần trả nào.</p>';
    var panel = '';
    if (DD.form) {
      panel = '<div class="panel"><h3 class="mb-s">Ghi lần trả</h3>' +
        field('Số tiền', '<input class="input tn' + (E.amount ? ' err' : '') + '" id="p-amount" inputmode="decimal" data-money data-input="dd-amount" placeholder="0" value="' + U.esc(F.amount) + '"><div class="chips"><button type="button" class="chip" data-act="dd-all">Trả hết</button></div>', E.amount, 'p-amount') +
        field(lend ? 'Nhận vào ví' : 'Trả từ ví', '<select class="select' + (E.wallet ? ' err' : '') + '" id="p-wallet" data-change="dd-wallet"><option value="">Chọn ví</option>' + Q.walletOptions(d).map(function (w) { return opt(w.id, w.name, F.wallet); }).join('') + '</select>', E.wallet, 'p-wallet') +
        field('Ngày', '<input class="input' + (E.date ? ' err' : '') + '" type="date" id="p-date" data-change="dd-date" value="' + F.date + '">', E.date, 'p-date') +
        field('Ghi chú', '<input class="input" id="p-note" maxlength="200" data-input="dd-note" value="' + U.esc(F.note) + '">', '', 'p-note') +
        '<div class="row end"><button class="btn outline sm" data-act="dd-cancel">Huỷ</button><button class="btn sm" data-act="dd-save">Lưu</button></div></div>';
    }
    return CB.sheetHead(U.esc(x.who) + ' ' + dueBadge(info, x)) + '<div class="sheet-b">' +
      '<p class="muted">' + (lend ? 'Bạn cho vay' : 'Bạn đi vay') + ' từ ' + U.dmy(x.start) + (x.note ? ' · ' + U.esc(x.note) : '') + '</p>' +
      '<div class="kv"><div><div class="l">Số tiền gốc</div><div class="v tn">' + U.money(x.principal) + '</div></div><div><div class="l">Còn lại</div><div class="v tn">' + U.money(info.remaining) + '</div></div></div>' +
      '<div class="progress' + (info.status === 'overdue' ? ' over' : '') + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i data-p="' + pct + '"></i></div>' +
      '<div class="b-meta"><span>Đã trả ' + U.num(info.paid) + ' / ' + U.money(x.principal) + '</span><span>' + pct + '%</span></div>' +
      (DD.form || info.remaining <= 0 ? '' : '<button class="btn block mt-s" data-act="dd-form">' + U.icon('plus', 16) + ' Ghi lần trả</button>') + panel +
      '<h3 class="mt hist-h">Lịch sử</h3>' + hist + '</div>' +
      '<div class="sheet-f"><button class="btn danger" data-act="dd-delete">' + U.icon('trash-2', 15) + ' Xoá khoản nợ</button><span class="sp"></span><button class="btn outline" data-act="dd-edit">' + U.icon('pencil', 15) + ' Sửa</button></div>';
  }
  function rd() { keepScroll(function () { CB.sheet.set(debtHtml()); }); }
  A['dd-form'] = function () { DD.form = true; DD.f.errs = {}; rd(); focus('p-amount'); };
  A['dd-cancel'] = function () { DD.form = false; DD.f.amount = ''; rd(); };
  A['dd-all'] = function () { var x = Q.debt(CB.S, DD.id); DD.f.amount = U.num(Q.debtInfo(CB.S, x).remaining); delete DD.f.errs.amount; rd(); };
  I['dd-amount'] = function (el) { DD.f.amount = el.value; };
  I['dd-note'] = function (el) { DD.f.note = el.value; };
  I['dd-date'] = function (el) { DD.f.date = el.value; };
  I['dd-wallet'] = function (el) { DD.f.wallet = el.value ? +el.value : ''; };
  A['dd-save'] = function () {
    var d = CB.S, x = Q.debt(d, DD.id), info = Q.debtInfo(d, x), F = DD.f, E = {}, a = U.parseMoney(F.amount);
    if (a === null || isNaN(a) || a <= 0) E.amount = 'Nhập số tiền lớn hơn 0.';
    else if (a > info.remaining) E.amount = 'Số tiền trả vượt số còn nợ (' + U.money(info.remaining) + ').';
    if (!Q.walletOptions(d).some(function (w) { return w.id === F.wallet; })) E.wallet = 'Chọn ví đang dùng.';
    if (!F.date || F.date < x.start) E.date = 'Ngày trả phải từ ngày bắt đầu trở đi.';
    if (Object.keys(E).length) { F.errs = E; rd(); return; }
    d.tx.push({ id: CB.nid(), type: x.kind === 'lend' ? 'debt_in' : 'debt_out', amount: a, wallet: F.wallet, toWallet: null, cat: null, debt: x.id, date: F.date, note: F.note.trim() });
    d.lastWallet = F.wallet;
    var done = info.remaining - a <= 0;
    CB.toast(done ? 'Khoản nợ đã trả xong.' : 'Đã ghi lần trả.');
    DD.form = false; F.amount = ''; F.note = '';
    CB.commit(true); rd();
  };
  A['dd-del-pay'] = function (el) {
    var id = +el.getAttribute('data-id');
    CB.dialog({ title: 'Xoá lần trả này?', text: 'Số còn nợ sẽ tăng lại và số dư ví được tính lại.', okLabel: 'Xoá', danger: true, onOk: function () {
      CB.S.tx = CB.S.tx.filter(function (t) { return t.id !== id; });
      CB.toast('Đã xoá lần trả.'); CB.commit(true); rd();
    } });
  };
  A['dd-edit'] = function () { var id = DD.id; CB.sheet.close(true); CB.quietQuery({ open: null }); S.debtForm(id); };
  A['dd-delete'] = function () {
    var id = DD.id;
    CB.dialog({ title: 'Xoá khoản nợ này?', text: 'Các lần trả và giao dịch liên quan cũng bị xoá, số dư ví sẽ được tính lại.', okLabel: 'Xoá', danger: true, onOk: function () {
      CB.S.debts = CB.S.debts.filter(function (x) { return x.id !== id; });
      CB.S.tx = CB.S.tx.filter(function (t) { return t.debt !== id; });
      CB.sheet.close(true); CB.quietQuery({ open: null }); CB.toast('Đã xoá khoản nợ.'); CB.commit();
    } });
  };
})();
