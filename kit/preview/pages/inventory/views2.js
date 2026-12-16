/* Màn: tồn kho + sổ kho, phiếu kho, tạo phiếu, sản phẩm, danh mục & NCC, báo cáo, cài đặt. */

/* ---------- Tồn kho ---------- */
function stockRows() {
  var f = ui.stock, q = norm(f.q);
  return DB.products.slice().sort(function (a, b) { return b.id - a.id; }).filter(function (p) {
    if (f.f === 'low' && stStatus(p) !== 'low') return false; if (f.f === 'out' && stStatus(p) !== 'out') return false;
    if (f.cat && String(p.cat) !== f.cat) return false; if (q && norm(p.name + ' ' + p.sku).indexOf(q) < 0) return false; return true;
  });
}
function catSel(id, cur, act, all) {
  return '<select class="input" style="width:auto" id="' + id + '" data-ch="' + act + '" aria-label="Danh mục"><option value="">Mọi danh mục</option>' + DB.categories.map(function (c) { return '<option value="' + c.id + '" ' + (String(c.id) === cur ? 'selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>';
}
V['/stock'] = function (r) {
  if (r.q.f && ['all', 'low', 'out'].indexOf(r.q.f) >= 0) ui.stock.f = r.q.f;
  var tab = r.q.tab === 'ledger' ? 'ledger' : 'stock';
  var head = pageHead('Tồn kho', 'Số lượng hiện có và biến động của từng sản phẩm.', tab === 'stock' ? '<button class="btn" data-act="exportCsv">' + ico('dl') + 'Xuất CSV</button>' : '');
  if (tab === 'ledger') return pageHead('Sổ kho','Biến động tồn theo từng sản phẩm.')+ledgerView(r);
  var f = ui.stock, rows = SK.state === 'empty' ? [] : stockRows(), pg = paginate(rows, 'stock'), g = gate(9);
  var bar = '<div class="toolbar">' + searchBox('stk-q', f.q, 'Tìm theo tên hoặc mã SKU...') + catSel('stk-cat', f.cat, 'stkCat') + chips([['all', 'Tất cả'], ['low', 'Sắp hết'], ['out', 'Hết hàng']], f.f, 'stF') + (('<span class="sp"></span><span class="muted">Tổng giá trị tồn: <b style="color:var(--color-ink)">' + vnd(SK.state === 'empty' ? 0 : stockValue()) + '</b></span>')) + '</div>';
  var body;
  if (g) body = g;
  else if (!pg.total) body = emptyBox({ t: DB.products.length && SK.state !== 'empty' ? 'Không có sản phẩm nào khớp.' : 'Chưa có sản phẩm nào.', d: DB.products.length && SK.state !== 'empty' ? 'Thử đổi bộ lọc.' : 'Thêm sản phẩm rồi nhập hàng để thấy tồn kho.' }, 'boxes');
  else body = '<div class="tbl-wrap"><table><thead><tr><th>SKU</th><th>Tên</th><th>Danh mục</th><th class="num">Tồn</th><th class="num">Ngưỡng</th><th>Trạng thái</th>' + ('<th class="num">Giá nhập</th><th class="num">Giá trị tồn</th>') + '</tr></thead><tbody>' +
    pg.rows.map(function (p) { return '<tr class="' + (p.active ? '' : 'dim') + '"><td class="muted">' + p.sku + '</td><td><button class="link-btn" data-act="openProd" data-id="' + p.id + '">' + esc(p.name) + '</button></td><td>' + esc(catName(p.cat)) + '</td><td class="num"><b>' + p.qty + '</b> ' + esc(p.unit) + '</td><td class="num">' + p.thr + '</td><td>' + (stBadge(p) || '<span class="muted">Đủ hàng</span>') + '</td>' + (('<td class="num">' + vnd(p.cost) + '</td><td class="num">' + vnd(p.cost * p.qty) + '</td>')) + '</tr>'; }).join('') + '</tbody></table></div>' + pager('stock', pg);
  return head + bar + '<div class="card">' + body + '</div>';
};
A['in:stk-q'] = function (el) { ui.stock.q = el.value; resetPage('stock'); render(); };
A.stkCat = function (el) { ui.stock.cat = el.value; resetPage('stock'); render(); };
A.stF = function (el) { ui.stock.f = el.dataset.v; resetPage('stock'); setQ({ f: el.dataset.v }); };
A.openProd = function (el) { var r = route(); go(r.path === '/products' ? '/products' : '/stock', { p: el.dataset.id, tab: r.q.tab || '' }); };
A.exportCsv = function () {
  var rows = stockRows();
  var hdr = ['Mã SKU', 'Tên', 'Danh mục', 'Đơn vị', 'Tồn', 'Ngưỡng', 'Trạng thái'].concat(['Giá nhập', 'Giá trị tồn']);
  var lines = [hdr].concat(rows.map(function (p) { var s = stStatus(p); return [p.sku, p.name, catName(p.cat), p.unit, p.qty, p.thr, s === 'out' ? 'Hết hàng' : s === 'low' ? 'Sắp hết' : 'Đủ hàng'].concat([p.cost, p.cost * p.qty]); }));
  var csv = '﻿' + lines.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
  var name = 'ton-kho-' + isoDay(TODAY0) + '.csv';
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('Đã xuất ' + name + ('.'));
};

function ledgerView(r) {
  var pid = r.q.pid || '', f = ui.ledger, rg = rangeOf('custom', f.from, f.to);
  var rows = SK.state === 'empty' ? [] : DB.moves.slice().sort(function (a, b) { return b.id - a.id; }).filter(function (m) { return (!pid || String(m.pid) === pid) && m.ts >= rg[0] && m.ts <= rg[1]; });
  var pg = paginate(rows, 'ledger'), g = gate(6);
  var bar = '<div class="toolbar"><select class="input" style="width:auto;max-width:280px" id="led-p" data-ch="ledP" aria-label="Sản phẩm"><option value="">Mọi sản phẩm</option>' + DB.products.map(function (p) { return '<option value="' + p.id + '" ' + (String(p.id) === pid ? 'selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>' +
    '<input type="date" class="input" style="width:auto" id="led-from" data-ch="ledFrom" value="' + f.from + '" aria-label="Từ ngày"><input type="date" class="input" style="width:auto" id="led-to" data-ch="ledTo" value="' + f.to + '" aria-label="Đến ngày"></div>';
  var body;
  if (g) body = g;
  else if (!pg.total) body = emptyBox({ t: 'Chưa có biến động nào.', d: 'Mọi phiếu nhập, xuất và hoá đơn bán sẽ hiện ở đây.' }, 'swap');
  else body = '<div class="tbl-wrap"><table><thead><tr><th>Thời gian</th><th>Sản phẩm</th><th>Loại</th><th class="num">Số lượng</th><th class="num">Tồn sau</th><th>Chứng từ</th></tr></thead><tbody>' +
    pg.rows.map(function (m) { var p = prod(m.pid); return '<tr><td>' + fdt(m.ts) + '</td><td>' + esc(p.name) + '</td><td>' + MV_LABEL[m.type] + '</td><td class="num"><b style="color:' + (m.delta > 0 ? 'var(--color-success)' : 'var(--color-danger)') + '">' + (m.delta > 0 ? '+' : '') + m.delta + '</b></td><td class="num">' + m.after + '</td><td><button class="link-btn" data-act="openRef" data-kind="' + m.kind + '" data-id="' + m.refId + '">' + m.ref + '</button></td></tr>'; }).join('') + '</tbody></table></div>' + pager('ledger', pg);
  return bar + '<div class="card">' + body + '</div>';
}
A.ledP = function (el) { resetPage('ledger'); setQ({ pid: el.value }); };
A.ledFrom = function (el) { ui.ledger.from = el.value; resetPage('ledger'); render(); };
A.ledTo = function (el) { ui.ledger.to = el.value; resetPage('ledger'); render(); };
A.openRef = function (el) { if (el.dataset.kind === 'order') go('/sales', { id: el.dataset.id }); else { var d = DB.docs.filter(function (x) { return x.id === +el.dataset.id; })[0]; go('/stock/docs', { tab: d.kind, id: d.id }); } };

function productSheet(p) {
  var t = ui.psTab;
  var body = '<div class="row" style="margin-bottom:12px">' + stBadge(p) + (p.active ? '' : badge('Ngừng bán')) + '</div>' + '<div class="tabs"><button class="tab ' + (t === 'info' ? 'on' : '') + '" data-act="psTab" data-v="info">Thông tin</button><button class="tab ' + (t === 'ledger' ? 'on' : '') + '" data-act="psTab" data-v="ledger">Sổ kho</button></div>';
  if (t === 'info') body += '<dl class="dl"><dt>Mã SKU</dt><dd>' + p.sku + '</dd><dt>Danh mục</dt><dd>' + esc(catName(p.cat)) + '</dd><dt>Đơn vị</dt><dd>' + esc(p.unit) + '</dd><dt>Giá bán</dt><dd>' + vnd(p.price) + '</dd>' + (('<dt>Giá nhập</dt><dd>' + vnd(p.cost) + '</dd><dt>Giá trị tồn</dt><dd>' + vnd(p.cost * p.qty) + '</dd>')) + '<dt>Tồn hiện tại</dt><dd><b>' + p.qty + '</b> ' + esc(p.unit) + '</dd><dt>Ngưỡng sắp hết</dt><dd>' + p.thr + '</dd><dt>Ghi chú</dt><dd>' + (esc(p.note) || '<span class="muted">Không có</span>') + '</dd></dl>';
  else { var mv = DB.moves.filter(function (m) { return m.pid === p.id; }).sort(function (a, b) { return b.id - a.id; }).slice(0, 10); body += '<p class="muted" style="margin-top:0">10 biến động gần nhất.</p><div class="tbl-wrap"><table><thead><tr><th>Thời gian</th><th>Loại</th><th class="num">SL</th><th class="num">Tồn sau</th><th>Chứng từ</th></tr></thead><tbody>' + (mv.length ? mv.map(function (m) { return '<tr><td>' + fdt(m.ts) + '</td><td>' + MV_LABEL[m.type] + '</td><td class="num">' + (m.delta > 0 ? '+' : '') + m.delta + '</td><td class="num">' + m.after + '</td><td><button class="link-btn" data-act="openRef" data-kind="' + m.kind + '" data-id="' + m.refId + '">' + m.ref + '</button></td></tr>'; }).join('') : '<tr><td colspan="5" class="muted">Chưa có biến động.</td></tr>') + '</tbody></table></div>'; }
  return { title: p.name, desc: 'Sản phẩm ' + p.sku, body: body, foot: (('<button class="btn" data-act="editProd" data-id="' + p.id + '">' + ico('pencil') + 'Sửa</button>')) + '<a class="btn primary" href="#/stock/new?type=in&p=' + p.id + '">Tạo phiếu nhập</a>' };
}
A.psTab = function (el) { ui.psTab = el.dataset.v; render(); };

/* ---------- Phiếu kho ---------- */
function docBadge(d) { return d.status === 'done' ? badge('Hoàn thành', 'success') : badge('Đã huỷ', 'danger'); }
V['/stock/docs'] = function (r) {
  var tab = r.q.tab === 'out' ? 'out' : 'in';
  var head = pageHead('Phiếu kho', 'Mọi thay đổi tồn kho đi qua phiếu nhập hoặc phiếu xuất.', '<a class="btn primary" href="#/stock/new?type=in">' + ico('plus') + 'Tạo phiếu nhập</a>' + (('<a class="btn" href="#/stock/new?type=out">' + ico('plus') + 'Tạo phiếu xuất</a>')));
  var rows = SK.state === 'empty' ? [] : DB.docs.filter(function (d) { return d.kind === tab; }).sort(function (a, b) { return b.id - a.id; });
  var pg = paginate(rows, 'docs' + tab), g = gate(8), body;
  if (g) body = g;
  else if (!pg.total) body = emptyBox({ t: tab === 'in' ? 'Chưa có phiếu nhập nào.' : 'Chưa có phiếu xuất nào.', d: tab === 'in' ? 'Bấm "Tạo phiếu nhập" để nhập hàng từ nhà cung cấp.' : 'Phiếu xuất dùng cho hàng hỏng, dùng nội bộ hoặc điều chỉnh giảm.' }, 'swap');
  else body = '<div class="tbl-wrap"><table><thead><tr><th>Mã phiếu</th><th>Thời gian</th><th>Lý do</th>' + (tab === 'in' ? '<th>Nhà cung cấp</th>' : '') + '<th class="num">Số dòng</th>' + ('<th class="num">Tổng tiền</th>') + '<th>Trạng thái</th><th>Người tạo</th></tr></thead><tbody>' +
    pg.rows.map(function (d) { return '<tr class="click ' + (d.status === 'cancelled' ? 'dim' : '') + '" data-act="openDoc" data-id="' + d.id + '"><td class="cell-name">' + d.code + '</td><td>' + fdt(d.ts) + '</td><td>' + esc(d.reason) + '</td>' + (tab === 'in' ? '<td>' + esc(d.supplierId ? supName(d.supplierId) : '—') + '</td>' : '') + '<td class="num">' + d.lines.length + '</td>' + (('<td class="num">' + vnd(d.total) + '</td>')) + '<td>' + docBadge(d) + '</td><td>' + esc(d.by) + '</td></tr>'; }).join('') + '</tbody></table></div>' + pager('docs' + tab, pg);
  return head + tabs([['in', 'Phiếu nhập'], ['out', 'Phiếu xuất']], tab, 'tab') + '<div class="card">' + body + '</div>';
};
A.openDoc = function (el) { var r = route(); go('/stock/docs', { tab: r.q.tab || 'in', id: el.dataset.id }); };
function docSheet(d) {
  var err = ui.docErr[d.id];
  var body = (err ? '<div class="alert">' + ico('alert') + '<span>' + esc(err) + '</span></div>' : '') + '<dl class="dl"><dt>Trạng thái</dt><dd>' + docBadge(d) + '</dd><dt>Thời gian</dt><dd>' + fdt(d.ts) + '</dd><dt>Lý do</dt><dd>' + esc(d.reason) + '</dd>' + (d.kind === 'in' ? '<dt>Nhà cung cấp</dt><dd>' + esc(d.supplierId ? supName(d.supplierId) : '—') + '</dd>' : '') + '<dt>Người tạo</dt><dd>' + esc(d.by) + '</dd><dt>Ghi chú</dt><dd>' + (esc(d.note) || '<span class="muted">Không có</span>') + '</dd>' + (d.status === 'cancelled' ? '<dt>Lý do huỷ</dt><dd>Đã huỷ tại cửa hàng</dd>' : '') + '</dl>' +
    '<div class="tbl-wrap"><table><thead><tr><th>Sản phẩm</th><th class="num">Số lượng</th>' + (d.kind === 'in' ? '<th class="num">Giá nhập</th><th class="num">Thành tiền</th>' : '') + '</tr></thead><tbody>' + d.lines.map(function (l) { return '<tr><td>' + esc(l.name) + '<div class="muted" style="font-size:12px">' + l.sku + '</div></td><td class="num">' + l.qty + ' ' + esc(l.unit) + '</td>' + (d.kind === 'in' ? '<td class="num">' + vnd(l.cost) + '</td><td class="num">' + vnd(l.cost * l.qty) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>' + (d.kind === 'in' ? '<div class="sum" style="margin-top:12px"><div class="tot"><span>Tổng tiền</span><span class="num">' + vnd(d.total) + '</span></div></div>' : '');
  return { title: 'Phiếu ' + (d.kind === 'in' ? 'nhập ' : 'xuất ') + d.code, desc: fdt(d.ts), wide: true, body: body, foot: '<button class="btn" data-act="closeSheet">Đóng</button>' + (d.status === 'done' ? '<button class="btn danger" data-act="cancelDoc" data-id="' + d.id + '">Huỷ phiếu</button>' : '') };
}
A.cancelDoc = function (el) {
  var d = DB.docs.filter(function (x) { return x.id === +el.dataset.id; })[0];
  openDialog({ title: 'Huỷ phiếu ' + d.code + '?', desc: 'Tồn kho sẽ được điều chỉnh ngược lại. Không thể hoàn tác.', ok: 'Huỷ phiếu', danger: true, cancel: 'Giữ phiếu', onOk: function () {
    var e = cancelDocCheck(d); if (e) { ui.docErr[d.id] = e; render(); return; }
    delete ui.docErr[d.id]; cancelDoc(d); save(); toast('Đã huỷ phiếu ' + d.code + ', tồn kho đã được điều chỉnh.'); render();
  } });
};

/* ---------- Tạo phiếu ---------- */
var REASONS = { in: ['Nhập từ nhà cung cấp', 'Điều chỉnh tăng'], out: ['Hàng hỏng', 'Dùng nội bộ', 'Điều chỉnh giảm'] };
function docInit(r) {
  var type = r.q.type === 'out' ? 'out' : 'in', key = type + '|' + (r.q.p || '') + '|' + (r.q.low || '');
  if (ui.doc && ui.doc.key === key) return ui.doc;
  var d = { key: key, type: type, reason: REASONS[type][0], sup: '', note: '', lines: [], q: '', err: {} };
  function add(p, qty) { d.lines.push({ pid: p.id, qty: String(qty), cost: type === 'in' ? money(p.cost) : '' }); }
  if (r.q.p && prod(+r.q.p)) add(prod(+r.q.p), 1);
  if (r.q.low) DB.products.filter(function (p) { return p.active && stStatus(p) !== 'ok'; }).forEach(function (p) { add(p, Math.max(p.thr * 3 - p.qty, 1)); });
  ui.doc = d; return d;
}
V['/stock/new'] = function (r) {
  var type = r.q.type === 'out' ? 'out' : 'in';
  var d = docInit(r), head = pageHead(type === 'in' ? 'Tạo phiếu nhập' : 'Tạo phiếu xuất', type === 'in' ? 'Nhập hàng từ nhà cung cấp hoặc điều chỉnh tăng tồn.' : 'Xuất hàng hỏng, dùng nội bộ hoặc điều chỉnh giảm tồn.', '<a class="btn" href="#/stock/docs?tab=' + type + '">Quay lại</a>');
  if (SK.state === 'loading') return head + '<div class="card card-b"><div class="skel" style="height:120px"></div></div>';
  if (SK.state === 'error') return head + '<div class="card">' + errBox() + '</div>';
  var reasons = REASONS[type];
  var top = '<div class="card card-b" style="margin-bottom:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0 16px">' +
    field('dl-reason', 'Lý do', '<select class="input" id="dl-reason" data-ch="dlReason">' + reasons.map(function (x) { return '<option ' + (x === d.reason ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>') +
    (type === 'in' && d.reason === REASONS.in[0] ? field('dl-sup', 'Nhà cung cấp *', '<select class="input" id="dl-sup" data-ch="dlSup"><option value="">Chọn nhà cung cấp</option>' + DB.suppliers.map(function (s) { return '<option value="' + s.id + '" ' + (String(s.id) === d.sup ? 'selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select>') : '') +
    field('dl-note', 'Ghi chú', '<input class="input" id="dl-note" data-in="dlNote" value="' + esc(d.note) + '" placeholder="Không bắt buộc">') + '</div>';
  var results = '';
  if (d.q) { var res = DB.products.filter(function (p) { return p.active && !d.lines.some(function (l) { return l.pid === p.id; }) && norm(p.name + ' ' + p.sku).indexOf(norm(d.q)) >= 0; }).slice(0, 8); results = '<div class="srch-pop">' + (res.length ? res.map(function (p) { return '<button data-act="docAdd" data-id="' + p.id + '"><span>' + esc(p.name) + ' <span class="muted">' + p.sku + '</span></span><span class="muted">Tồn ' + p.qty + ' ' + esc(p.unit) + '</span></button>'; }).join('') : '<div class="muted" style="padding:10px 12px">Không tìm thấy sản phẩm.</div>') + '</div>'; }
  var total = 0, qtyT = 0, anyBad = false;
  var rows = d.lines.map(function (l) {
    var p = prod(l.pid), q = parseInt(l.qty, 10), cost = parseMoney(l.cost), msg = '';
    if (!(q >= 1) || String(q) !== String(l.qty).trim()) { msg = 'Số lượng phải là số nguyên lớn hơn 0.'; anyBad = true; }
    else if (type === 'out' && q > p.qty) { msg = 'Chỉ còn ' + p.qty; anyBad = true; }
    if (q >= 1) { qtyT += q; total += q * (cost != null ? cost : (p.cost)); }
    return '<tr class="' + (msg ? 'bad' : '') + '"><td>' + esc(p.name) + '<div class="muted" style="font-size:12px">' + p.sku + '</div></td><td class="num">' + p.qty + ' ' + esc(p.unit) + '</td><td class="num"><input class="input num ' + (msg ? 'invalid' : '') + '" style="width:90px;height:32px" id="dl-qty-' + p.id + '" data-in="dlQty" data-id="' + p.id + '" value="' + esc(l.qty) + '" inputmode="numeric" aria-label="Số lượng">' + (msg ? '<div class="err" style="color:var(--color-danger);font-size:12px">' + msg + '</div>' : '') + '</td>' +
      (type === 'in' ? '<td class="num"><input class="input num" style="width:120px;height:32px" id="dl-cost-' + p.id + '" data-in="dlCost" data-id="' + p.id + '" data-money value="' + esc(l.cost) + '" inputmode="numeric" placeholder="' + ('0') + '" aria-label="Giá nhập"></td>' + (('<td class="num">' + vnd(q >= 1 ? q * (cost != null ? cost : p.cost) : 0) + '</td>')) : '') + '<td><button class="btn ghost icon sm" data-act="docRm" data-id="' + p.id + '" aria-label="Bỏ dòng">' + ico('x') + '</button></td></tr>';
  }).join('');
  var table = '<div class="card"><div class="card-b" style="padding-bottom:0"><div style="position:relative;max-width:480px"><div class="search" style="max-width:none">' + ico('search') + '<input class="input" id="dl-q" data-in="dlQ" value="' + esc(d.q) + '" placeholder="Gõ tên hoặc mã SKU để thêm sản phẩm..." autocomplete="off"></div>' + results + '</div></div>' +
    (d.lines.length ? '<div class="tbl-wrap" style="margin-top:12px"><table><thead><tr><th>Sản phẩm</th><th class="num">Tồn hiện tại</th><th class="num">Số lượng</th>' + (type === 'in' ? '<th class="num">Giá nhập</th>' + ('<th class="num">Thành tiền</th>') : '') + '<th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : emptyBox({ t: 'Chưa có sản phẩm trong phiếu.', d: 'Gõ tên sản phẩm vào ô tìm ở trên rồi bấm kết quả.' }, 'pkg')) +
    '<div class="card-b row" style="border-top:1px solid var(--color-line)"><span class="muted">' + d.lines.length + ' dòng · ' + qtyT + ' đơn vị</span><span class="sp"></span>' + (type === 'in' ? '<span>Tổng tiền <b style="font-size:18px;margin-left:8px">' + vnd(total) + '</b></span>' : '') + '</div></div>';
  var foot = '<div class="row" style="margin-top:12px;justify-content:flex-end"><a class="btn" href="#/stock/docs?tab=' + type + '">Huỷ</a><button class="btn primary" data-act="docSave" ' + (!d.lines.length || anyBad ? 'disabled' : '') + '>Lưu phiếu</button></div>';
  return '<div style="max-width:1100px">' + head + top + table + foot + '</div>';
};
A.dlReason = function (el) { ui.doc.reason = el.value; render(); };
A.dlSup = function (el) { ui.doc.sup = el.value; };
A.dlNote = function (el) { ui.doc.note = el.value; };
A.dlQ = function (el) { ui.doc.q = el.value; render(); };
A.docAdd = function (el) { var p = prod(+el.dataset.id); ui.doc.lines.push({ pid: p.id, qty: '1', cost: ui.doc.type === 'in' ? money(p.cost) : '' }); ui.doc.q = ''; render(); };
A.docRm = function (el) { ui.doc.lines = ui.doc.lines.filter(function (l) { return l.pid !== +el.dataset.id; }); render(); };
function dline(el) { return ui.doc.lines.filter(function (l) { return l.pid === +el.dataset.id; })[0]; }
A.dlQty = function (el) { dline(el).qty = el.value; render(); };
A.dlCost = function (el) { dline(el).cost = el.value; render(); };
A.docSave = function () {
  var d = ui.doc; if (!d || !d.lines.length) return;
  if (d.type === 'in' && d.reason === REASONS.in[0] && !d.sup) { setErr('dl-sup', 'Hãy chọn nhà cung cấp.'); toast('Hãy chọn nhà cung cấp.', true); return; }
  var doc = createDoc({ kind: d.type, reason: d.reason, supplierId: d.type === 'in' && d.reason === REASONS.in[0] ? +d.sup : 0, note: d.note.trim(), lines: d.lines.map(function (l) { return { pid: l.pid, qty: parseInt(l.qty, 10), cost: d.type === 'in' ? parseMoney(l.cost) : null }; }) });
  ui.doc = null; save(); toast('Đã lưu phiếu ' + doc.code + '.'); go('/stock/docs', { tab: doc.kind, id: doc.id });
};

/* ---------- Sản phẩm ---------- */
function prodRows() {
  var f = ui.prod, q = norm(f.q);
  return DB.products.slice().sort(function (a, b) { return b.id - a.id; }).filter(function (p) {
    if (f.f === 'active' && !p.active) return false; if (f.f === 'off' && p.active) return false; if (f.cat && String(p.cat) !== f.cat) return false;
    return !q || norm(p.name + ' ' + p.sku).indexOf(q) >= 0;
  });
}
V['/products'] = function () {
  var f = ui.prod, rows = SK.state === 'empty' ? [] : prodRows(), pg = paginate(rows, 'prod'), g = gate(9);
  var head = pageHead('Sản phẩm', 'Danh sách sản phẩm, giá bán và tồn kho.', ('<button class="btn primary" data-act="addProd">' + ico('plus') + 'Thêm sản phẩm</button>'));
  var bar = '<div class="toolbar">' + searchBox('prd-q', f.q, 'Tìm theo tên hoặc mã SKU...') + catSel('prd-cat', f.cat, 'prdCat') + chips([['active', 'Đang bán'], ['off', 'Ngừng bán'], ['all', 'Tất cả']], f.f, 'prdF') + '</div>';
  var body;
  if (g) body = g;
  else if (!pg.total) body = emptyBox(DB.products.length && SK.state !== 'empty' ? { t: 'Không có sản phẩm nào khớp.', d: 'Thử đổi từ khoá hoặc bộ lọc.' } : { t: 'Chưa có sản phẩm nào.', d: 'Bấm "Thêm sản phẩm" để bắt đầu.' }, 'pkg', '<button class="btn primary" data-act="addProd">Thêm sản phẩm</button>');
  else body = '<div class="tbl-wrap"><table><thead><tr><th>SKU</th><th>Tên</th><th>Danh mục</th><th>Đơn vị</th><th class="num">Giá bán</th>' + ('<th class="num">Giá nhập</th>') + '<th class="num">Tồn</th><th>Trạng thái</th><th></th></tr></thead><tbody>' +
    pg.rows.map(function (p) { return '<tr class="' + (p.active ? '' : 'dim') + '"><td class="muted">' + p.sku + '</td><td><button class="link-btn" data-act="openProd" data-id="' + p.id + '">' + esc(p.name) + '</button></td><td>' + esc(catName(p.cat)) + '</td><td>' + esc(p.unit) + '</td><td class="num">' + vnd(p.price) + '</td>' + (('<td class="num">' + vnd(p.cost) + '</td>')) + '<td class="num">' + p.qty + ' ' + stBadge(p) + '</td><td>' + (p.active ? badge('Đang bán', 'success') : badge('Ngừng bán')) + '</td><td class="num"><button class="btn ghost icon sm" data-act="prodMenu" data-id="' + p.id + '" aria-label="Thao tác" aria-haspopup="menu">' + ico('more') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' + pager('prod', pg);
  return head + bar + '<div class="card">' + body + '</div>';
};
A['in:prd-q'] = function (el) { ui.prod.q = el.value; resetPage('prod'); render(); };
A.prdCat = function (el) { ui.prod.cat = el.value; resetPage('prod'); render(); };
A.prdF = function (el) { ui.prod.f = el.dataset.v; resetPage('prod'); render(); };
A.prodMenu = function (el, e) {
  var p = prod(+el.dataset.id), items = [];
  items.push({ label: 'Sửa', icon: 'pencil', run: function () { openForm(productForm(p)); } });
  items.push({ label: 'Xem sổ kho', icon: 'swap', run: function () { ui.ledger.from = ui.ledger.to = ''; go('/stock', { tab: 'ledger', pid: p.id }); } });
  items.push(p.active ? { label: 'Ngừng bán', icon: 'x', danger: true, run: function () { openDialog({ title: 'Ngừng bán "' + p.name + '"?', desc: 'Sản phẩm sẽ không còn trong màn Bán hàng. Lịch sử hoá đơn và sổ kho vẫn được giữ.', ok: 'Ngừng bán', danger: true, onOk: function () { p.active = false; save(); toast('Đã ngừng bán sản phẩm.'); render(); } }); } } : { label: 'Bán lại', icon: 'check', run: function () { p.active = true; save(); toast('Đã cho bán lại sản phẩm.'); render(); } });
  showMenu(el, items);
};
A.addProd = function () { openForm(productForm(null)); };
A.editProd = function (el) { openForm(productForm(prod(+el.dataset.id))); };
function productForm(p) {
  var e = p || { name: '', sku: '', cat: '', unit: '', price: null, cost: null, thr: 5, note: '', qty: 0 };
  var body = field('pf-name', 'Tên *', '<input class="input" id="pf-name" value="' + esc(e.name) + '">') +
    field('pf-sku', 'Mã SKU', '<input class="input" id="pf-sku" value="' + esc(e.sku) + '" placeholder="Để trống để tự sinh, ví dụ SP-000031">') +
    field('pf-cat', 'Danh mục', '<select class="input" id="pf-cat" data-ch="pfCat"><option value="">Chưa phân loại</option>' + DB.categories.map(function (c) { return '<option value="' + c.id + '" ' + (c.id === e.cat ? 'selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '<option value="__new">+ Danh mục mới</option></select><input class="input hidden" id="pf-newcat" style="margin-top:8px" placeholder="Tên danh mục mới">') +
    field('pf-unit', 'Đơn vị *', '<input class="input" id="pf-unit" list="units" value="' + esc(e.unit) + '" placeholder="cái, gói, hộp, chai, kg"><datalist id="units"><option value="cái"><option value="gói"><option value="hộp"><option value="chai"><option value="kg"></datalist>') +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' + field('pf-price', 'Giá bán * (₫)', '<input class="input num" id="pf-price" data-money inputmode="numeric" value="' + money(e.price) + '">') + field('pf-cost', 'Giá nhập (₫)', '<input class="input num" id="pf-cost" data-money inputmode="numeric" value="' + money(e.cost) + '">') + '</div>' +
    field('pf-thr', 'Ngưỡng sắp hết', '<input class="input" id="pf-thr" inputmode="numeric" value="' + e.thr + '">', 'Báo "Sắp hết" khi tồn bằng hoặc thấp hơn số này.') +
    field('pf-note', 'Ghi chú', '<textarea class="input" id="pf-note">' + esc(e.note) + '</textarea>') + (p ? '<p class="hint">Tồn kho hiện tại là ' + p.qty + ' ' + esc(p.unit) + '. Muốn đổi số tồn, hãy tạo phiếu nhập hoặc phiếu xuất.</p>' : '');
  return { key: p ? 'p' + p.id : 'new', title: p ? 'Sửa sản phẩm' : 'Thêm sản phẩm', desc: p ? p.sku : 'Điền thông tin sản phẩm mới.', body: body, foot: '<button class="btn" data-act="closeSheet">Huỷ</button><button class="btn primary" data-act="pfSave" data-id="' + (p ? p.id : '') + '">' + (p ? 'Lưu thay đổi' : 'Thêm sản phẩm') + '</button>' };
}
A.pfCat = function (el) { $('#pf-newcat').classList.toggle('hidden', el.value !== '__new'); if (el.value === '__new') $('#pf-newcat').focus(); };
A.pfSave = function (el) {
  clearErrs(); var id = el.dataset.id ? +el.dataset.id : 0, bad = false;
  var name = $('#pf-name').value.trim(), sku = $('#pf-sku').value.trim(), unit = $('#pf-unit').value.trim(), price = parseMoney($('#pf-price').value), cost = parseMoney($('#pf-cost').value), thrS = $('#pf-thr').value.trim(), cat = $('#pf-cat').value;
  if (!name) { setErr('pf-name', 'Hãy nhập tên sản phẩm.'); bad = true; }
  if (!unit) { setErr('pf-unit', 'Hãy nhập đơn vị.'); bad = true; }
  if (price == null) { setErr('pf-price', 'Hãy nhập giá bán.'); bad = true; }
  if (!/^\d+$/.test(thrS)) { setErr('pf-thr', 'Ngưỡng phải là số nguyên không âm.'); bad = true; }
  if (sku && DB.products.some(function (p) { return p.id !== id && p.sku.toLowerCase() === sku.toLowerCase(); })) { setErr('pf-sku', 'Mã SKU đã có ở sản phẩm khác.'); bad = true; }
  var newCat = ''; if (cat === '__new') { newCat = $('#pf-newcat').value.trim(); if (!newCat) { setErr('pf-cat', 'Hãy nhập tên danh mục mới.'); bad = true; } else if (DB.categories.some(function (c) { return c.name.toLowerCase() === newCat.toLowerCase(); })) { setErr('pf-cat', 'Danh mục này đã có, hãy chọn trong danh sách.'); bad = true; } }
  if (bad) return;
  var catId = cat ? +cat : 0; if (cat === '__new') { catId = DB.categories.reduce(function (a, c) { return Math.max(a, c.id); }, 0) + 1; DB.categories.push({ id: catId, name: newCat }); }
  if (!sku) { do { DB.counters.SP++; sku = 'SP-' + ('000000' + DB.counters.SP).slice(-6); } while (DB.products.some(function (p) { return p.sku === sku; })); }
  var data = { name: name, sku: sku, unit: unit, cat: catId || 0, price: price, cost: cost == null ? 0 : cost, thr: parseInt(thrS, 10), note: $('#pf-note').value.trim() };
  if (id) { Object.assign(prod(id), data); toast('Đã lưu thay đổi.'); }
  else { var nid = DB.products.reduce(function (a, p) { return Math.max(a, p.id); }, 0) + 1; DB.products.push(Object.assign({ id: nid, qty: 0, active: true }, data)); ui.prod.f = 'active'; ui.prod.q = ''; ui.prod.cat = ''; ui.page.prod = 1; toast('Đã thêm sản phẩm.'); }
  save(); closeForm(); render();
};

/* ---------- Danh mục & NCC ---------- */
V['/catalog'] = function (r) {
  var tab = r.q.tab === 'sup' ? 'sup' : 'cat', g = gate(4);
  var head = pageHead('Danh mục & NCC', 'Phân loại sản phẩm và quản lý nhà cung cấp.', tab === 'cat' ? '<button class="btn primary" data-act="catAdd">' + ico('plus') + 'Thêm danh mục</button>' : '<button class="btn primary" data-act="supAdd">' + ico('plus') + 'Thêm nhà cung cấp</button>');
  var alert = ui.catErr ? '<div class="alert">' + ico('alert') + '<span>' + esc(ui.catErr) + '</span></div>' : '';
  var body;
  if (g) body = g;
  else if (tab === 'cat') {
    var rows = SK.state === 'empty' ? [] : DB.categories.slice();
    var addRow = ui.cat.add ? '<tr><td colspan="2"><input class="input" style="max-width:320px;height:32px" id="cat-new" data-enter="catSaveNew" placeholder="Tên danh mục mới, bấm Enter để lưu" autofocus></td><td class="num"><button class="btn sm primary" data-act="catSaveNew">Lưu</button> <button class="btn sm" data-act="catCancel">Huỷ</button></td></tr>' : '';
    body = !rows.length && !ui.cat.add ? emptyBox({ t: 'Chưa có danh mục nào.', d: 'Bấm "Thêm danh mục" để bắt đầu.' }, 'tags') :
      '<div class="tbl-wrap"><table><thead><tr><th>Tên danh mục</th><th class="num">Số sản phẩm</th><th class="num"></th></tr></thead><tbody>' + addRow + rows.map(function (c) {
        var n = DB.products.filter(function (p) { return p.cat === c.id; }).length;
        if (ui.cat.edit === c.id) return '<tr><td><input class="input" style="max-width:320px;height:32px" id="cat-edit" data-enter="catSaveEdit" data-id="' + c.id + '" value="' + esc(c.name) + '"></td><td class="num">' + n + '</td><td class="num"><button class="btn sm primary" data-act="catSaveEdit" data-id="' + c.id + '">Lưu</button> <button class="btn sm" data-act="catCancel">Huỷ</button></td></tr>';
        return '<tr><td class="cell-name">' + esc(c.name) + '</td><td class="num">' + n + '</td><td class="num">' + (('<button class="btn ghost icon sm" data-act="catEdit" data-id="' + c.id + '" aria-label="Sửa">' + ico('pencil') + '</button><button class="btn ghost icon sm" data-act="catDel" data-id="' + c.id + '" aria-label="Xoá">' + ico('trash') + '</button>')) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  } else {
    var s = SK.state === 'empty' ? [] : DB.suppliers;
    body = !s.length ? emptyBox({ t: 'Chưa có nhà cung cấp nào.', d: 'Bấm "Thêm nhà cung cấp" để bắt đầu.' }, 'users') :
      '<div class="tbl-wrap"><table><thead><tr><th>Tên</th><th>Điện thoại</th><th>Địa chỉ</th><th>Ghi chú</th><th></th></tr></thead><tbody>' + s.map(function (x) { return '<tr><td class="cell-name">' + esc(x.name) + '</td><td>' + esc(x.phone) + '</td><td>' + esc(x.address) + '</td><td class="muted">' + esc(x.note) + '</td><td class="num">' + (('<button class="btn ghost icon sm" data-act="supEdit" data-id="' + x.id + '" aria-label="Sửa">' + ico('pencil') + '</button><button class="btn ghost icon sm" data-act="supDel" data-id="' + x.id + '" aria-label="Xoá">' + ico('trash') + '</button>')) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  return head + tabs([['cat', 'Danh mục'], ['sup', 'Nhà cung cấp']], tab, 'tab') + alert + '<div class="card">' + body + '</div>';
};
A.catAdd = function () { ui.cat = { edit: 0, add: true }; ui.catErr = ''; render(); };
A.catCancel = function () { ui.cat = { edit: 0, add: false }; ui.catErr = ''; render(); };
A.catEdit = function (el) { ui.cat = { edit: +el.dataset.id, add: false }; ui.catErr = ''; render(); };
function catCheck(name, id) { if (!name) return 'Hãy nhập tên danh mục.'; if (DB.categories.some(function (c) { return c.id !== id && c.name.toLowerCase() === name.toLowerCase(); })) return 'Danh mục này đã có.'; return ''; }
A.catSaveNew = function () { var n = $('#cat-new').value.trim(), e = catCheck(n, 0); if (e) { ui.catErr = e; render(); return; } DB.categories.push({ id: DB.categories.reduce(function (a, c) { return Math.max(a, c.id); }, 0) + 1, name: n }); ui.cat = { edit: 0, add: false }; ui.catErr = ''; save(); toast('Đã thêm danh mục.'); render(); };
A.catSaveEdit = function (el) { var id = +el.dataset.id || ui.cat.edit, n = $('#cat-edit').value.trim(), e = catCheck(n, id); if (e) { ui.catErr = e; render(); return; } DB.categories.filter(function (c) { return c.id === id; })[0].name = n; ui.cat = { edit: 0, add: false }; ui.catErr = ''; save(); toast('Đã lưu thay đổi.'); render(); };
A.catDel = function (el) {
  var c = DB.categories.filter(function (x) { return x.id === +el.dataset.id; })[0];
  if (DB.products.some(function (p) { return p.cat === c.id; })) { ui.catErr = 'Danh mục đang có sản phẩm, hãy chuyển sản phẩm sang danh mục khác trước.'; render(); return; }
  ui.catErr = ''; openDialog({ title: 'Xoá danh mục "' + c.name + '"?', desc: 'Danh mục chưa có sản phẩm nên có thể xoá.', ok: 'Xoá', danger: true, onOk: function () { DB.categories = DB.categories.filter(function (x) { return x.id !== c.id; }); save(); toast('Đã xoá danh mục.'); render(); } });
};
A.supAdd = function () { openForm(supForm(null)); };
A.supEdit = function (el) { openForm(supForm(DB.suppliers.filter(function (x) { return x.id === +el.dataset.id; })[0])); };
function supForm(s) {
  var e = s || { name: '', phone: '', address: '', note: '' };
  return { key: 'sup' + (s ? s.id : 'new'), title: s ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp', desc: 'Thông tin liên hệ nhà cung cấp.', body: field('sf-name', 'Tên *', '<input class="input" id="sf-name" value="' + esc(e.name) + '">') + field('sf-phone', 'Điện thoại', '<input class="input" id="sf-phone" value="' + esc(e.phone) + '" inputmode="tel">') + field('sf-addr', 'Địa chỉ', '<input class="input" id="sf-addr" value="' + esc(e.address) + '">') + field('sf-note', 'Ghi chú', '<textarea class="input" id="sf-note">' + esc(e.note) + '</textarea>'), foot: '<button class="btn" data-act="closeSheet">Huỷ</button><button class="btn primary" data-act="supSave" data-id="' + (s ? s.id : '') + '">' + (s ? 'Lưu thay đổi' : 'Thêm nhà cung cấp') + '</button>' };
}
A.supSave = function (el) {
  clearErrs(); var name = $('#sf-name').value.trim(), ph = $('#sf-phone').value.trim();
  if (!name) { setErr('sf-name', 'Hãy nhập tên nhà cung cấp.'); return; }
  if (ph && !/^[0-9 .+()-]{8,15}$/.test(ph)) { setErr('sf-phone', 'Số điện thoại chưa đúng.'); return; }
  var d = { name: name, phone: ph, address: $('#sf-addr').value.trim(), note: $('#sf-note').value.trim() }, id = +el.dataset.id;
  if (id) Object.assign(DB.suppliers.filter(function (x) { return x.id === id; })[0], d); else DB.suppliers.push(Object.assign({ id: DB.suppliers.reduce(function (a, c) { return Math.max(a, c.id); }, 0) + 1 }, d));
  save(); closeForm(); toast(id ? 'Đã lưu thay đổi.' : 'Đã thêm nhà cung cấp.'); render();
};
A.supDel = function (el) {
  var s = DB.suppliers.filter(function (x) { return x.id === +el.dataset.id; })[0];
  if (DB.docs.some(function (d) { return d.supplierId === s.id; })) { ui.catErr = 'Nhà cung cấp đã có phiếu nhập nên không thể xoá.'; render(); return; }
  ui.catErr = ''; openDialog({ title: 'Xoá nhà cung cấp "' + s.name + '"?', ok: 'Xoá', danger: true, onOk: function () { DB.suppliers = DB.suppliers.filter(function (x) { return x.id !== s.id; }); save(); toast('Đã xoá nhà cung cấp.'); render(); } });
};

/* ---------- Báo cáo ---------- */
V['/reports'] = function (r) {
  var tab=r.q.tab==='products'?'products':'rev', period=ui.rng.rep.k, range=rngOf('rep');
  var stats=periodStats(range), before=periodStats(prevRange(range)), rows=stats.os;
  var head=pageHead('Báo cáo','',dateBtn('rep'));
  var navigation=tabs([['rev','Doanh thu'],['products','Sản phẩm']],tab,'tab');
  if(SK.state==='loading')return skeletonPage(head+navigation);
  if(SK.state==='error')return head+navigation+'<div class="card">'+errBox()+'</div>';
  if(tab==='rev') {
    var metrics='<div class="kpis">'+kpiCard('orange','dollar','Doanh thu',vnd(stats.rev),cmpHtml(stats.rev,before.rev,period))+
      kpiCard('green','percent','Lãi gộp',vnd(stats.profit),cmpHtml(stats.profit,before.profit,period))+
      kpiCard('violet','rtext','Hoá đơn',fmtN(stats.cnt),cmpHtml(stats.cnt,before.cnt,period))+
      kpiCard('blue','cart','Trung bình mỗi hoá đơn',vnd(stats.avg),cmpHtml(stats.avg,before.avg,period))+'</div>';
    return head+navigation+metrics+(rows.length?'<div class="report-grid">'+
      dcard('Doanh thu và lãi gộp','<div class="legend"><span>Doanh thu</span><span class="b2">Lãi gộp</span></div>',
        '<div class="card-b">'+lineChart('report',chartPoints(rows,range,true),true)+'</div>')+
      dcard('Phương thức thanh toán','','<div class="card-b">'+donutChart(stats)+'</div>')+'</div>':
      '<div class="card">'+emptyBox({t:'Chưa có hoá đơn trong kỳ này.',d:'Chọn khoảng ngày khác để xem.'},'chart')+'</div>');
  }
  var agg=new Map();
  rows.forEach(function(order){order.lines.forEach(function(line){
    var item=agg.get(line.pid)||{name:line.name,qty:0,rev:0,profit:0};
    var net=line.price*line.qty-(line.disc||0);
    item.qty+=line.qty;item.rev+=net;item.profit+=net-line.cost*line.qty;agg.set(line.pid,item);
  });});
  var key=ui.rep.by, list=Array.from(agg.values()).sort(function(a,b){return b[key]-a[key];});
  var ranking=chips([['rev','Theo doanh thu'],['qty','Theo số lượng']],key,'repBy');
  var sum=list.reduce(function(total,item){return {qty:total.qty+item.qty,rev:total.rev+item.rev,profit:total.profit+item.profit};},{qty:0,rev:0,profit:0});
  return head+navigation+'<div class="toolbar">'+ranking+'</div><section class="card">'+
    (list.length?'<div class="tbl-wrap"><table><thead><tr><th>Sản phẩm</th><th class="num">SL bán</th><th class="num">Doanh thu sau giảm</th><th class="num">Lãi gộp</th></tr></thead><tbody>'+
      list.map(function(item){return '<tr><td>'+esc(item.name)+'</td><td class="num">'+item.qty+'</td><td class="num">'+vnd(item.rev)+'</td><td class="num">'+vnd(item.profit)+'</td></tr>';}).join('')+
      '</tbody><tfoot><tr><th>Tổng</th><td class="num">'+sum.qty+'</td><td class="num">'+vnd(sum.rev)+'</td><td class="num">'+vnd(sum.profit)+'</td></tr></tfoot></table></div>':
      emptyBox({t:'Chưa có sản phẩm bán trong kỳ.'},'chart'))+'</section>';
};
A.repBy = function (el) {ui.rep.by=el.dataset.v;render();};

/* ---------- Cài đặt ---------- */
V['/settings'] = function () {
  return pageHead('Cài đặt','Thông tin cửa hàng và khổ in hoá đơn.')+
    '<form class="card card-b store-settings" data-submit="shopSave">'+
    field('st-name','Tên cửa hàng',shopInput('st-name',DB.shop))+
    field('st-address','Địa chỉ',shopInput('st-address',DB.shopInfo.address))+
    field('st-phone','Điện thoại',shopInput('st-phone',DB.shopInfo.phone))+
    field('st-footer','Chân hoá đơn',shopInput('st-footer',DB.shopInfo.footer))+
    field('st-size','Khổ in mặc định','<select id="st-size" class="input"><option value="k80">K80</option><option value="a5" '+(DB.shopInfo.size==='a5'?'selected':'')+'>A5</option></select>')+
    '<button class="btn primary">Lưu thay đổi</button></form>';
};
function shopInput(id,value){return '<input class="input" id="'+id+'" value="'+esc(value)+'">';}
A.shopSave = function () {
  clearErrs();
  var name=$('#st-name').value.trim();
  if(!name){setErr('st-name','Hãy nhập tên cửa hàng.');return;}
  DB.shop=name;DB.shopInfo={address:$('#st-address').value.trim(),phone:$('#st-phone').value.trim(),footer:$('#st-footer').value.trim(),size:$('#st-size').value};
  save();toast('Đã lưu cài đặt cửa hàng.');render();
};

/* ---------- Sau khi vẽ ---------- */
V.after = function (r) {
  if (r.path === '/products' && r.q.add && !ui.form) { history.replaceState(null, '', mkHash('/products', {})); openForm(productForm(null)); }
};
