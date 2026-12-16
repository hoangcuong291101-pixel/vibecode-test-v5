/* Sổ thu chi - sketch: công nợ, ngân sách, mục tiêu, báo cáo, hạng mục. */
(function () {
  'use strict';
  var CB = window.CB, U = CB.U, Q = CB.Q, V = CB.views, A = CB.actions, I = CB.inputs, S = CB.sheets, esc = U.esc, ic = U.icon, H = CB.h;
  var pageHead = CB.pageHead, menu = H.menu, progress = H.progress, kpi = H.kpi;

  /* =========================================================
     Công nợ
     ========================================================= */
  CB.debtTab = 'lend'; CB.debtChip = 'open'; CB.debtQ = '';
  function debtList() {
    var d = CB.D(), nq = U.norm(CB.debtQ);
    var rows = d.debts.filter(function (x) { return x.kind === CB.debtTab; }).map(function (x) { return { x: x, i: Q.debtInfo(d, x) }; }).filter(function (o) {
      if (nq && U.norm(o.x.who).indexOf(nq) < 0) return false;
      var c = CB.debtChip;
      return c === 'all' || (c === 'open' && o.i.status !== 'done') || (c === 'overdue' && o.i.status === 'overdue') || (c === 'done' && o.i.status === 'done');
    }).sort(function (a, b) { var r = { overdue: 0, open: 1, done: 2 }; return r[a.i.status] - r[b.i.status] || b.x.start.localeCompare(a.x.start); });
    if (!rows.length) return CB.emptyBox('handshake', 'Không có khoản nợ nào', CB.debtQ || CB.debtChip !== 'all' ? 'Thử đổi bộ lọc hoặc chọn "Tất cả".' : 'Bấm "Thêm khoản nợ" để ghi khoản cho vay hoặc đi vay đầu tiên.', '<button class="btn" data-act="debt-new">' + ic('plus', 16) + ' Thêm khoản nợ</button>');
    return rows.map(function (o) {
      var pct = Math.round(o.i.paid / o.x.principal * 100);
      return '<div class="list-row top-al" role="button" tabindex="0" data-act="debt-open" data-id="' + o.x.id + '"><span class="avatar">' + esc(o.x.who.charAt(0)) + '</span><div class="grow"><div class="row wrap"><span class="nm">' + esc(o.x.who) + '</span>' + CB.dueBadge(o.i, o.x) + '</div>' +
        '<div class="sub">Từ ' + U.dmy(o.x.start) + (o.x.note ? ' · ' + esc(o.x.note) : '') + '</div><div class="prog-gap"><div class="progress' + (o.i.status === 'overdue' ? ' over' : '') + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i data-p="' + pct + '"></i></div></div>' +
        '<div class="b-meta tight"><span>Đã trả ' + U.num(o.i.paid) + ' / ' + U.money(o.x.principal) + '</span><span>' + pct + '%</span></div></div><div class="amt">' + (o.i.status === 'done' ? '<span class="pos">Đã trả hết</span>' : 'Còn ' + U.money(o.i.remaining)) + '</div></div>';
    }).join('');
  }
  V.debts = function (q) {
    var d = CB.D();
    if (q.open) { var op = Q.debt(CB.S, +q.open); if (op) { CB.debtTab = op.kind; CB.debtChip = 'all'; } }
    var lendSum = 0, borrowSum = 0, ov = 0, ovSum = 0;
    d.debts.forEach(function (x) { var i = Q.debtInfo(d, x); if (x.kind === 'lend') lendSum += i.remaining; else borrowSum += i.remaining; if (i.status === 'overdue') { ov++; ovSum += i.remaining; } });
    var chips = [['open', 'Đang nợ'], ['overdue', 'Quá hạn'], ['done', 'Đã xong'], ['all', 'Tất cả']].map(function (c) { return '<button class="chip" aria-pressed="' + (CB.debtChip === c[0]) + '" data-act="debt-chip" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('');
    CB.afterRender = function () { if (q.open) S.debt(+q.open); };
    pageHead('Ai đang nợ bạn và bạn đang nợ ai.', CB.pill('Thêm khoản nợ', 'debt-new'));
    return '<div class="grid g3">' + kpi('Người khác nợ bạn', U.money(lendSum), '', null, 'arrow-down-left', 'pos', 'c2') + kpi('Bạn đang nợ', U.money(borrowSum), '', null, 'arrow-up-right', 'neg', 'c5') + kpi('Quá hạn', ov + ' khoản', ov ? U.money(ovSum) : 'Không có khoản quá hạn', null, 'circle-alert', ov ? 'bad-t' : '', 'c6') + '</div>' +
      '<div class="bar-row mt"><div class="tabs" role="tablist"><button role="tab" aria-selected="' + (CB.debtTab === 'lend') + '" data-act="debt-tab" data-v="lend">Cho vay</button><button role="tab" aria-selected="' + (CB.debtTab === 'borrow') + '" data-act="debt-tab" data-v="borrow">Đi vay</button></div>' +
      '<div class="chips">' + chips + '</div><div class="search">' + ic('search', 16) + '<input class="input sm" type="search" data-input="debt-q" placeholder="Tìm theo tên" aria-label="Tìm khoản nợ" value="' + esc(CB.debtQ) + '"></div></div>' +
      '<div class="card" id="debt-list">' + debtList() + '</div>';
  };
  A['debt-tab'] = function (el) { CB.debtTab = el.getAttribute('data-v'); CB.render(); };
  A['debt-chip'] = function (el) { CB.debtChip = el.getAttribute('data-v'); CB.render(); };
  A['debt-new'] = function () { S.debtForm(); };
  A['debt-open'] = function (el) { S.debt(+el.getAttribute('data-id')); };
  I['debt-q'] = function (el) { CB.debtQ = el.value; var b = document.getElementById('debt-list'); if (b) b.innerHTML = debtList(); };

  /* =========================================================
     Ngân sách
     ========================================================= */
  V.budgets = function (q) {
    var d = CB.D(), mk = q.month || U.curMonth(), cm = U.curMonth(), bs = Q.budgetsOf(d, mk), r = U.mrange(mk);
    var rows = bs.map(function (b) { return { b: b, c: Q.cat(d, b.cat), sp: Q.spentCat(d, mk, b.cat) }; }).sort(function (a, b) { return b.sp / b.b.amount - a.sp / a.b.amount; });
    var total = 0, spent = 0; rows.forEach(function (o) { total += o.b.amount; spent += o.sp; });
    var out = Q.byCat(d, r[0], r[1], 'expense').filter(function (x) { return !bs.some(function (b) { return b.cat === x.cat; }); });
    var left = total - spent, daysLeft = mk === cm ? U.mdays(mk) - (+U.today().slice(8)) + 1 : mk > cm ? U.mdays(mk) : 0;
    pageHead('Đặt hạn mức chi cho từng hạng mục trong tháng.', '<button class="btn pill flat outline" data-act="b-copy">' + ic('copy', 18) + ' Chép từ tháng trước</button>' + CB.pill('Đặt ngân sách', 'b-new'));
    var h = '<div class="bar-row">' + H.monthPicker(mk) + '</div>';
    if (!rows.length) {
      h += '<div class="card">' + CB.emptyBox('target', 'Chưa đặt ngân sách cho ' + U.mlabel(mk).toLowerCase(), 'Đặt hạn mức cho từng hạng mục để biết mình còn được chi bao nhiêu, hoặc chép nhanh từ tháng trước.', '<button class="btn" data-act="b-new">' + ic('plus', 16) + ' Đặt ngân sách</button><button class="btn outline" data-act="b-copy">Chép từ tháng trước</button>') + '</div>';
    } else {
      h += '<div class="card mb"><div class="card-h"><div><h2>Ngân sách ' + U.mlabel(mk).toLowerCase() + '</h2><p>Đã chi ' + U.num(spent) + ' / ' + U.money(total) + '</p></div></div><div class="grid g3"><div><div class="tiny">Đã chi / Ngân sách</div><div class="big-n tn">' + U.num(spent) + ' / ' + U.money(total) + '</div></div>' +
        '<div><div class="tiny">' + (left < 0 ? 'Vượt ngân sách' : 'Còn lại') + '</div><div class="big-n tn ' + (left < 0 ? 'bad-t' : '') + '">' + U.money(Math.abs(left)) + '</div></div>' +
        '<div><div class="tiny">Mỗi ngày nên chi</div><div class="big-n tn">' + (daysLeft && left > 0 ? U.money(Math.floor(left / daysLeft)) : '—') + '</div><div class="tiny">' + (daysLeft ? 'Còn ' + daysLeft + ' ngày' : 'Tháng đã qua') + '</div></div></div><div class="mt-s">' + progress(spent, total) + '</div></div>';
      h += '<div class="card"><div class="card-h"><div><h2>Theo hạng mục</h2><p>Thanh đổi cam từ 80%, đỏ khi vượt</p></div></div>' + rows.map(function (o) {
        var rest = o.b.amount - o.sp, pct = Math.round(o.sp / o.b.amount * 100);
        return '<div class="b-row"><div class="b-top">' + CB.catIcon(o.c, 'sm') + '<span class="grow">' + esc(o.c.name) + (o.c.archived ? ' ' + U.badge('Đã ẩn') : '') + '</span><span class="tn">' + U.num(o.sp) + ' / ' + U.money(o.b.amount) + '</span>' +
          menu([{ act: 'b-edit', id: o.b.id, icon: 'pencil', label: 'Sửa' }, { act: 'b-del', id: o.b.id, icon: 'trash-2', label: 'Xoá ngân sách', dng: true }]) + '</div>' + progress(o.sp, o.b.amount) +
          '<div class="b-meta"><span>' + pct + '%</span><span class="bold ' + (rest < 0 ? 'bad-t' : pct >= 80 ? 'warn-t' : '') + '">' + (rest < 0 ? 'Vượt ' + U.money(-rest) : 'Còn ' + U.money(rest)) + '</span></div></div>';
      }).join('') + '</div>';
    }
    if (out.length) {
      h += '<div class="card mt"><div class="card-h"><div><h2>Chi ngoài ngân sách</h2><p>Hạng mục có chi nhưng chưa đặt hạn mức</p></div></div>' + out.map(function (o) {
        var c = Q.cat(d, o.cat);
        return '<div class="list-row plain">' + CB.catIcon(c, 'sm') + '<div class="grow"><div class="nm">' + esc(c.name) + '</div><div class="sub">' + o.count + ' giao dịch</div></div><div class="amt neg">−' + U.money(o.amount) + '</div>' +
          (c.archived ? '' : '<button class="btn outline sm" data-act="b-new" data-cat="' + o.cat + '" data-amt="' + (Math.ceil(o.amount * 1.1 / 50000) * 50000) + '">Đặt ngân sách</button>') + '</div>';
      }).join('') + '</div>';
    }
    return h;
  };
  A['b-new'] = function (el) {
    var mk = CB.route().q.month || U.curMonth(), cat = el && el.getAttribute && el.getAttribute('data-cat');
    S.budget({ month: mk, cat: cat ? +cat : '', amount: el && el.getAttribute && el.getAttribute('data-amt') ? +el.getAttribute('data-amt') : 0 });
  };
  A['b-edit'] = function (el) { S.budget({ id: +el.getAttribute('data-id'), month: CB.route().q.month || U.curMonth() }); };
  A['b-del'] = function (el) {
    var id = +el.getAttribute('data-id');
    CB.dialog({ title: 'Xoá ngân sách này?', text: 'Hạng mục vẫn giữ nguyên, chỉ bỏ hạn mức của tháng này.', okLabel: 'Xoá', danger: true, onOk: function () { CB.S.budgets = CB.S.budgets.filter(function (b) { return b.id !== id; }); CB.toast('Đã xoá ngân sách.'); CB.commit(); } });
  };
  A['b-copy'] = function () {
    CB.leaveForced();
    var mk = CB.route().q.month || U.curMonth(), pk = U.addMonthKey(mk, -1), d = CB.S, src = Q.budgetsOf(d, pk), have = Q.budgetsOf(d, mk).map(function (b) { return b.cat; }), n = 0;
    if (!src.length) { CB.toast('Tháng trước chưa có ngân sách để chép.', 'err'); return; }
    src.forEach(function (b) {
      if (have.indexOf(b.cat) < 0 && !Q.cat(d, b.cat).archived) {
        d.budgets.push({ id: CB.nid(), month: mk, cat: b.cat, amount: b.amount });
        n++;
      }
    });
    if (!n) { CB.toast('Không có hạng mục nào để chép.', 'err'); return; }
    CB.toast('Đã chép ' + n + ' hạng mục từ ' + U.mlabel(pk).toLowerCase() + '.'); CB.commit();
  };

  /* =========================================================
     Mục tiêu
     ========================================================= */
  function goalCard(d, g) {
    var i = Q.goalInfo(d, g), items = g.archived ? [{ act: 'g-restore', id: g.id, icon: 'rotate-ccw', label: 'Khôi phục' }, { act: 'g-del', id: g.id, icon: 'trash-2', label: 'Xoá', dng: true }] :
      [{ act: 'g-sub', id: g.id, icon: 'minus', label: 'Rút tiền' }, { act: 'g-edit', id: g.id, icon: 'pencil', label: 'Sửa' }, { act: 'g-archive', id: g.id, icon: 'archive', label: 'Lưu trữ' }, { act: 'g-del', id: g.id, icon: 'trash-2', label: 'Xoá', dng: true }];
    var badge = i.done ? U.badge('Đã đạt', 'ok') : i.over ? U.badge('Quá hạn', 'bad') : '';
    return '<div class="card goal' + (g.archived ? ' dim' : '') + '"><div class="gtop">' + CB.ring(i.pct, g.color, false) +
      '<div class="grow"><div class="row"><span class="cicon sm round ' + g.color + '">' + ic(g.icon, 16) + '</span>' + badge + '</div><button class="gname" data-act="g-open" data-id="' + g.id + '">' + esc(g.name) + '</button><div class="gamt tn">' + U.num(i.saved) + ' / ' + U.money(g.target) + '</div><div class="tiny">' + (g.date ? 'Đến ' + U.dmy(g.date) : 'Không đặt hạn') + '</div></div></div>' +
      '<div class="tiny' + (i.over ? ' bad-t' : '') + '">' + CB.goalHint(g, i) + '</div>' +
      '<div class="gfoot">' + (g.archived ? '' : '<button class="btn" data-act="g-add" data-id="' + g.id + '">' + ic('plus', 16) + ' Góp tiền</button>') + '<span class="grow"></span>' + menu(items) + '</div></div>';
  }
  V.goals = function () {
    var d = CB.D(), act = d.goals.filter(function (g) { return !g.archived; }), arc = d.goals.filter(function (g) { return g.archived; });
    pageHead('Mục tiêu tiết kiệm', CB.pill('Thêm mục tiêu', 'g-new'));
    if (!d.goals.length) return '<div class="card">' + CB.emptyBox('piggy-bank', 'Chưa có mục tiêu nào', 'Chưa có mục tiêu nào. Đặt một mục tiêu để biết mỗi tháng cần để dành bao nhiêu.', '<button class="btn" data-act="g-new">' + ic('plus', 16) + ' Thêm mục tiêu</button>') + '</div>';
    var saved = 0, need = 0, going = 0;
    act.forEach(function (g) { var i = Q.goalInfo(d, g); saved += i.saved; need += g.target; if (!i.done) going++; });
    return '<div class="grid g3">' + kpi('Đã để dành', U.money(saved), 'Trong ' + act.length + ' mục tiêu', null, 'piggy-bank', '', 'c2') + kpi('Tổng cần', U.money(need), need ? 'Đạt ' + Math.floor(saved / need * 100) + '%' : '', null, 'target', '', 'c1') + kpi('Đang góp', going + ' mục tiêu', 'Chưa đạt số tiền cần', null, 'clock', '', 'c6') + '</div>' +
      '<div class="grid g3 mt">' + act.map(function (g) { return goalCard(d, g); }).join('') + '</div>' +
      (arc.length ? '<details class="fold"><summary>' + ic('chevron-down', 16) + ' Đã lưu trữ (' + arc.length + ')</summary><div class="grid g3">' + arc.map(function (g) { return goalCard(d, g); }).join('') + '</div></details>' : '');
  };

  /* =========================================================
     Báo cáo
     ========================================================= */
  function period(q) {
    var range = q.from && q.to, p = {};
    if (range) {
      p.from = q.from; p.to = q.to; p.label = U.dmy(q.from) + ' – ' + U.dmy(q.to);
      var len = U.dayDiff(q.to, q.from) + 1; p.pTo = U.addDays(q.from, -1); p.pFrom = U.addDays(p.pTo, -(len - 1)); p.days = len; p.end = U.mkey(q.to);
    } else {
      var mk = q.month || U.curMonth(), r = U.mrange(mk), pm = U.mrange(U.addMonthKey(mk, -1));
      p.from = r[0]; p.to = r[1]; p.label = U.mlabel(mk); p.pFrom = pm[0]; p.pTo = pm[1]; p.days = U.mdays(mk); p.end = mk;
    }
    p.range = !!range; p.mk = q.month || U.curMonth();
    return p;
  }
  V.reports = function (q) {
    var d = CB.D(), p = period(q), tab = q.tab === 'category' ? 'category' : 'summary', kind = q.kind === 'income' ? 'income' : 'expense';
    var modeRange = p.range || q.mode === 'range';
    var defFrom = U.addMonths(U.curMonth() + '-01', -2), defTo = U.addDays(U.curMonth() + '-01', -1);
    var picker = '<div class="tabs" role="tablist"><button role="tab" aria-selected="' + !modeRange + '" data-act="rp-mode" data-v="month">Tháng</button><button role="tab" aria-selected="' + modeRange + '" data-act="rp-mode" data-v="range">Khoảng ngày</button></div>' +
      (modeRange ? '<div class="row wrap"><input class="input sm w-auto" type="date" id="rp-from" aria-label="Từ ngày" value="' + (q.from || defFrom) + '"><span class="muted">đến</span><input class="input sm w-auto" type="date" id="rp-to" aria-label="Đến ngày" value="' + (q.to || defTo) + '"><button class="btn sm" data-act="rp-apply">Áp dụng</button></div>' : H.monthPicker(p.mk));
    pageHead('Thu chi theo kỳ: ' + p.label + '.');
    var h = '<div class="bar-row">' + picker + '</div>' +
      '<div class="tabs mb-s" role="tablist"><button role="tab" aria-selected="' + (tab === 'summary') + '" data-act="rp-tab" data-v="summary">Tổng hợp</button><button role="tab" aria-selected="' + (tab === 'category') + '" data-act="rp-tab" data-v="category">Theo hạng mục</button></div>';
    var cur = Q.sum(d, p.from, p.to), prev = Q.sum(d, p.pFrom, p.pTo);
    if (tab === 'summary') {
      var diff = cur.income - cur.expense, pdiff = prev.income - prev.expense, avg = Math.round(cur.expense / p.days);
      var pavg = Math.round(prev.expense / (U.dayDiff(p.pTo, p.pFrom) + 1));
      h += '<div class="grid g4 kp">' + kpi('Thu', '+' + U.money(cur.income), H.delta(cur.income, prev.income, false), null, 'trending-up', 'pos', 'c2') + kpi('Chi', '−' + U.money(cur.expense), H.delta(cur.expense, prev.expense, true), null, 'trending-down', 'neg', 'c5') +
        kpi('Chênh lệch', (diff < 0 ? '−' : '+') + U.money(Math.abs(diff)), H.delta(diff, pdiff, false), null, 'wallet', diff < 0 ? 'neg' : 'pos', 'c1') + kpi('Chi trung bình/ngày', U.money(avg), H.delta(avg, pavg, true), null, 'calendar', '', 'c6') + '</div>';
      var pts = [], n = Math.min(p.days, 62), chunk = Math.ceil(p.days / n);
      for (var k = 0; k < p.days; k += chunk) {
        var a = U.addDays(p.from, k), b = U.addDays(p.from, Math.min(k + chunk, p.days) - 1), v = 0;
        d.tx.forEach(function (t) { if (t.type === 'expense' && t.date >= a && t.date <= b) v += t.amount; });
        pts.push({ label: a.slice(8) + '/' + a.slice(5, 7), value: v });
      }
      var top5 = d.tx.filter(function (t) { return t.type === 'expense' && t.date >= p.from && t.date <= p.to; }).sort(function (x, y) { return y.amount - x.amount; }).slice(0, 5);
      h += '<div class="grid g2 mt"><div class="card"><div class="card-h"><div><h2>Thu chi 6 tháng</h2><p>Kết thúc ở kỳ đang xem</p></div></div>' + H.barChart(H.sixMonths(d, p.end)) + '</div>' +
        '<div class="card"><div class="card-h"><div><h2>Chi theo ngày</h2><p>' + p.label + '</p></div></div>' + H.lineChart(pts) + '</div></div>' +
        '<div class="card mt"><div class="card-h"><div><h2>5 khoản chi lớn nhất</h2><p>Trong kỳ đang xem</p></div></div>' + (top5.length ? top5.map(function (t) { return H.small(d, t); }).join('') : '<p class="muted">Chưa có khoản chi nào trong kỳ này.</p>') + '</div>';
    } else {
      var cats = Q.byCat(d, p.from, p.to, kind), tot = cats.reduce(function (s, x) { return s + x.amount; }, 0), pc = Q.byCat(d, p.pFrom, p.pTo, kind);
      h += '<div class="tabs mb-s"><button aria-selected="' + (kind === 'expense') + '" data-act="rp-kind" data-v="expense">Chi</button><button aria-selected="' + (kind === 'income') + '" data-act="rp-kind" data-v="income">Thu</button></div>';
      if (!cats.length) h += '<div class="card">' + CB.emptyBox('chart-pie', 'Chưa có số liệu', 'Kỳ này chưa có khoản ' + (kind === 'expense' ? 'chi' : 'thu') + ' nào để thống kê.', '<button class="btn" data-act="tx-new">' + ic('plus', 16) + ' Thêm giao dịch</button>') + '</div>';
      else {
        var slices = cats.map(function (x) { var c = Q.cat(d, x.cat); return { value: x.amount, cls: c.color, name: c.name }; });
        h += '<div class="card"><div class="card-h"><div><h2>' + (kind === 'expense' ? 'Chi' : 'Thu') + ' theo hạng mục</h2><p>' + p.label + ', bấm một dòng để xem giao dịch</p></div></div><div class="donut-wrap"><div>' +
          H.donut(slices, tot, U.short(tot), 'Tổng ' + (kind === 'expense' ? 'chi' : 'thu'), 'Biểu đồ tròn theo hạng mục') + H.legend(slices.slice(0, 6).map(function (s, i) { return { cls: s.cls, name: s.name, amount: Math.round(cats[i].amount / tot * 100) + '%' }; })) + '</div>' +
          '<div class="rtable"><div class="r h"><span>Hạng mục</span><span>Số tiền</span><span>%</span><span>GD</span><span>So kỳ trước</span></div>' + cats.map(function (x) {
          var c = Q.cat(d, x.cat), pv = pc.filter(function (z) { return z.cat === x.cat; })[0], dl = pv ? Math.round((x.amount - pv.amount) / pv.amount * 100) : null;
          return '<div class="r" role="button" tabindex="0" data-act="rp-row" data-id="' + x.cat + '"><span class="nmc">' + CB.catIcon(c, 'sm') + '<b class="ell">' + esc(c.name) + '</b></span><span class="tn">' + U.money(x.amount) + '</span><span class="tn">' + Math.round(x.amount / tot * 100) + '%</span><span class="tn">' + x.count + '</span><span class="tn ' + (dl == null ? 'muted' : (dl > 0) === (kind === 'expense') ? 'bad-t' : 'pos') + '">' + (dl == null ? '—' : (dl > 0 ? '+' : '') + dl + '%') + '</span></div>';
        }).join('') + '</div></div></div>';
      }
    }
    return h;
  };
  A['rp-mode'] = function (el) {
    if (el.getAttribute('data-v') === 'range') CB.setQuery({ mode: 'range', month: null });
    else CB.setQuery({ mode: null, from: null, to: null });
  };
  A['rp-apply'] = function () {
    var f = document.getElementById('rp-from').value, t = document.getElementById('rp-to').value;
    if (!f || !t) { CB.toast('Chọn đủ ngày bắt đầu và kết thúc.', 'err'); return; }
    if (f > t) { CB.toast('Ngày bắt đầu phải trước ngày kết thúc.', 'err'); return; }
    CB.setQuery({ from: f, to: t, mode: 'range' });
  };
  A['rp-tab'] = function (el) { CB.setQuery({ tab: el.getAttribute('data-v') === 'category' ? 'category' : null }); };
  A['rp-kind'] = function (el) { CB.setQuery({ kind: el.getAttribute('data-v') === 'income' ? 'income' : null }); };
  A['rp-row'] = function (el) {
    var q = CB.route().q, p = period(q), kind = q.kind === 'income' ? 'income' : 'expense', o = { category: el.getAttribute('data-id'), type: kind };
    if (p.range) { o.from = p.from; o.to = p.to; } else o.month = p.mk;
    CB.go('/transactions', o);
  };

  /* =========================================================
     Hạng mục
     ========================================================= */
  CB.catTab = 'expense';
  V.categories = function () {
    var d = CB.D(), list = d.cats.filter(function (c) { return c.kind === CB.catTab; });
    pageHead('Phân loại các khoản thu và chi.', CB.pill('Thêm hạng mục', 'c-new'));
    return '<div class="tabs mb-s" role="tablist"><button role="tab" aria-selected="' + (CB.catTab === 'expense') + '" data-act="c-tab" data-v="expense">Chi</button><button role="tab" aria-selected="' + (CB.catTab === 'income') + '" data-act="c-tab" data-v="income">Thu</button></div>' +
      '<div class="grid gcards">' + list.map(function (c) {
        return '<div class="card tile' + (c.archived ? ' dim' : '') + '"><div class="top">' + CB.catIcon(c, 'lg') + '<div class="grow"><div class="nm bold ell">' + esc(c.name) + '</div><div class="tiny">' + Q.catCount(d, c.id) + ' giao dịch</div></div>' + (c.archived ? U.badge('Đã ẩn') : '') +
          menu([{ act: 'c-edit', id: c.id, icon: 'pencil', label: 'Sửa' }, { act: 'c-hide', id: c.id, icon: c.archived ? 'eye' : 'eye-off', label: c.archived ? 'Hiện lại' : 'Ẩn' }, { act: 'c-del', id: c.id, icon: 'trash-2', label: 'Xoá', dng: true }]) + '</div></div>';
      }).join('') + '</div>';
  };
  A['c-tab'] = function (el) { CB.catTab = el.getAttribute('data-v'); CB.render(); };
  A['c-new'] = function () { S.category(null, CB.catTab); };
  A['c-edit'] = function (el) { S.category(+el.getAttribute('data-id')); };
  A['c-hide'] = function (el) {
    CB.leaveForced();
    var c = Q.cat(CB.S, +el.getAttribute('data-id')); c.archived = !c.archived;
    CB.toast(c.archived ? 'Đã ẩn hạng mục.' : 'Đã hiện lại hạng mục.'); CB.commit();
  };
  A['c-del'] = function (el) {
    CB.leaveForced();
    var id = +el.getAttribute('data-id');
    if (Q.catCount(CB.S, id) || CB.S.budgets.some(function (b) { return b.cat === id; })) { CB.dialog({ title: 'Không xoá được hạng mục', text: 'Hạng mục đang được dùng, hãy ẩn thay vì xoá.' }); return; }
    CB.dialog({ title: 'Xoá hạng mục này?', text: 'Hạng mục chưa có giao dịch nào nên xoá không ảnh hưởng số liệu.', okLabel: 'Xoá', danger: true, onOk: function () { CB.S.cats = CB.S.cats.filter(function (c) { return c.id !== id; }); CB.toast('Đã xoá hạng mục.'); CB.commit(); } });
  };
})();
