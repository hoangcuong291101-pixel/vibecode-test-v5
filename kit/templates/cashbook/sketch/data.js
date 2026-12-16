/* Sổ thu chi - sketch: dữ liệu mẫu và các phép tính (số dư, nợ, tổng hợp). */
(function () {
  'use strict';
  var CB = window.CB, U = CB.U;

  CB.COLORS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10'];
  CB.ICONS24 = ['utensils', 'coffee', 'bus', 'car', 'house', 'receipt', 'shopping-bag', 'gamepad-2', 'heart-pulse', 'graduation-cap', 'users', 'gift', 'banknote', 'trophy', 'store', 'piggy-bank', 'plane', 'shirt', 'smartphone', 'wifi', 'zap', 'baby', 'paw-print', 'ellipsis'];
  CB.WCOLORS = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8'];
  CB.WCOLOR_NAMES = { w1: 'xanh dương', w2: 'tím', w3: 'lục', w4: 'cam', w5: 'hồng', w6: 'xanh két', w7: 'than', w8: 'vàng đất' };
  CB.GOAL_ICONS = ['bike', 'car', 'house', 'plane', 'graduation-cap', 'heart', 'gift', 'smartphone', 'laptop', 'baby', 'shield', 'piggy-bank'];
  CB.WALLET_KINDS = { cash: ['Tiền mặt', 'banknote'], bank: ['Ngân hàng', 'landmark'], ewallet: ['Ví điện tử', 'smartphone'], other: ['Khác', 'wallet'], goal: ['Mục tiêu', 'piggy-bank'] };
  CB.FREQ = { daily: 'Hằng ngày', weekly: 'Hằng tuần', monthly: 'Hằng tháng' };

  function defaultCats() {
    var L = [
      [1, 'expense', 'Ăn uống', 'utensils', 'c3'], [2, 'expense', 'Đi lại', 'bus', 'c2'], [3, 'expense', 'Nhà cửa', 'house', 'c7'],
      [4, 'expense', 'Hoá đơn', 'receipt', 'c6'], [5, 'expense', 'Mua sắm', 'shopping-bag', 'c5'], [6, 'expense', 'Giải trí', 'gamepad-2', 'c4'],
      [7, 'expense', 'Sức khoẻ', 'heart-pulse', 'c1'], [8, 'expense', 'Giáo dục', 'graduation-cap', 'c8'], [9, 'expense', 'Gia đình', 'users', 'c9'],
      [10, 'expense', 'Quà tặng', 'gift', 'c10'], [11, 'expense', 'Khác', 'ellipsis', 'c10'],
      [12, 'income', 'Lương', 'banknote', 'c1'], [13, 'income', 'Thưởng', 'trophy', 'c6'], [14, 'income', 'Bán hàng', 'store', 'c2'],
      [15, 'income', 'Được tặng', 'gift', 'c9'], [16, 'income', 'Thu khác', 'piggy-bank', 'c10']
    ];
    return L.map(function (c) { return { id: c[0], kind: c[1], name: c[2], icon: c[3], color: c[4], archived: false }; });
  }

  CB.newUser = function (display) {
    return { user: 'moi', display: display || 'Bạn', seq: 1000, lastWallet: 1, cats: defaultCats(), skew: 0, wallets: [{ id: 1, name: 'Tiền mặt', kind: 'cash', color: 'w3', opening: 0, archived: false }], tx: [], debts: [], budgets: [], goals: [], rec: [] };
  };
  var _empty = null;
  CB.emptyData = function () { if (!_empty) _empty = CB.newUser('Bạn'); return _empty; };

  /* ---------- dữ liệu mẫu (ngày tính tương đối so với hôm nay) ---------- */
  CB.seed = function () {
    var d = CB.newUser('Nguyễn Minh Anh');
    d.user = 'demo'; d.display = 'Nguyễn Minh Anh';
    d.cats.push({ id: 17, kind: 'expense', name: 'Cà phê', icon: 'coffee', color: 'c6', archived: false });
    d.wallets = [
      { id: 1, name: 'Tiền mặt', kind: 'cash', color: 'w6', opening: 0, archived: false },
      { id: 2, name: 'Vietcombank', kind: 'bank', color: 'w1', opening: 0, archived: false },
      { id: 3, name: 'MoMo', kind: 'ewallet', color: 'w5', opening: 0, archived: false },
      { id: 4, name: 'Techcombank cũ', kind: 'bank', color: 'w7', opening: 0, archived: true },
      { id: 5, name: 'Quỹ khẩn cấp', kind: 'goal', color: 'w3', opening: 0, archived: false },
      { id: 6, name: 'Mua xe máy', kind: 'goal', color: 'w2', opening: 0, archived: false },
      { id: 7, name: 'Du lịch Đà Lạt', kind: 'goal', color: 'w4', opening: 0, archived: false }
    ];
    var seq = 100, rnd = 7;
    function r() { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd / 0x7fffffff; }
    function pick(a) { return a[Math.floor(r() * a.length)]; }
    function round(n, s) { return Math.round(n / s) * s; }
    function add(t) { t.id = ++seq; t.wallet = t.wallet || null; t.toWallet = t.toWallet || null; t.cat = t.cat || null; t.debt = t.debt || null; t.note = t.note || ''; t.rec = t.rec || null; d.tx.push(t); }
    var today = U.today(), tmr = U.curMonth();
    var meals = ['Phở bò', 'Cơm tấm sườn', 'Bún chả', 'Bánh mì trứng', 'Cơm trưa văn phòng', 'Bún bò Huế', 'Mì Quảng', 'Cơm gà', 'Hủ tiếu', 'Bún đậu mắm tôm', 'Cháo lòng', 'Bánh cuốn'];
    var cafes = ['Cà phê sữa đá', 'Bạc xỉu', 'Trà đào cam sả', 'Cà phê muối'];
    var rides = ['Grab đi làm', 'Xăng xe', 'Gửi xe', 'Grab về nhà'];
    for (var mo = -5; mo <= 0; mo++) {
      var mk = U.addMonthKey(tmr, mo), days = U.mdays(mk);
      for (var dd = 1; dd <= days; dd++) {
        var date = mk + '-' + U.pad(dd);
        if (date > today) continue;
        var w = function () { return pick([1, 1, 3, 2]); };
        if (dd === 1) add({ type: 'expense', amount: 4500000, wallet: 2, cat: 3, date: date, note: 'Tiền nhà tháng', rec: 2 });
        if (dd === 5) add({ type: 'income', amount: 15000000, wallet: 2, cat: 12, date: date, note: 'Lương tháng', rec: 1 });
        if (dd === 15) add({ type: 'expense', amount: 150000, wallet: 3, cat: 4, date: date, note: 'Gói cước điện thoại', rec: 3 });
        var n = mo < 0 ? 2 : 1 + (dd % 2);
        for (var i = 0; i < n; i++) add({ type: 'expense', amount: round(25000 + r() * 90000, 1000), wallet: w(), cat: 1, date: date, note: pick(meals) });
        if (r() < 0.7) add({ type: 'expense', amount: round(30000 + r() * 30000, 1000), wallet: w(), cat: 17, date: date, note: pick(cafes) });
        if (dd % 3 === 0) add({ type: 'expense', amount: round(20000 + r() * 130000, 1000), wallet: w(), cat: 2, date: date, note: pick(rides) });
        if (dd === 10) add({ type: 'expense', amount: 850000, wallet: 2, cat: 4, date: date, note: 'Tiền điện' });
        if (dd === 12) add({ type: 'expense', amount: 220000, wallet: 2, cat: 4, date: date, note: 'Internet FPT' });
        if (dd === 14 || dd === 22) add({ type: 'expense', amount: round(300000 + r() * 700000, 10000), wallet: 2, cat: 5, date: date, note: pick(['Áo sơ mi', 'Giày thể thao', 'Mỹ phẩm', 'Đồ gia dụng']) });
        if (dd === 2 || dd === 8 || dd === 19) add({ type: 'expense', amount: round(100000 + r() * 150000, 10000), wallet: 3, cat: 6, date: date, note: pick(['Xem phim', 'Karaoke cuối tuần', 'Game nạp thẻ']) });
        if (dd === 17) add({ type: 'expense', amount: 180000, wallet: 1, cat: 7, date: date, note: 'Thuốc cảm' });
        if (dd === 9 || dd === 18 || dd === 27) add({ type: 'income', amount: round(800000 + r() * 1600000, 10000), wallet: 3, cat: 14, date: date, note: pick(['Bán hàng online', 'Khách lẻ trả tiền', 'Đơn hàng sỉ']) });
      }
    }
    var cm = U.curMonth(), pm = U.addMonthKey(cm, -1);
    add({ type: 'transfer', amount: 2000000, wallet: 2, toWallet: 1, date: pm + '-06', note: 'Rút tiền mặt' });
    add({ type: 'transfer', amount: 500000, wallet: 2, toWallet: 3, date: cm + '-03' <= today ? cm + '-03' : pm + '-28', note: 'Nạp MoMo' });
    add({ type: 'expense', amount: 2000000, wallet: 2, cat: 8, date: U.addDays(today, 3), note: 'Đóng học phí khoá tiếng Anh' });
    /* công nợ */
    function debt(id, kind, who, amount, startAgo, dueOff, w, note) {
      var start = U.addDays(today, -startAgo);
      d.debts.push({ id: id, kind: kind, who: who, principal: amount, start: start, due: dueOff == null ? '' : U.addDays(today, dueOff), note: note || '' });
      if (w) add({ type: kind === 'lend' ? 'debt_out' : 'debt_in', amount: amount, wallet: w, debt: id, date: start, note: '', open: true });
    }
    function pay(id, kind, amount, ago, w) { add({ type: kind === 'lend' ? 'debt_in' : 'debt_out', amount: amount, wallet: w, debt: id, date: U.addDays(today, -ago), note: '' }); }
    debt(1, 'lend', 'Anh Tuấn', 5000000, 24, 6, 2, 'Cho mượn sửa xe'); pay(1, 'lend', 2000000, 10, 1);
    debt(2, 'lend', 'Minh', 1500000, 33, -3, 1, 'Mượn đóng tiền trọ');
    debt(3, 'borrow', 'Chị Lan', 10000000, 40, 60, 2, 'Vay vốn nhập hàng'); pay(3, 'borrow', 4000000, 15, 2);
    debt(4, 'borrow', 'Cô Hạnh', 3000000, 75, -30, 1, 'Vay lo việc gia đình'); pay(4, 'borrow', 3000000, 35, 1);
    /* ngân sách tháng này và tháng trước */
    var spent = function (mkk, cat) { return d.tx.filter(function (t) { return t.type === 'expense' && t.cat === cat && U.mkey(t.date) === mkk; }).reduce(function (a, t) { return a + t.amount; }, 0); };
    [pm, cm].forEach(function (mkk) {
      var cur = mkk === cm;
      var sGl = spent(mkk, 6), sCf = spent(mkk, 17);
      [[1, 4000000], [2, 1000000], [5, 1500000], [4, 1500000], [6, sGl ? Math.max(200000, round(sGl * 0.85, 10000)) : 300000], [17, sCf ? Math.max(200000, Math.ceil(sCf / 0.88 / 10000) * 10000) : 500000]].forEach(function (b) {
        d.budgets.push({ id: ++seq, month: mkk, cat: b[0], amount: b[1] });
      });
      void cur;
    });
    /* mục tiêu tiết kiệm: mỗi lần góp là một giao dịch chuyển ví sang ví mục tiêu */
    function give(wid, amount, ago) { add({ type: 'transfer', amount: amount, wallet: 2, toWallet: wid, date: U.addDays(today, -ago), note: '' }); }
    give(5, 5000000, 120); give(5, 4000000, 75); give(5, 3500000, 28);
    give(6, 4000000, 90); give(6, 3000000, 45); give(6, 2000000, 12);
    give(7, 3000000, 150); give(7, 3000000, 100);
    d.goals = [
      { id: 1, wallet: 5, name: 'Quỹ khẩn cấp', target: 20000000, date: '', color: 'w3', icon: 'shield', achievedAt: '', celebrated: false, archived: false },
      { id: 2, wallet: 6, name: 'Mua xe máy', target: 30000000, date: U.addMonths(today, 6), color: 'w2', icon: 'bike', achievedAt: '', celebrated: false, archived: false },
      { id: 3, wallet: 7, name: 'Du lịch Đà Lạt', target: 6000000, date: U.addDays(today, 40), color: 'w4', icon: 'plane', achievedAt: U.addDays(today, -100), celebrated: true, archived: false }
    ];
    /* định kỳ: next tính sau hôm nay */
    function rule(o) { o.end = o.end || ''; o.paused = !!o.paused; o.toWallet = null; o.idx = 0; o.idx = Q.firstIdxFrom(o, U.addDays(today, 1)); d.rec.push(o); }
    rule({ id: 1, type: 'income', amount: 15000000, wallet: 2, cat: 12, note: 'Lương tháng', freq: 'monthly', start: U.addMonthKey(tmr, -5) + '-05' });
    rule({ id: 2, type: 'expense', amount: 4500000, wallet: 2, cat: 3, note: 'Tiền nhà tháng', freq: 'monthly', start: U.addMonthKey(tmr, -5) + '-01' });
    rule({ id: 3, type: 'expense', amount: 150000, wallet: 3, cat: 4, note: 'Gói cước điện thoại', freq: 'monthly', start: U.addMonthKey(tmr, -5) + '-15' });
    rule({ id: 4, type: 'expense', amount: 300000, wallet: 2, cat: 8, note: 'Học tiếng Anh', freq: 'weekly', start: U.addDays(today, -56), paused: true });
    /* chỉnh số dư đầu kỳ để số dư hiện tại đúng như mô tả */
    var target = { 1: 2000000, 2: 30000000, 3: 500000, 4: 0, 5: 0, 6: 0, 7: 0 };
    d.wallets.forEach(function (wl) { wl.opening = 0; });
    d.wallets.forEach(function (wl) { wl.opening = target[wl.id] - CB.Q.balance(d, wl); });
    d.skew = 0;
    d.seq = seq + 500;
    d.lastWallet = 1;
    return d;
  };

  /* ---------- truy vấn ---------- */
  var Q = (CB.Q = {});
  Q.wallet = function (d, id) { return d.wallets.filter(function (w) { return w.id === id; })[0]; };
  Q.cat = function (d, id) { return d.cats.filter(function (c) { return c.id === id; })[0]; };
  Q.debt = function (d, id) { return d.debts.filter(function (c) { return c.id === id; })[0]; };
  Q.delta = function (t, wid) {
    var a = t.amount, v = 0;
    if (t.type === 'income' || t.type === 'debt_in') { if (t.wallet === wid) v += a; }
    else if (t.type === 'expense' || t.type === 'debt_out') { if (t.wallet === wid) v -= a; }
    else if (t.type === 'transfer') { if (t.wallet === wid) v -= a; if (t.toWallet === wid) v += a; }
    return v;
  };
  Q.balance = function (d, w) {
    return d.tx.reduce(function (s, t) { return s + Q.delta(t, w.id); }, w.opening || 0);
  };
  Q.txCount = function (d, wid) { return d.tx.filter(function (t) { return t.wallet === wid || t.toWallet === wid; }).length; };
  Q.catCount = function (d, cid) { return d.tx.filter(function (t) { return t.cat === cid; }).length; };
  Q.inRange = function (t, from, to) { return t.date >= from && t.date <= to; };
  Q.sum = function (d, from, to) {
    var inc = 0, exp = 0;
    d.tx.forEach(function (t) {
      if (!Q.inRange(t, from, to)) return;
      if (t.type === 'income') inc += t.amount; else if (t.type === 'expense') exp += t.amount;
    });
    return { income: inc, expense: exp };
  };
  Q.byCat = function (d, from, to, type) {
    var m = {};
    d.tx.forEach(function (t) { if (t.type === type && Q.inRange(t, from, to)) { m[t.cat] = m[t.cat] || { cat: t.cat, amount: 0, count: 0 }; m[t.cat].amount += t.amount; m[t.cat].count++; } });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.amount - a.amount; });
  };
  Q.debtInfo = function (d, debt) {
    var paid = d.tx.filter(function (t) { return t.debt === debt.id && !t.open; }).reduce(function (s, t) { return s + t.amount; }, 0);
    var rem = debt.principal - paid, today = U.today(), st = 'open', over = 0, left = null;
    if (rem <= 0) st = 'done';
    else if (debt.due) { var df = U.dayDiff(today, debt.due); if (df > 0) { st = 'overdue'; over = df; } else left = -df; }
    return { paid: paid, remaining: Math.max(rem, 0), status: st, over: over, left: left };
  };
  Q.overdueCount = function (d) { return d.debts.filter(function (x) { return Q.debtInfo(d, x).status === 'overdue'; }).length; };
  Q.budgetsOf = function (d, mk) { return d.budgets.filter(function (b) { return b.month === mk; }); };
  Q.spentCat = function (d, mk, cid) {
    var r = U.mrange(mk);
    return d.tx.filter(function (t) { return t.type === 'expense' && t.cat === cid && Q.inRange(t, r[0], r[1]); }).reduce(function (s, t) { return s + t.amount; }, 0);
  };
  /* ví thường (không gồm ví mục tiêu) còn dùng, kèm ví includeId nếu đang chọn */
  Q.walletOptions = function (d, includeId) { return d.wallets.filter(function (w) { return w.kind !== 'goal' && (!w.archived || w.id === includeId); }); };
  Q.goalOptions = function (d) { return d.goals.filter(function (g) { return !g.archived; }).map(function (g) { return Q.wallet(d, g.wallet); }); };
  Q.goal = function (d, id) { return d.goals.filter(function (g) { return g.id === id; })[0]; };
  Q.goalSaved = function (d, g) { return Q.balance(d, Q.wallet(d, g.wallet)); };
  Q.goalInfo = function (d, g) {
    var saved = Q.goalSaved(d, g), today = U.today(), pct = g.target ? Math.max(0, Math.min(100, Math.floor(saved / g.target * 100))) : 0;
    var done = saved >= g.target, over = !done && g.date && g.date < today, months = null, need = null;
    if (!done && g.date && !over) { months = Math.max(1, Math.ceil(U.dayDiff(g.date, today) / 30.4375)); need = Math.ceil((g.target - saved) / months); }
    return { saved: saved, pct: pct, done: done, over: over, months: months, need: need, missing: Math.max(0, g.target - saved) };
  };
  Q.goalTx = function (d, g) { return d.tx.filter(function (t) { return t.toWallet === g.wallet || t.wallet === g.wallet; }); };
  Q.nextColor = function (d) {
    var used = d.wallets.filter(function (w) { return w.kind !== 'goal'; }).map(function (w) { return w.color; });
    return CB.WCOLORS.filter(function (c) { return used.indexOf(c) < 0; })[0] || 'w1';
  };
  Q.monthCount = function (d, wid) { var r = U.mrange(U.curMonth()); return d.tx.filter(function (t) { return (t.wallet === wid || t.toWallet === wid) && t.date >= r[0] && t.date <= r[1]; }).length; };

  /* ---------- định kỳ: lần thứ k của luật r; chỉ số idx là lần kế tiếp chưa ghi ---------- */
  Q.occ = function (r, k) {
    if (r.freq === 'daily') return U.addDays(r.start, k);
    if (r.freq === 'weekly') return U.addDays(r.start, 7 * k);
    return U.addMonths(r.start, k);
  };
  Q.firstIdxFrom = function (r, date) { var k = 0; while (Q.occ(r, k) < date && k < 20000) k++; return k; };
  Q.next = function (r) { return Q.occ(r, r.idx); };
  Q.ended = function (r) { return !!(r.end && Q.next(r) > r.end); };
  Q.recDesc = function (r) {
    if (r.freq === 'daily') return 'Hằng ngày';
    if (r.freq === 'weekly') return 'Hằng tuần, ' + U.WD[U.parse(r.start).getDay()];
    return 'Hằng tháng, ngày ' + (+r.start.slice(8));
  };
  CB.runRecurring = function (d) {
    var today = U.today(), n = 0;
    d.rec.forEach(function (r) {
      if (r.paused) return;
      var c = 0;
      while (c < 60) {
        var nx = Q.occ(r, r.idx);
        if (nx > today || (r.end && nx > r.end)) break;
        d.seq = (d.seq || 1000) + 1;
        d.tx.push({ id: d.seq, type: r.type, amount: r.amount, wallet: r.wallet, toWallet: r.toWallet || null, cat: r.cat || null, debt: null, date: nx, note: r.note, rec: r.id });
        r.idx++; c++; n++;
      }
    });
    return n;
  };
})();
