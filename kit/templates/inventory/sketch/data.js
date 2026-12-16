/* Dữ liệu mẫu: Tạp hoá Minh An. Sinh có quy luật để sổ kho khớp tồn. Không thuộc sản phẩm. */
var DAY_MS = 86400000;
var TODAY0 = new Date(2026, 11, 9).getTime(); // 09/12/2026 00:00

function buildSeed() {
  var s = 20261209;
  function rnd() { s |= 0; s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function at(d, h, m) { return TODAY0 - d * DAY_MS + h * 3600000 + m * 60000; }

  var categories = [
    { id: 1, name: 'Đồ uống' }, { id: 2, name: 'Bánh kẹo' }, { id: 3, name: 'Gia vị' },
    { id: 4, name: 'Đồ gia dụng' }, { id: 5, name: 'Văn phòng phẩm' }
  ];
  var suppliers = [
    { id: 1, name: 'Công ty TNHH Phân phối Hưng Thịnh', phone: '028 3812 3456', address: '215 Nguyễn Trãi, Quận 5, TP.HCM', note: 'Giao hàng thứ ba và thứ sáu' },
    { id: 2, name: 'Đại lý bánh kẹo Thanh Hương', phone: '0912 345 678', address: '12 Lê Lợi, Biên Hoà, Đồng Nai', note: 'Chiết khấu 3% khi nhập trên 5 triệu' },
    { id: 3, name: 'Nhà phân phối gia vị Bảy Hoà', phone: '0903 456 789', address: '48 Trần Hưng Đạo, Cần Thơ', note: '' }
  ];
  var custDefs = [
    ['Chị Hoa', '0912345678'], ['Anh Tuấn', '0903456789'], ['Cô Ba bán xôi', ''], ['Chú Sáu', '0987654321'], ['Chị Lan Anh', '0934567890'],
    ['Anh Minh', '0978123456'], ['Bà Tư', '0965432109'], ['Cô Thuý', '0919876543'], ['Anh Dũng', '0908765432'], ['Chị Mai', '0922334455'],
    ['Anh Phúc', '0944556677'], ['Cô Liên', '0988112233'], ['Chị Ngọc', '0977889900'], ['Anh Khoa', '0911223344'], ['Chú Bảy', '0933445566'],
    ['Chị Thảo', '0966778899'], ['Anh Long', '0955667788'], ['Cô Hạnh', '0900112233'], ['Chị Yến', '0944001122'], ['Anh Quân', '0922113344'],
    ['Bác Năm', ''], ['Chị Diệu', ''], ['Anh Hải', '0905001122'], ['Cô Tám', ''], ['Em Vy', '']
  ];
  var customers = custDefs.map(function (c, i) { return { id: i + 1, name: c[0], phone: c[1], note: i === 0 ? 'Hay mua cà phê và sữa cho quán' : i === 2 ? 'Lấy hàng buổi sáng' : '' }; });
  // [tên, đơn vị, danh mục, giá bán, giá nhập, ngưỡng, tồn cuối mong muốn]
  var defs = [
    ['Cà phê hoà tan G7 (hộp 18 gói)', 'hộp', 1, 55000, 42000, 5, 24],
    ['Trà xanh 0 độ 455ml', 'chai', 1, 10000, 7500, 10, 3],
    ['Nước suối Aquafina 500ml', 'chai', 1, 6000, 4200, 20, 85],
    ['Sữa tươi Vinamilk 1 lít', 'hộp', 1, 34000, 28500, 6, 18],
    ['Cà phê sữa lon Birdy', 'lon', 1, 12000, 9000, 10, 40],
    ['Nước ngọt Coca-Cola lon 330ml', 'lon', 1, 11000, 8300, 12, 0],
    ['Bia Tiger lon 330ml', 'lon', 1, 17000, 14500, 12, 36],
    ['Nước tăng lực Redbull', 'lon', 1, 12000, 9500, 10, 8],
    ['Bánh quy Cosy', 'gói', 2, 28000, 22000, 5, 15],
    ['Kẹo dẻo Hải Hà', 'gói', 2, 15000, 11000, 5, 4],
    ['Snack Oishi tôm cay', 'gói', 2, 6000, 4500, 15, 60],
    ['Bánh gạo One One', 'gói', 2, 22000, 17000, 5, 12],
    ['Kẹo cao su Doublemint', 'gói', 2, 8000, 5800, 5, 20],
    ['Bánh Chocopie hộp 12 cái', 'hộp', 2, 38000, 31000, 5, 9],
    ['Mì Hảo Hảo tôm chua cay', 'gói', 2, 4500, 3500, 30, 120],
    ['Nước mắm Nam Ngư 500ml', 'chai', 3, 38000, 31000, 5, 14],
    ['Dầu ăn Simply 1 lít', 'chai', 3, 62000, 53000, 5, 5],
    ['Đường trắng Biên Hoà', 'kg', 3, 24000, 20000, 10, 35],
    ['Muối i-ốt 500g', 'gói', 3, 6000, 4000, 10, 0],
    ['Hạt nêm Knorr 400g', 'gói', 3, 36000, 29000, 5, 11],
    ['Tương ớt Chinsu 250g', 'chai', 3, 18000, 13500, 6, 2],
    ['Bột ngọt Ajinomoto 400g', 'gói', 3, 32000, 26000, 5, 10],
    ['Nước rửa chén Sunlight 750g', 'chai', 4, 32000, 26000, 5, 13],
    ['Bột giặt OMO 3kg', 'túi', 4, 98000, 84000, 3, 6],
    ['Giấy vệ sinh Pulppy (lốc 10 cuộn)', 'lốc', 4, 45000, 37000, 5, 3],
    ['Bàn chải đánh răng Colgate', 'cái', 4, 18000, 13000, 5, 16],
    ['Bút bi Thiên Long TL-027', 'cây', 5, 5000, 3200, 20, 75],
    ['Vở Hồng Hà 96 trang', 'quyển', 5, 14000, 10000, 10, 18],
    ['Băng keo trong 5cm', 'cuộn', 5, 12000, 8000, 10, 22],
    ['Giấy A4 Double A (ram 500 tờ)', 'ram', 5, 85000, 72000, 3, 11]
  ];
  var products = defs.map(function (d, i) {
    return { id: i + 1, sku: 'SP-' + ('000000' + (i + 1)).slice(-6), name: d[0], unit: d[1], cat: d[2], price: d[3], cost: d[4], thr: d[5], qty: 0, active: i !== 12, note: '', _t: d[6] };
  });
  function P(id) { return products[id - 1]; }

  var staff = ['Nguyễn Minh An', 'Trần Thị Lan', 'Lê Quốc Huy'];
  var orders = [], docs = [], moves = [];
  var counters = { SP: 30, PN: 0, PX: 0, DH: 0, KK: 0 };
  var mid = 0;
  function mv(ts, pid, delta, type, ref, kind, refId) { moves.push({ id: ++mid, ts: ts, pid: pid, delta: delta, type: type, ref: ref, kind: kind, refId: refId, after: 0 }); }
  function code(k) { counters[k]++; return k + '-' + ('000000' + counters[k]).slice(-6); }

  // 1. Đơn bán 92 ngày, khoảng 150 đơn
  var raw = [];
  for (var d = 91; d >= 0; d--) {
    var n = d === 0 ? 4 : d === 1 ? 3 : (rnd() < 0.55 ? 1 : 2);
    for (var k = 0; k < n; k++) {
      var h = d === 0 ? ri(8, 14) : ri(8, 21);
      raw.push({ ts: at(d, h, ri(0, 59)), d: d });
    }
  }
  raw.sort(function (a, b) { return a.ts - b.ts; });
  var cancelIdx = { 18: 'Khách đổi ý, không lấy hàng', 70: 'Nhập nhầm số lượng', 120: 'Khách thanh toán trùng đơn' };
  raw.forEach(function (o, i) {
    var nl = ri(1, 4), used = {}, lines = [];
    for (var j = 0; j < nl; j++) {
      var pid = ri(1, 30); if (used[pid]) continue; used[pid] = 1;
      var cancel = cancelIdx[i] !== undefined;
      if (cancel && P(pid)._t < 10) continue;
      lines.push({ pid: pid, qty: ri(1, 3) });
    }
    if (!lines.length) lines.push({ pid: 3, qty: 2 });
    var sub = 0;
    lines = lines.map(function (l) { var p = P(l.pid); sub += p.price * l.qty; return { pid: l.pid, name: p.name, sku: p.sku, unit: p.unit, qty: l.qty, price: p.price, cost: p.cost, disc: 0 }; });
    var disc = rnd() < 0.3 ? Math.min(Math.round(sub * 0.05 / 1000) * 1000, sub) : 0;
    if (disc) { // chia giảm giá vào dòng theo tỷ lệ, phần lẻ dồn vào dòng lớn nhất
      var left = disc, big = 0;
      lines.forEach(function (l, ix) { l.disc = Math.floor(disc * l.price * l.qty / sub); left -= l.disc; if (l.price * l.qty > lines[big].price * lines[big].qty) big = ix; });
      lines[big].disc += left;
    }
    var cancelled = cancelIdx[i] !== undefined;
    var cid = rnd() < 0.6 ? ri(1, 22) : 0, cu = cid ? customers[cid - 1] : null;
    orders.push({ id: i + 1, code: code('DH'), ts: o.ts, lines: lines, sub: sub, discount: disc, total: sub - disc, method: rnd() < 0.65 ? 'cash' : 'transfer', by: staff[ri(0, 2)], status: cancelled ? 'cancelled' : 'done', cancelReason: cancelled ? cancelIdx[i] : '', cancelTs: cancelled ? o.ts + 2 * 3600000 : 0, customerId: cid, customerName: cu ? cu.name : '', customerPhone: cu ? cu.phone : '' });
  });
  var sold = {};
  orders.forEach(function (o) {
    o.lines.forEach(function (l) {
      mv(o.ts, l.pid, -l.qty, 'sale', o.code, 'order', o.id);
      if (o.status === 'done') sold[l.pid] = (sold[l.pid] || 0) + l.qty;
      else mv(o.cancelTs, l.pid, l.qty, 'cancel', o.code, 'order', o.id);
    });
  });

  // 2. Phiếu xuất (2 thường + 1 điều chỉnh sau kiểm kho), phiếu nhập (7 + 1 điều chỉnh)
  var pxDefs = [{ d: 20, pid: 7, qty: 3, reason: 'Hàng hỏng', note: 'Lon bị móp, rò rỉ' }, { d: 6, pid: 12, qty: 2, reason: 'Dùng nội bộ', note: 'Nhân viên dùng' }];
  var pxQty = {};
  pxDefs.concat([{ pid: 11, qty: 3 }]).forEach(function (x) { pxQty[x.pid] = (pxQty[x.pid] || 0) + x.qty; });
  var adjIn = { 9: 2 };
  var extraByDoc = [[], [], [], [], [], [], []], nextDoc = 0, openLines = [];
  products.forEach(function (p) {
    var req = (sold[p.id] || 0) + p._t + (pxQty[p.id] || 0) - (adjIn[p.id] || 0);
    var extra = 0;
    if (p._t >= 10 && p.id % 3 === 0) { extra = 6; extraByDoc[nextDoc++ % 7].push({ pid: p.id, qty: 6 }); }
    openLines.push({ pid: p.id, qty: req - extra });
  });
  var pnDays = [92, 76, 62, 48, 34, 22, 11, 3];
  function mkDoc(kind, d, h, lines, reason, sup, note, by, src, countId) {
    var c = code(kind === 'in' ? 'PN' : 'PX'), total = 0;
    var ls = lines.map(function (l) { var p = P(l.pid); total += p.cost * l.qty; return { pid: l.pid, name: p.name, sku: p.sku, unit: p.unit, qty: l.qty, cost: p.cost }; });
    var doc = { id: docs.length + 1, code: c, kind: kind, reason: reason, supplierId: sup, note: note || '', ts: at(d, h, ri(0, 59)), lines: ls, total: total, status: 'done', by: by, cancelReason: '', src: src || '', countId: countId || 0 };
    docs.push(doc);
    ls.forEach(function (l) { mv(doc.ts, l.pid, kind === 'in' ? l.qty : -l.qty, kind === 'in' ? 'in' : 'out', c, 'doc', doc.id); });
    return doc;
  }
  mkDoc('in', pnDays[0], 8, openLines, 'Nhập từ nhà cung cấp', 1, 'Nhập hàng mở cửa hàng', staff[0]);
  for (var i = 1; i < 8; i++) {
    var ex = extraByDoc[i - 1].filter(function (e) { return e.qty > 0; });
    if (ex.length) mkDoc('in', pnDays[i], 9, ex, 'Nhập từ nhà cung cấp', (i % 3) + 1, i === 3 ? 'Giao thiếu 1 thùng, đã báo NCC' : '', staff[i % 2]);
  }
  pxDefs.forEach(function (x) { mkDoc('out', x.d, 17, [{ pid: x.pid, qty: x.qty }], x.reason, 0, x.note, staff[0]); });
  // Phiếu kiểm KK-000001 đã cân bằng (14 ngày trước): +2 Bánh quy Cosy, -3 Snack Oishi
  var kk1 = code('KK');
  var pnAdj = mkDoc('in', 14, 18, [{ pid: 9, qty: 2 }], 'Điều chỉnh tăng', 0, 'Cân bằng kho theo ' + kk1, staff[0], 'Kiểm kho ' + kk1, 1);
  var pxAdj = mkDoc('out', 14, 18, [{ pid: 11, qty: 3 }], 'Điều chỉnh giảm', 0, 'Cân bằng kho theo ' + kk1, staff[0], 'Kiểm kho ' + kk1, 1);

  // 3. Tính tồn và sổ kho theo thời gian
  moves.sort(function (a, b) { return a.ts - b.ts || a.id - b.id; });
  var run = {};
  moves.forEach(function (m, i) { m.id = i + 1; run[m.pid] = (run[m.pid] || 0) + m.delta; m.after = run[m.pid]; });
  products.forEach(function (p) { p.qty = run[p.id] || 0; delete p._t; });

  // 4. Phiếu kiểm
  var counts = [];
  counts.push({ id: 1, code: kk1, ts: at(14, 16, 5), note: 'Kiểm kệ bánh kẹo', status: 'balanced', by: staff[0], inDocId: pnAdj.id, outDocId: pxAdj.id, cancelReason: '',
    lines: [{ pid: 9, sys: 13, counted: 15 }, { pid: 11, sys: 63, counted: 60 }, { pid: 10, sys: 4, counted: 4 }, { pid: 12, sys: 12, counted: 12 }, { pid: 14, sys: 9, counted: 9 }] });
  var kk2 = code('KK');
  var cl = [];
  for (var q = 1; q <= 12; q++) {
    var sys = P(q).qty, counted = null;
    if (q <= 7) counted = q === 2 ? sys + 1 : q === 4 ? Math.max(sys - 2, 0) : q === 6 ? 0 : sys;
    cl.push({ pid: q, sys: sys, counted: counted });
  }
  counts.push({ id: 2, code: kk2, ts: at(1, 9, 30), note: 'Kiểm kệ đồ uống cuối tháng', status: 'open', by: staff[1], inDocId: 0, outDocId: 0, cancelReason: '', lines: cl });

  var lastTs = 0;
  moves.forEach(function (m) { if (m.ts > lastTs) lastTs = m.ts; });
  return { shop:'Tạp hoá Minh An',account:{name:'Nguyễn Minh An',login:'demo',password:'demo123'},
    promotions:[{id:1,name:'Giảm 5% cho hoá đơn từ 100.000 ₫',type:'percent',value:5,min:100000,from:'',to:'',active:true}],
    loyalty:{enabled:true,per:10000}, shopInfo: { address: '12 Lê Lợi, phường Bến Thành, TP.HCM', phone: '0283 822 1234', footer: 'Cảm ơn quý khách, hẹn gặp lại.', size: 'k80' },
    categories: categories, suppliers: suppliers, customers: customers, products: products, orders: orders, docs: docs, moves: moves, counts: counts, counters: counters, lastTs: lastTs };
}
