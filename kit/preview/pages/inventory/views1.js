/* Màn: đăng nhập, đăng ký, bắt đầu, tổng quan, bán tại quầy (POS), đơn hàng. */

function dcard(title, right, body) { return '<div class="card dcard"><div class="dcard-h"><h3>' + title + '</h3><span class="sp"></span>' + (right || '') + '</div>' + body + '</div>'; }
function orderBadge(o) { return o.status === 'done' ? badge('Hoàn thành', 'success') : badge('Đã huỷ'); }
function methodName(m) { return m === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'; }
function skeletonPage(head) { return head + '<div class="kpis">' + [1, 2, 3, 4].map(function () { return '<div class="card kpi"><div class="skel" style="width:50%"></div><div class="skel" style="height:28px;margin:16px 0;width:70%"></div><div class="skel" style="width:40%"></div></div>'; }).join('') + '</div><div class="card card-b"><div class="skel" style="height:240px"></div></div>'; }

/* ---------- Auth (ảnh 07) ---------- */
function authShell(title, lead, body) {
  var perks = ['Bán tại quầy, in phiếu cho khách', 'Biết ngay mặt hàng sắp hết', 'Kiểm kho và cân bằng chênh lệch', 'Xem doanh thu, lãi gộp theo kỳ'];
  return '<div class="auth"><div class="auth-left"><div class="auth-logo">' + ico('pkg') + '</div><h1>Quản lý bán hàng</h1><p>Bán hàng, nhập hàng và theo dõi tồn kho cho cửa hàng nhỏ.</p><ul>' + perks.map(function (t) { return '<li><span class="tick">' + ico('check') + '</span>' + t + '</li>'; }).join('') + '</ul></div>' +
    '<div class="auth-right"><div class="auth-form"><h2>' + title + '</h2><p class="lead">' + lead + '</p>' + body + '</div></div></div>';
}
function pwField(id, label, val, auto, hint) {
  return field(id, label, '<div class="pw"><input class="input" id="' + id + '" type="password" autocomplete="' + auto + '" value="' + val + '"><button type="button" data-act="togglePw" data-id="' + id + '" aria-label="Hiện hoặc ẩn mật khẩu">' + ico('eye', 's') + '</button></div>', hint);
}
A.togglePw = function (el) { var i = document.getElementById(el.dataset.id); i.type = i.type === 'password' ? 'text' : 'password'; el.innerHTML = ico(i.type === 'password' ? 'eye' : 'eyeoff', 's'); };
V['/sign-in'] = function () {
  return authShell('Đăng nhập', 'Nhập tài khoản để vào cửa hàng.',
    '<form data-submit="signIn" novalidate>' + field('si-user', 'Tên đăng nhập', '<input class="input" id="si-user" autocomplete="username" value="demo">') + pwField('si-pass', 'Mật khẩu', 'demo123', 'current-password') +
    '<p class="err" id="si-err" role="alert"></p><div class="auth-btns"><button class="btn primary" type="submit" id="si-btn">Đăng nhập</button></div></form>' +
    '<p class="hint" style="margin-top:24px">Tài khoản mẫu demo / demo123.</p>');
};
A.signIn = function () {
  clearErrs(); var u = $('#si-user').value.trim().toLowerCase(), p = $('#si-pass').value, bad = false;
  $('#si-err').textContent = '';
  if (!u) { setErr('si-user', 'Hãy nhập tên đăng nhập.'); bad = true; }
  if (!p) { setErr('si-pass', 'Hãy nhập mật khẩu.'); bad = true; }
  if (bad) return;
  var b = $('#si-btn'); b.disabled = true; b.textContent = 'Đang đăng nhập…';
  var valid=DB.account.login===u&&DB.account.password===p;
  if(!valid){$('#si-err').textContent='Tên đăng nhập hoặc mật khẩu không đúng.';b.disabled=false;b.textContent='Đăng nhập';return;}
  SK.signedIn=true;save();go('/');
};

/* ---------- Tổng quan (ảnh 06) ---------- */
function topSelling(os) {
  var agg = {};
  os.forEach(function (o) { o.lines.forEach(function (l) { var a = agg[l.pid] || (agg[l.pid] = { pid: l.pid, name: l.name, sku: l.sku, price: l.price, qty: 0, disc: 0, rev: 0, pr: 0 }); a.qty += l.qty; a.disc += l.disc || 0; a.rev += l.price * l.qty - (l.disc || 0); a.pr += (l.price - l.cost) * l.qty - (l.disc || 0); }); });
  return Object.keys(agg).map(function (k) { return agg[k]; });
}
function salesRowsHtml(list) {
  return list.map(function (a, i) { var p = prod(a.pid); return '<tr><td>' + (i + 1) + '</td><td><div class="ident">' + lav(a.name, p ? p.cat : 0) + '<span class="cell-name">' + esc(a.name) + '<span class="sub">' + a.sku + '</span></span></div></td><td class="num">' + vnd(a.price) + '</td><td class="num">' + a.qty + '</td><td class="num">' + (a.disc ? vnd(a.disc) : '0 ₫') + '</td><td class="num"><b>' + vnd(a.rev) + '</b></td></tr>'; }).join('');
}
V['/'] = function () {
  var k = ui.rng.dash.k, head = pageHead('Tổng quan', 'Tình hình bán hàng và tồn kho của ' + DB.shop, dateBtn('dash'));
  if (SK.state === 'loading') return skeletonPage(head);
  if (SK.state === 'error') return head + '<div class="card">' + errBox() + '</div>';
  var empty = SK.state === 'empty';
  var r = rngOf('dash'), cur = periodStats(r), prv = periodStats(prevRange(r));
  var kp = '<div class="kpis">' + kpiCard('orange', 'dollar', 'Doanh thu', vnd(cur.rev), cmpHtml(cur.rev, prv.rev, k), '/sales') +
    kpiCard('violet', 'rtext', 'Số hoá đơn', fmtN(cur.cnt), cmpHtml(cur.cnt, prv.cnt, k), '/sales') +
    kpiCard('blue', 'dollar', 'Trung bình mỗi hoá đơn', vnd(cur.avg), cmpHtml(cur.avg, prv.avg, k), '/sales') +
    (kpiCard('green', 'percent', 'Lãi gộp', vnd(cur.profit), cmpHtml(cur.profit, prv.profit, k), '/reports')) + '</div>';
  var ob = '';
  if (SK.onboard) {
    var st = [['p', 'Thêm sản phẩm', 'Tên, giá bán, giá nhập', '#/products?add=1'], ['n', 'Nhập hàng', 'Tạo phiếu nhập đầu tiên', '#/stock/new?type=in'], ['s', 'Lập hoá đơn đầu tiên', 'Mở màn Bán tại quầy', '#/sales/new']];
    ob = '<div class="card card-b" style="margin-bottom:20px"><div class="row"><div class="sp"><h3 style="font-size:18px;font-weight:600">Bắt đầu với 3 bước</h3><p class="muted" style="margin:0">Làm lần lượt để cửa hàng sẵn sàng bán.</p></div><button class="btn ghost sm" data-act="obHide">Ẩn</button></div><div class="steps">' +
      st.map(function (x, i) { var d = SK.ob[x[0]]; return '<a class="step ' + (d ? 'done' : '') + '" href="' + x[3] + '"><b>' + (d ? ico('check', 's') : '<span class="badge primary">' + (i + 1) + '</span>') + x[1] + '</b><span class="muted">' + x[2] + '</span></a>'; }).join('') + '</div></div>';
  }
  var pts = chartPoints(cur.os, r, true);
  var chart = '<div class="card card-b"><div class="row"><h3 style="font-size:18px;font-weight:600" class="sp">Doanh thu theo ngày</h3></div>' + (cur.cnt ? lineChart('dash', pts, false) : emptyBox({ t: 'Chưa có đơn trong kỳ này.', d: 'Chọn kỳ khác hoặc tạo đơn ở màn Bán tại quầy.' }, 'chart')) + '</div>';
  var pay = '<div class="card card-b"><h3 style="font-size:18px;font-weight:600">Thanh toán</h3>' + donutChart(cur) + '</div>';
  var q = norm(ui.dash.q), tops = topSelling(cur.os).sort(function (a, b) { return b.rev - a.rev; }).filter(function (a) { return !q || norm(a.name).indexOf(q) >= 0; }).slice(0, 8);
  var tbl = dcard('Bán chạy', searchBox('dash-q', ui.dash.q, 'Tìm sản phẩm'), tops.length ?
    '<div class="tbl-wrap"><table><thead><tr><th>STT</th><th>Sản phẩm</th><th class="num">Giá bán</th><th class="num">Đã bán</th><th class="num">Giảm giá</th><th class="num">Doanh thu</th></tr></thead><tbody>' + salesRowsHtml(tops) + '</tbody></table></div>' :
    emptyBox({ t: q ? 'Không tìm thấy sản phẩm.' : 'Chưa có sản phẩm nào bán trong kỳ này.', d: q ? 'Thử từ khoá khác.' : 'Đổi khoảng ngày để xem kỳ khác.' }, 'pkg'));
  var low = empty ? [] : DB.products.filter(function (p) { return p.active && stStatus(p) !== 'ok'; }).sort(function (a, b) { return a.qty - b.qty; });
  var lowCard = '<div class="card card-b"><div class="row" style="margin-bottom:16px"><h3 style="font-size:18px;font-weight:600" class="sp">Sắp hết hàng</h3><a class="btn sm" href="#/stock/new?type=in&low=1">Tạo phiếu nhập</a></div>' +
    (low.length ? low.slice(0, 6).map(function (p) { return '<div class="list-row">' + lav(p.name, p.cat) + '<div class="sp"><a href="#/stock?f=low&p=' + p.id + '" class="cell-name">' + esc(p.name) + '</a><div class="muted small">Ngưỡng ' + p.thr + ' ' + esc(p.unit) + '</div></div><b class="num">' + p.qty + '</b>' + stBadge(p) + '</div>'; }).join('') + '<div style="margin-top:16px"><a href="#/stock?f=low">Xem tất cả trong Tồn kho</a></div>' : '<p class="muted" style="margin:0">Tất cả sản phẩm đều đủ hàng.</p>') + '</div>';
  var recent = (empty ? [] : DB.orders.slice().sort(function (a, b) { return b.id - a.id; })).slice(0, 5);
  var rec = dcard('Hoá đơn gần đây', '<a class="btn sm ghost" href="#/sales">Xem tất cả</a>', recent.length ? '<div class="tbl-wrap"><table class="t-sm"><thead><tr><th>Mã hoá đơn</th><th>Khách</th><th class="num">Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>' +
    recent.map(function (o) { return '<tr class="click" data-act="openOrder" data-id="' + o.id + '"><td class="cell-name">' + o.code + '<span class="sub muted small" style="display:block">' + fdt(o.ts) + '</span></td><td>' + esc(o.customerName || 'Khách lẻ') + '</td><td class="num">' + vnd(o.total) + '</td><td>' + orderBadge(o) + '</td></tr>'; }).join('') + '</tbody></table></div>' : emptyBox({ t: 'Chưa có hoá đơn nào.', d: 'Vào "Bán tại quầy" để tạo đơn đầu tiên.' }, 'receipt'));
  return head + ob + kp + '<div class="grid-charts">' + chart + pay + '</div>' + tbl + '<div class="grid-two">' + lowCard + rec + '</div>';
};
A['in:dash-q'] = function (el) { ui.dash.q = el.value; render(); };
A.obHide = function () { SK.onboard = false; save(); render(); };
A.openOrder = function (el) { go('/sales', { id: el.dataset.id }); };

/* ---------- POS ---------- */
function cartInit() { if (!ui.cart) ui.cart = { lines: [], discVal: '', discType: 'd', method: 'cash', paid: '', q: '', cat: 'all', flash: 0, cust: 0, promo: 0 }; return ui.cart; }
function cartCalc(c) {
  var sub=c.lines.reduce(function(sum,line){return sum+(prod(line.pid)?.price||0)*line.qty;},0), err='', disc=0;
  var offer=c.promo?byId(DB.promotions,c.promo):null, manual=parseMoney(c.discVal);
  if(c.promo){
    err=promotionProblem(offer,sub);
    if(!err)disc=offer.type==='percent'?Math.round(sub*offer.value/100):Math.min(sub,offer.value);
  }else if(manual){
    if(c.discType==='%'){
      if(manual>100)err='Giảm giá tối đa 100%.';
      else disc=Math.round(sub*manual/100);
    }else if(manual>sub)err='Giảm giá không vượt quá tổng tiền hàng.';
    else disc=manual;
  }
  var total=sub-disc, paid=parseMoney(c.paid);
  return {sub:sub,disc:disc,total:total,err:err,paid:paid,change:paid!=null?paid-total:null,promotion:err?null:offer};
}
V['/sales/new'] = function () {
  var c = cartInit(), head = pageHead('Bán tại quầy', 'Chọn sản phẩm để thêm vào giỏ, rồi thanh toán.');
  var gt = SK.state, list = DB.products.filter(function (p) { return p.active; });
  if (c.cat !== 'all') list = list.filter(function (p) { return String(p.cat) === c.cat; });
  if (c.q) list = list.filter(function (p) { return norm(p.name + ' ' + p.sku).indexOf(norm(c.q)) >= 0; });
  if (gt === 'empty') list = [];
  var grid;
  if (gt === 'loading') grid = '<div class="pos-grid">' + [1, 2, 3, 4, 5, 6].map(function () { return '<div class="pcard"><div class="skel" style="width:48px;height:48px"></div><div class="skel"></div><div class="skel" style="width:60%"></div></div>'; }).join('') + '</div>';
  else if (gt === 'error') grid = '<div class="card">' + errBox() + '</div>';
  else if (!list.length) grid = '<div class="card">' + emptyBox({ t: gt === 'empty' || !DB.products.length ? 'Chưa có sản phẩm nào.' : 'Không tìm thấy sản phẩm.', d: 'Thêm sản phẩm ở mục "Sản phẩm" hoặc đổi từ khoá tìm.' }, 'pkg') + '</div>';
  else grid = '<div class="pos-grid">' + list.map(function (p) {
    var inc = c.lines.filter(function (l) { return l.pid === p.id; })[0], out = p.qty <= 0;
    return '<button class="pcard ' + (out ? 'off' : '') + '" data-act="addCart" data-id="' + p.id + '" ' + (out ? 'disabled' : '') + '>' + (inc ? '<span class="inc">' + inc.qty + '</span>' : '') +
      lav(p.name, p.cat, 'lg') + '<span class="nm">' + esc(p.name) + '</span><span class="pr">' + vnd(p.price) + '</span><span class="st">' + (out ? 'Hết hàng' : 'Còn ' + p.qty + ' ' + esc(p.unit)) + ' ' + (out ? '' : stBadge(p)) + '</span></button>';
  }).join('') + '</div>';
  var catChips = chips([['all', 'Tất cả']].concat(DB.categories.map(function (x) { return [String(x.id), x.name]; })), c.cat, 'posCat');
  var left = '<div class="pos-left">' + searchBox('pos-q', c.q, 'Tìm theo tên hoặc mã SKU') + '<div style="margin:16px 0">' + catChips + '</div><div class="pos-grid-wrap">' + grid + '</div></div>';
  var calc = cartCalc(c), n = c.lines.reduce(function (a, l) { return a + l.qty; }, 0), cu = c.cust ? cust(c.cust) : null;
  var lines = c.lines.length ? c.lines.map(function (l) {
    var p = prod(l.pid), max = l.qty >= p.qty;
    return '<div class="cart-line ' + (c.flash === l.pid ? 'flash' : '') + '"><div class="row"><div class="sp"><b style="font-weight:500">' + esc(p.name) + '</b><div class="muted small">' + vnd(p.price) + ' / ' + esc(p.unit) + '</div></div><button class="btn ghost icon sm" data-act="rmCart" data-id="' + p.id + '" aria-label="Xoá dòng">' + ico('trash', 's') + '</button></div>' +
      '<div class="row" style="margin-top:8px"><div class="stepper"><button data-act="decCart" data-id="' + p.id + '" aria-label="Giảm" ' + (l.qty <= 1 ? 'disabled' : '') + '>' + ico('minus', 's') + '</button><input id="qty-' + p.id + '" data-in="cartQty" data-id="' + p.id + '" value="' + l.qty + '" inputmode="numeric" aria-label="Số lượng"><button data-act="incCart" data-id="' + p.id + '" aria-label="Tăng" ' + (max ? 'disabled' : '') + '>' + ico('plus', 's') + '</button></div>' +
      (max ? '<span class="badge warn">Chỉ còn ' + p.qty + '</span>' : '') + '<span class="sp"></span><b class="num">' + vnd(p.price * l.qty) + '</b></div></div>';
  }).join('') : '<div class="empty">' + ico('cart') + '<b>Giỏ hàng trống</b>Bấm vào sản phẩm bên trái để thêm vào giỏ.</div>';
  var short = calc.paid != null && calc.paid < calc.total;
  var foot = '<div class="cart-foot"><div class="row"><span class="muted">Tạm tính</span><span class="sp"></span><span class="num">' + vnd(calc.sub) + '</span></div>' + promotionOptions(c,calc.sub)+
    '<div class="row" style="margin-bottom:' + (calc.err ? 4 : 8) + 'px"><span class="muted">Giảm giá</span><span class="sp"></span><input class="input sm num" style="width:112px" id="disc-v" data-in="discV" data-money value="' + esc(c.discVal) + '" inputmode="numeric" placeholder="0" aria-label="Giảm giá"><button class="btn sm" data-act="discType" style="width:40px" aria-label="Đổi đơn vị giảm giá">' + (c.discType === '%' ? '%' : '₫') + '</button></div>' + (calc.err ? '<p class="err" style="margin:0 0 8px">' + calc.err + '</p>' : '') +
    (calc.promotion?'<p class="muted">Mức giảm khuyến mại '+vnd(calc.disc)+'</p>':'')+
    (cu&&DB.loyalty.enabled?'<p class="muted">'+fmtN(custStats(cu).points)+' điểm hiện có · +'+pointsFor(calc.total)+' điểm sau thanh toán</p>':'')+
    '<div class="row" style="margin:12px 0"><b style="font-size:16px">Khách cần trả</b><span class="sp"></span><b class="num" style="font-size:24px;line-height:32px;font-weight:600">' + vnd(calc.total) + '</b></div>' +
    '<div class="seg"><button class="btn ' + (c.method === 'cash' ? 'on' : '') + '" data-act="payM" data-v="cash" aria-pressed="' + (c.method === 'cash') + '">Tiền mặt</button><button class="btn ' + (c.method === 'transfer' ? 'on' : '') + '" data-act="payM" data-v="transfer" aria-pressed="' + (c.method === 'transfer') + '">Chuyển khoản</button></div>' +
    (c.method === 'cash' ? '<div class="row"><span class="muted">Khách đưa</span><span class="sp"></span><input class="input sm num" style="width:144px" id="paid-v" data-in="paidV" data-money value="' + esc(c.paid) + '" inputmode="numeric" placeholder="0" aria-label="Khách đưa"></div><div class="row"><span class="muted">' + (short ? 'Còn thiếu' : 'Tiền thừa') + '</span><span class="sp"></span><b class="num" style="color:' + (short ? 'var(--color-danger)' : 'inherit') + '">' + (calc.paid == null ? '0 ₫' : vnd(Math.abs(calc.change))) + '</b></div>' : '') +
    '<button class="btn primary lg" data-act="pay" style="margin-top:8px" ' + (!c.lines.length || calc.err || (c.method === 'cash' && short) ? 'disabled' : '') + '>Thanh toán</button></div>';
  var custRow = '<div class="row"><button class="cust-btn" id="cust-btn" data-act="custOpen" aria-haspopup="dialog">' + ico('user', 's') + '<span class="sp ' + (cu ? '' : 'muted') + '">' + (cu ? esc(cu.name) + (cu.phone ? ' · ' + fmtPhone(cu.phone) : '') : 'Khách lẻ') + '</span>' + ico('down', 's') + '</button>' + (cu ? '<button class="btn ghost icon" data-act="custClear" aria-label="Bỏ chọn khách">' + ico('x', 's') + '</button>' : '') + '</div>';
  var cart = '<div class="card cart" id="cart"><div class="cart-h"><div class="row"><h3 class="sp">Hoá đơn' + (n ? ' (' + n + ')' : '') + '</h3>' + (c.lines.length ? '<button class="btn ghost sm" data-act="clearCart">Xoá hết</button>' : '') + '</div>' + custRow + '</div><div class="cart-lines" id="cart-lines" data-keep>' + lines + '</div>' + foot + '</div>';
  return head + '<div class="pos">' + left + cart + '</div><div class="pos-bar"><button class="btn primary" data-act="scrollCart">' + ico('cart') + ' Xem giỏ (' + n + ') ' + vnd(calc.total) + '</button></div>';
};
A.scrollCart = function () { var e = $('#cart'); if (e) e.scrollIntoView({ behavior: 'smooth' }); };
A['in:pos-q'] = function (el) { cartInit().q = el.value; render(); };
A.posCat = function (el) { cartInit().cat = el.dataset.v; render(); };
A.addCart = function (el) {
  var c = cartInit(), p = prod(+el.dataset.id), l = c.lines.filter(function (x) { return x.pid === p.id; })[0];
  if (l) { if (l.qty >= p.qty) { toast('Chỉ còn ' + p.qty + ' ' + p.unit + ' ' + p.name + '.', true); return; } l.qty++; } else c.lines.push({ pid: p.id, qty: 1 });
  c.flash = p.id; render(); setTimeout(function () { if (ui.cart) ui.cart.flash = 0; }, 700);
};
A.incCart = function (el) { var c = cartInit(), l = c.lines.filter(function (x) { return x.pid === +el.dataset.id; })[0], p = prod(l.pid); if (l.qty < p.qty) l.qty++; render(); };
A.decCart = function (el) { var l = cartInit().lines.filter(function (x) { return x.pid === +el.dataset.id; })[0]; if (l.qty > 1) l.qty--; render(); };
A.rmCart = function (el) { var c = cartInit(); c.lines = c.lines.filter(function (x) { return x.pid !== +el.dataset.id; }); render(); };
A.clearCart = function () { var cart=cartInit();cart.lines=[];cart.promo=0;cart.discVal='';render(); };
A.cartQty = function (el) { var l = cartInit().lines.filter(function (x) { return x.pid === +el.dataset.id; })[0], p = prod(l.pid); var v = parseInt(el.value.replace(/\D/g, ''), 10); if (!v || v < 1) return; if (v > p.qty) { v = p.qty; toast('Chỉ còn ' + p.qty + ' ' + p.unit + '.', true); } l.qty = v; render(); };
A.discV = function (el) { var cart=cartInit();cart.discVal=el.value;cart.promo=0;render(); };
A.paidV = function (el) { cartInit().paid = el.value; render(); };
A.discType = function () { var c = cartInit(); c.discType = c.discType === '%' ? 'd' : '%'; render(); };
A.payM = function (el) { cartInit().method = el.dataset.v; render(); };
A.pay = function () {
  var c=cartInit(),calc=cartCalc(c);
  if(!c.lines.length||calc.err||(c.method==='cash'&&calc.paid!=null&&calc.paid<calc.total))return;
  if(c.lines.some(function(line){var p=prod(line.pid);return !p?.active||!Number.isSafeInteger(line.qty)||line.qty<1||line.qty>p.qty;}))
    return toast('Tồn kho hoặc trạng thái bán đã thay đổi. Kiểm tra lại số lượng.',true);
  var o = createOrder(c, calc), given = c.method === 'cash' && calc.paid != null ? calc.paid : null; SK.ob.s = true; save();
  var desc = 'Tổng tiền <b>' + vnd(o.total) + '</b>' + (o.customerName ? '<br>Khách: ' + esc(o.customerName) + (o.customerPhone ? ' · ' + fmtPhone(o.customerPhone) : '') : '<br>Khách lẻ') + (o.points?'<br>Đã tích '+fmtN(o.points)+' điểm':'') + (given != null && given > o.total ? '<br>Tiền thừa: <b>' + vnd(given - o.total) + '</b>' : '');
  openDialog({ title: 'Đã tạo hoá đơn ' + o.code, desc: desc, buttons: [{ label: 'Xem hoá đơn', run: function () { go('/sales', { id: o.id }); } }, { label: 'Bán tiếp', run: function () {} }, { label: 'In phiếu', primary: true, run: function () { openPrint(o.id, given); return false; } }], onCancel: function () {} });
  ui.cart = null; render();
};
/* chọn khách trong giỏ */
A.custOpen = function (el) { var b = el.getBoundingClientRect(); openPop('cust', el, { w: b.width, label: 'Chọn khách hàng', q: '', adding: false, name: '', phone: '', force: false }); };
A.custClear = function () { cartInit().cust = 0; render(); };
POPS.cust = function (p) {
  var q = norm(p.q.trim()), digits = p.q.replace(/\D/g, '');
  var list = DB.customers.filter(function (c) { return !q || norm(c.name).indexOf(q) >= 0 || (digits && c.phone.indexOf(digits) >= 0); }).slice(0, 6);
  var h = '<div class="pill-wrap" style="margin-bottom:8px">' + ico('search') + '<input class="pill-in" id="cust-q" data-in="custq" value="' + esc(p.q) + '" placeholder="Tìm theo tên hoặc số điện thoại" aria-label="Tìm khách hàng" autocomplete="off"></div>';
  if (p.adding) {
    return h + '<h4>Thêm khách hàng</h4><div style="padding:0 8px 8px">' + field('cp-name', 'Tên *', '<input class="input" id="cp-name" value="' + esc(p.name) + '">') + field('cp-phone', 'Điện thoại', '<input class="input" id="cp-phone" inputmode="tel" value="' + esc(p.phone) + '">') + '<div class="row"><button class="btn primary" data-act="custAddSave">Thêm</button><button class="btn" data-act="custAddCancel">Huỷ</button></div></div>';
  }
  h += '<button class="it ' + (!cartInit().cust ? 'chk' : '') + '" data-act="custPick" data-id="0"><span class="lav round">' + ico('user', 's') + '</span><span class="sp">Khách lẻ</span></button>';
  h += list.map(function (c) { var s = custStats(c); return '<button class="it" data-act="custPick" data-id="' + c.id + '">' + lav(c.name, c.id, 'round') + '<span class="sp"><b style="font-weight:500">' + esc(c.name) + '</b><span class="sub">' + (c.phone ? fmtPhone(c.phone) : 'Chưa có số điện thoại') + '</span></span><span class="muted small">' + s.cnt + ' đơn</span></button>'; }).join('');
  if (!list.length) h += '<p class="muted" style="padding:8px;margin:0">Không tìm thấy khách "' + esc(p.q.trim()) + '".</p>';
  h += '<div class="foot"><button class="it" data-act="custAddStart" style="color:var(--color-primary);font-weight:500">' + ico('plus', 's') + (p.q.trim() ? 'Thêm khách "' + esc(p.q.trim()) + '"' : 'Thêm khách mới') + '</button></div>';
  return h;
};
A['in:custq'] = function (el) { ui.pop.q = el.value; renderPop(); };
A.custPick = function (el) { cartInit().cust = +el.dataset.id; closePop(); render(); };
A.custAddStart = function () { var q = ui.pop.q.trim(); ui.pop.adding = true; ui.pop.name = /^\d+$/.test(q.replace(/\s/g, '')) ? '' : q; ui.pop.phone = /^\d+$/.test(q.replace(/\s/g, '')) ? q.replace(/\s/g, '') : ''; renderPop(); var f = $('#cp-name'); if (f) f.focus(); };
A.custAddCancel = function () { ui.pop.adding = false; renderPop(); };
A.custAddSave = function () {
  clearErrs(); var r = custValidate($('#cp-name').value.trim(), $('#cp-phone').value, 0);
  if (r.err) { Object.keys(r.err).forEach(function (k) { setErr(k === 'name' ? 'cp-name' : 'cp-phone', r.err[k]); }); return; }
  var c = { id: DB.customers.reduce(function (a, x) { return Math.max(a, x.id); }, 0) + 1, name: r.name, phone: r.phone, note: '' }; DB.customers.push(c);
  cartInit().cust = c.id; save(); closePop(); toast('Đã thêm khách hàng.'); render();
};

/* ---------- Hoá đơn ---------- */
function orderRows() {
  var f = ui.orders, r = rngOf('orders'), q = norm(f.q), rq = route().q;
  return DB.orders.slice().sort(function (a, b) { return b.id - a.id; }).filter(function (o) {
    if (f.f === 'done' && o.status !== 'done') return false; if (f.f === 'cancelled' && o.status !== 'cancelled') return false;
    if (rq.customer && String(o.customerId) !== rq.customer) return false;
    if (o.ts < r[0] || o.ts > r[1]) return false;
    if (q && norm(o.code + ' ' + o.customerName + ' ' + o.customerPhone + ' ' + o.lines.map(function (l) { return l.name; }).join(' ')).indexOf(q) < 0) return false; return true;
  });
}
V['/sales'] = function (r) {
  var f = ui.orders, g = gate(8);
  var rows = SK.state === 'empty' ? [] : orderRows(), pg = paginate(rows, 'orders');
  var head = pageHead('Hoá đơn', 'Danh sách hoá đơn đã bán. Bấm một dòng để xem chi tiết.', '<a class="btn primary" href="#/sales/new">' + ico('plus') + 'Bán tại quầy</a>');
  var cc = r.q.customer ? cust(+r.q.customer) : null;
  var tools = '<div class="dcard-tools">' + chips([['all', 'Tất cả'], ['done', 'Hoàn thành'], ['cancelled', 'Đã huỷ']], f.f, 'ordF') + dateBtn('orders') + (cc ? '<button class="chip on x" data-act="ordNoCust" aria-label="Bỏ lọc khách">Khách: ' + esc(cc.name) + ' ' + ico('x', 's') + '</button>' : '') + '</div>';
  var body;
  if (g) body = g;
  else if (!pg.total) body = emptyBox(DB.orders.length && SK.state !== 'empty' ? { t: 'Không có hoá đơn nào khớp bộ lọc.', d: 'Thử đổi từ khoá hoặc khoảng ngày.' } : { t: 'Chưa có hoá đơn nào.', d: 'Vào "Bán tại quầy" để tạo đơn đầu tiên.' }, 'receipt', '<a class="btn primary" href="#/sales/new">Bán tại quầy</a>');
  else {
    var tot = orderRevenue(rows);
    body = '<div class="tbl-wrap"><table><thead><tr><th>Mã hoá đơn</th><th>Thời gian</th><th>Khách</th><th>Sản phẩm</th><th>Thanh toán</th><th class="num">Tổng tiền</th>' + ('<th class="num">Lãi gộp</th>') + '<th>Trạng thái</th></tr></thead><tbody>' +
      pg.rows.map(function (o) { return '<tr class="click ' + (o.status === 'cancelled' ? 'dim' : '') + (r.q.id === String(o.id) ? ' sel' : '') + '" data-act="openOrder" data-id="' + o.id + '"><td class="cell-name">' + o.code + '</td><td>' + fdt(o.ts) + '</td><td>' + (o.customerName ? esc(o.customerName) : '<span class="muted">Khách lẻ</span>') + '</td><td>' + esc(o.lines[0].name) + (o.lines.length > 1 ? ' <span class="muted">và ' + (o.lines.length - 1) + ' sản phẩm khác</span>' : '') + '</td><td>' + methodName(o.method) + '</td><td class="num">' + vnd(o.total) + '</td>' + (('<td class="num">' + vnd(orderProfit(o)) + '</td>')) + '<td>' + orderBadge(o) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="5">Tổng doanh thu (' + rows.filter(function (o) { return o.status === 'done'; }).length + ' hoá đơn hoàn thành, mọi trang)</td><td class="num">' + vnd(tot) + '</td><td colspan="' + (2) + '"></td></tr></tfoot></table></div>' + pager('orders', pg);
  }
  return head + dcard('Danh sách hoá đơn', searchBox('ord-q', f.q, 'Tìm theo mã hoá đơn, khách, sản phẩm'), tools + body);
};
A['in:ord-q'] = function (el) { ui.orders.q = el.value; resetPage('orders'); render(); };
A.ordF = function (el) { ui.orders.f = el.dataset.v; resetPage('orders'); render(); };
A.ordNoCust = function () { resetPage('orders'); setQ({ customer: '' }); };
function orderSheet(o) {
  var cost = o.lines.reduce(function (a, l) { return a + l.cost * l.qty; }, 0);
  var body = '<dl class="dl"><dt>Trạng thái</dt><dd>' + orderBadge(o) + '</dd><dt>Thời gian</dt><dd>' + fdt(o.ts) + '</dd><dt>Khách</dt><dd>' + (o.customerId ? '<a href="#/customers?id=' + o.customerId + '">' + esc(o.customerName) + '</a>' + (o.customerPhone ? '<br><span class="muted">' + fmtPhone(o.customerPhone) + '</span>' : '') : '<span class="muted">Khách lẻ</span>') + '</dd><dt>Người bán</dt><dd>' + esc(o.by) + '</dd><dt>Thanh toán</dt><dd>' + methodName(o.method) + '</dd>' +
    (o.status === 'cancelled' ? '<dt>Huỷ lúc</dt><dd>' + fdt(o.cancelTs) + '</dd><dt>Lý do huỷ</dt><dd>' + esc(o.cancelReason) + '</dd>' : '') + '</dl>' +
    '<div class="tbl-wrap"><table class="t-sm"><thead><tr><th>Sản phẩm</th><th class="num">SL</th><th class="num">Đơn giá</th><th class="num">Thành tiền</th></tr></thead><tbody>' +
    o.lines.map(function (l) { return '<tr><td>' + esc(l.name) + '<div class="muted small">' + l.sku + '</div></td><td class="num">' + l.qty + ' ' + esc(l.unit) + '</td><td class="num">' + vnd(l.price) + '</td><td class="num">' + vnd(l.price * l.qty) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
    '<div class="sum"><div><span class="muted">Tạm tính</span><span class="num">' + vnd(o.sub) + '</span></div><div><span class="muted">Giảm giá</span><span class="num">' + vnd(o.discount) + '</span></div>' + (('<div><span class="muted">Giá vốn</span><span class="num">' + vnd(cost) + '</span></div><div><span class="muted">Lãi gộp</span><span class="num">' + vnd(o.total - cost) + '</span></div>')) + '<div class="tot"><span>Tổng cộng</span><span class="num">' + vnd(o.total) + '</span></div></div>';
  body+=(o.promotion||o.points?'<div class="card-b">'+(o.promotion?'<p>Khuyến mại '+esc(o.promotion.name)+'</p>':'')+
    (o.points?'<p>'+(o.status==='cancelled'?'Đã trừ ':'Đã tích ')+fmtN(o.points)+' điểm</p>':'')+'</div>':'');
  return { title: 'Hoá đơn ' + o.code, desc: fdt(o.ts), wide: true, body: body, foot: '<button class="btn" data-act="closeSheet">Đóng</button>' + (o.status === 'done' ? '<button class="btn danger" data-act="cancelOrder" data-id="' + o.id + '">Huỷ hoá đơn</button>' : '') + '<button class="btn primary" data-act="printOrder" data-id="' + o.id + '">' + ico('print', 's') + 'In phiếu</button>' };
}
A.printOrder = function (el) { openPrint(+el.dataset.id, null); };
A.cancelOrder = function (el) {
  var o = byId(DB.orders, el.dataset.id);
  openDialog({ title: 'Huỷ hoá đơn ' + o.code + '?', desc: 'Hàng trong hoá đơn sẽ được trả về kho. Không thể hoàn tác.', ok: 'Huỷ hoá đơn', danger: true, cancel: 'Giữ hoá đơn', input: { label: 'Lý do huỷ', placeholder: 'Ví dụ: Khách đổi ý', error: 'Hãy nhập lý do huỷ đơn.' }, onOk: function (v) { cancelOrder(o, v); save(); toast('Đã huỷ đơn, hàng đã được trả về kho.'); render(); } });
};
