import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outPath = path.join(rootDir, 'db', 'seed.sql');

// Hash for "demo123" (PBKDF2-SHA256, 100000 iterations)
const DEMO_HASH = 'LN1JQSGqHxPtfv7ql5gVAzUceq3gc9B5lSmLU+80J/E=';
const DEMO_SALT = '1mdJbcLJzn0n/tEzT5AggQ==';

function esc(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

function normalise(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function allocateDiscount(lineTotals, discount) {
  const subtotal = lineTotals.reduce((s, v) => s + v, 0);
  if (discount <= 0 || subtotal <= 0) return lineTotals.map(() => 0);
  const capped = Math.min(discount, subtotal);
  const shares = lineTotals.map((t) => Math.floor((capped * t) / subtotal));
  let rem = capped - shares.reduce((s, v) => s + v, 0);
  if (rem > 0) {
    let maxIdx = 0;
    for (let i = 1; i < lineTotals.length; i++) {
      if (lineTotals[i] > lineTotals[maxIdx]) maxIdx = i;
    }
    shares[maxIdx] += rem;
  }
  return shares;
}

const now = new Date();
const isoAt = (daysAgo, hour = 9, min = 0) => {
  const d = new Date(now.getTime() - daysAgo * 86400_000);
  d.setUTCHours(hour - 7, min, 0, 0);
  return d.toISOString();
};

const sql = [];
sql.push('-- Demo data for LOCAL runs only. Safe to run multiple times.');
sql.push('PRAGMA foreign_keys = OFF;');
sql.push('DELETE FROM sales_order_lines;');
sql.push('DELETE FROM sales_orders;');
sql.push('DELETE FROM stock_count_lines;');
sql.push('DELETE FROM stock_counts;');
sql.push('DELETE FROM stock_movements;');
sql.push('DELETE FROM stock_doc_lines;');
sql.push('DELETE FROM stock_docs;');
sql.push('DELETE FROM workspace_counters;');
sql.push('DELETE FROM products;');
sql.push('DELETE FROM customers;');
sql.push('DELETE FROM suppliers;');
sql.push('DELETE FROM categories;');
sql.push('DELETE FROM shop_settings;');
sql.push('DELETE FROM workspace_invites;');
sql.push('DELETE FROM workspace_members;');
sql.push('DELETE FROM workspaces;');
sql.push("DELETE FROM users WHERE username IN ('demo', 'nhanvien');");
sql.push('PRAGMA foreign_keys = ON;');
sql.push('');

const createdAt = isoAt(95, 8, 0);
sql.push(
  `INSERT INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at) VALUES ` +
    `(1, 'demo', 'Nguyễn Minh An', ${esc(DEMO_HASH)}, ${esc(DEMO_SALT)}, 100000, ${esc(createdAt)}), ` +
    `(2, 'nhanvien', 'Trần Thị Lan', ${esc(DEMO_HASH)}, ${esc(DEMO_SALT)}, 100000, ${esc(createdAt)});`,
);

sql.push(
  `INSERT INTO workspaces (id, name, color, created_by, created_at, updated_at) VALUES ` +
    `(1, 'Tạp hoá Minh An', 'orange', 1, ${esc(createdAt)}, ${esc(createdAt)});`,
);
sql.push(
  `INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES ` +
    `(1, 1, 'owner', ${esc(createdAt)}), (1, 2, 'member', ${esc(isoAt(92, 9, 0))});`,
);
sql.push(
  `INSERT INTO workspace_invites (id, workspace_id, invite_code, kind, role, created_by, created_at) VALUES ` +
    `(1, 1, 'TAPHOA7K', 'open', 'member', 1, ${esc(createdAt)});`,
);
sql.push(
  `INSERT INTO shop_settings (workspace_id, address, phone, receipt_footer, receipt_size, updated_at) VALUES ` +
    `(1, '12 Lê Lợi, phường Bến Thành, TP.HCM', '02838221234', 'Cảm ơn quý khách, hẹn gặp lại.', 'k80', ${esc(createdAt)});`,
);

const categories = ['Đồ uống', 'Bánh kẹo', 'Gia vị', 'Đồ gia dụng', 'Văn phòng phẩm'];
categories.forEach((c, idx) => {
  sql.push(
    `INSERT INTO categories (id, workspace_id, name, created_at, updated_at) VALUES (${idx + 1}, 1, ${esc(c)}, ${esc(createdAt)}, ${esc(createdAt)});`,
  );
});

const suppliers = [
  ['Công ty Minh Phát', '0901234567', '45 Nguyễn Huệ, Quận 1, TP.HCM'],
  ['Nhà phân phối Hồng Hà', '0918765432', '102 CMT8, Quận 3, TP.HCM'],
  ['Tổng kho Thành Công', '0933445566', '78 Lê Văn Việt, Thủ Đức'],
];
suppliers.forEach(([name, phone, address], idx) => {
  sql.push(
    `INSERT INTO suppliers (id, workspace_id, name, phone, address, note, search_text, created_at, updated_at) VALUES ` +
      `(${idx + 1}, 1, ${esc(name)}, ${esc(phone)}, ${esc(address)}, '', ${esc(normalise(`${name} ${phone}`))}, ${esc(createdAt)}, ${esc(createdAt)});`,
  );
});

const customerSeeds = [
  ['Chị Hoa', '0912345678'], ['Anh Tuấn', '0903456789'], ['Cô Ba bán xôi', '0987654321'],
  ['Chú Tư', '0919112233'], ['Em Linh', '0977223344'], ['Anh Hùng', '0908334455'],
  ['Chị Mai', '0932445566'], ['Bác Bảy', '0945556677'], ['Bạn Nam', '0966667788'],
  ['Chị Thảo', '0914778899'], ['Anh Khoa', '0905889900'], ['Cô Sáu', '0978990011'],
  ['Chị Ngọc', '0938112244'], ['Anh Dũng', '0917223355'], ['Em Vy', '0983334466'],
  ['Chú Tám', '0909445577'], ['Chị Phương', '0915556688'], ['Anh Bảo', '0936667799'],
  ['Cô Tư', '0948778800'], ['Em Huy', '0972889911'], ['Chú Hai', ''], ['Bác Năm', ''],
  ['Chị Lan', ''], ['Anh Minh', ''], ['Cô Chín', ''],
];
customerSeeds.forEach(([name, phone], idx) => {
  sql.push(
    `INSERT INTO customers (id, workspace_id, name, phone, note, search_text, created_by, created_at, updated_at) VALUES ` +
      `(${idx + 1}, 1, ${esc(name)}, ${esc(phone)}, '', ${esc(normalise(`${name} ${phone}`))}, 1, ${esc(createdAt)}, ${esc(createdAt)});`,
  );
});

const productSpecs = [
  ['Cà phê hạt 500g', 'gói', 1, 150000, 95000, 5],
  ['Trà xanh 0 độ 450ml', 'chai', 1, 10000, 6500, 12],
  ['Nước suối Aquafina 500ml', 'chai', 1, 6000, 3500, 15],
  ['Sữa tươi Vinamilk 1L', 'hộp', 1, 38000, 29000, 6],
  ['Nước ngọt Coca Cola 330ml', 'lon', 1, 12000, 8000, 10],
  ['Trà đào túi lọc Cozy', 'hộp', 1, 35000, 24000, 5],
  ['Bánh quy bơ Danisa 454g', 'hộp', 2, 135000, 102000, 4],
  ['Kẹo dẻo Alpenliebe', 'gói', 2, 18000, 12000, 8],
  ['Bánh gạo One One', 'gói', 2, 22000, 15000, 6],
  ['Snack khoai tây Lay’s', 'gói', 2, 15000, 10500, 10],
  ['Bánh Oreo Vani', 'gói', 2, 19000, 13000, 8],
  ['Sô cô la KitKat', 'thanh', 2, 16000, 11000, 6],
  ['Nước mắm Nam Ngư 750ml', 'chai', 3, 42000, 32000, 5],
  ['Dầu ăn Simply 1L', 'chai', 3, 58000, 46000, 5],
  ['Hạt nêm Knorr 400g', 'gói', 3, 36000, 27000, 5],
  ['Đường trắng Biên Hoà 1kg', 'gói', 3, 28000, 21000, 6],
  ['Muối i-ốt 500g', 'gói', 3, 8000, 4500, 10],
  ['Tương ớt Chinsu 250g', 'chai', 3, 18000, 12500, 6],
  ['Nước rửa chén Sunlight 750g', 'chai', 4, 34000, 25000, 5],
  ['Bột giặt OMO 800g', 'gói', 4, 48000, 36000, 4],
  ['Giấy ăn Pulppy 100 tờ', 'gói', 4, 20000, 13500, 8],
  ['Khăn ướt em bé', 'gói', 4, 25000, 17000, 6],
  ['Túi rác tự huỷ cuộn', 'cuộn', 4, 22000, 14000, 5],
  ['Nước lau sàn Sunlight 1L', 'chai', 4, 39000, 28000, 4],
  ['Bút bi Thiên Long TL-027', 'cây', 5, 5000, 2800, 20],
  ['Vở kẻ ngang 100 trang', 'quyển', 5, 12000, 7500, 10],
  ['Giấy A4 Double A 70gsm', 'ram', 5, 85000, 68000, 4],
  ['Băng keo trong 5cm', 'cuộn', 5, 18000, 11000, 6],
  ['Kéo văn phòng nhỏ', 'cái', 5, 25000, 16000, 3],
  ['Sổ tay A5 bìa cứng', 'quyển', 5, 35000, 22000, 4],
];

// Target ending stock: 24 normal, 6 low stock (indexes 22..27), 2 out of stock (indexes 28..29)
const products = productSpecs.map(([name, unit, categoryId, salePrice, costPrice, threshold], idx) => ({
  id: idx + 1,
  sku: `SP-${String(idx + 1).padStart(6, '0')}`,
  name,
  unit,
  categoryId,
  salePrice,
  costPrice,
  threshold,
  stock: 0,
}));

const stockDocs = [];
const stockDocLines = [];
const movements = [];
let docIdSeq = 0;
let movIdSeq = 0;
let pnSeq = 0;
let pxSeq = 0;

function addStockDoc(type, reason, supplierId, note, daysAgo, lines, userId = 1) {
  docIdSeq++;
  const code =
    type === 'in'
      ? `PN-${String(++pnSeq).padStart(6, '0')}`
      : `PX-${String(++pxSeq).padStart(6, '0')}`;
  const ts = isoAt(daysAgo, 9, 15);
  let totalCost = 0;
  for (const l of lines) {
    const p = products[l.productId - 1];
    const uc = l.unitCost ?? p.costPrice;
    totalCost += l.qty * uc;
    stockDocLines.push({ docId: docIdSeq, productId: l.productId, qty: l.qty, unitCost: uc });
    const delta = type === 'in' ? l.qty : -l.qty;
    p.stock += delta;
    movIdSeq++;
    movements.push({
      id: movIdSeq,
      productId: l.productId,
      qtyChange: delta,
      balanceAfter: p.stock,
      sourceType: type,
      sourceId: docIdSeq,
      userId,
      createdAt: ts,
    });
  }
  stockDocs.push({
    id: docIdSeq,
    code,
    type,
    reason,
    supplierId,
    note,
    totalCost,
    userId,
    createdAt: ts,
  });
  return docIdSeq;
}

// 8 purchase receipts across 90 days
for (let b = 0; b < 8; b++) {
  const daysAgo = 90 - b * 10;
  const supId = (b % 3) + 1;
  const batchLines = [];
  for (let i = 0; i < products.length; i++) {
    const qty = i >= 28 ? 8 : i >= 22 ? 6 : 25;
    if (b === 0 || i % 4 === b % 4) {
      batchLines.push({ productId: products[i].id, qty, unitCost: products[i].costPrice });
    }
  }
  addStockDoc('in', 'purchase', supId, `Nhập hàng đợt ${b + 1}`, daysAgo, batchLines, b % 2 === 0 ? 1 : 2);
}

// 2 out docs
addStockDoc('out', 'damaged', null, 'Hàng móp vỏ', 40, [{ productId: 5, qty: 2 }], 1);
addStockDoc('out', 'internal', null, 'Dùng tại cửa hàng', 20, [{ productId: 21, qty: 1 }], 1);

// 150 sales orders across 90 days (indices 1..150, 3 cancelled)
const orders = [];
const orderLines = [];
let dhSeq = 0;

for (let i = 1; i <= 150; i++) {
  dhSeq++;
  const code = `DH-${String(dhSeq).padStart(6, '0')}`;
  const daysAgo = Math.floor(((150 - i) / 150) * 89);
  const ts = isoAt(daysAgo, 10 + (i % 9), (i * 7) % 60);
  const hasCust = i % 5 !== 0 && i % 5 !== 4; // 60%
  const custIdx = hasCust ? ((i * 3) % 25) : -1;
  const custId = hasCust ? custIdx + 1 : null;
  const custName = hasCust ? customerSeeds[custIdx][0] : '';
  const custPhone = hasCust ? customerSeeds[custIdx][1] : '';
  const payMethod = i % 20 < 13 ? 'cash' : 'transfer'; // 65% cash
  const isCancelled = i === 30 || i === 85 || i === 130;

  // Pick 1..2 products with enough stock (avoid 22..30 so low/out stays predictable)
  const pIdx1 = (i * 7) % 22;
  const pIdx2 = (i * 11 + 3) % 22;
  const picked = pIdx1 === pIdx2 ? [products[pIdx1]] : [products[pIdx1], products[pIdx2]];

  const rawLines = picked
    .filter((p) => p.stock >= 2)
    .map((p) => ({
      product: p,
      qty: 1,
      lineTotal: p.salePrice,
    }));

  if (rawLines.length === 0) {
    // fallback to product 1 with stock topup if needed
    products[0].stock += 10;
    rawLines.push({ product: products[0], qty: 1, lineTotal: products[0].salePrice });
  }

  const subtotal = rawLines.reduce((s, l) => s + l.lineTotal, 0);
  const discount = i % 10 < 3 ? Math.min(10000, Math.floor(subtotal * 0.05)) : 0; // 30% have discount
  const lineDiscounts = allocateDiscount(
    rawLines.map((l) => l.lineTotal),
    discount,
  );
  const total = subtotal - discount;
  const costTotal = rawLines.reduce((s, l) => s + l.qty * l.product.costPrice, 0);

  orders.push({
    id: dhSeq,
    code,
    status: isCancelled ? 'cancelled' : 'done',
    subtotal,
    discount,
    total,
    costTotal,
    paymentMethod: payMethod,
    customerId: custId,
    customerName: custName,
    customerPhone: custPhone,
    createdBy: i % 3 === 0 ? 2 : 1,
    createdAt: ts,
    cancelledAt: isCancelled ? isoAt(daysAgo, 19, 0) : null,
    cancelledBy: isCancelled ? 1 : null,
    cancelReason: isCancelled ? 'Khách đổi ý' : '',
    searchText: normalise(`${code} ${custName} ${custPhone}`),
  });

  rawLines.forEach((l, idx) => {
    orderLines.push({
      orderId: dhSeq,
      productId: l.product.id,
      sku: l.product.sku,
      name: l.product.name,
      unit: l.product.unit,
      qty: l.qty,
      unitPrice: l.product.salePrice,
      unitCost: l.product.costPrice,
      lineTotal: l.lineTotal,
      lineDiscount: lineDiscounts[idx],
    });
    l.product.stock -= l.qty;
    movIdSeq++;
    movements.push({
      id: movIdSeq,
      productId: l.product.id,
      qtyChange: -l.qty,
      balanceAfter: l.product.stock,
      sourceType: 'sale',
      sourceId: dhSeq,
      userId: i % 3 === 0 ? 2 : 1,
      createdAt: ts,
    });
    if (isCancelled) {
      l.product.stock += l.qty;
      movIdSeq++;
      movements.push({
        id: movIdSeq,
        productId: l.product.id,
        qtyChange: l.qty,
        balanceAfter: l.product.stock,
        sourceType: 'sale_cancel',
        sourceId: dhSeq,
        userId: 1,
        createdAt: isoAt(daysAgo, 19, 0),
      });
    }
  });
}

// Adjust products 23..30 so 6 are low stock and 2 are 0 stock
for (let i = 22; i < 28; i++) {
  const p = products[i];
  const target = Math.max(1, p.threshold - 1);
  if (p.stock > target) {
    addStockDoc('out', 'adjust_down', null, 'Điều chỉnh kiểm tra', 12, [{ productId: p.id, qty: p.stock - target }], 1);
  }
}
for (let i = 28; i < 30; i++) {
  const p = products[i];
  if (p.stock > 0) {
    addStockDoc('out', 'adjust_down', null, 'Hết hàng mẫu', 10, [{ productId: p.id, qty: p.stock }], 1);
  }
}

// 2 Stock counts: KK-000001 balanced (creates 1 PN + 1 PX), KK-000002 draft (12 lines, 7 counted)
const balInId = addStockDoc('in', 'adjust_up', null, 'Cân bằng kho theo KK-000001', 15, [{ productId: 1, qty: 2 }], 1);
const balOutId = addStockDoc('out', 'adjust_down', null, 'Cân bằng kho theo KK-000001', 15, [{ productId: 2, qty: 1 }], 1);

// Emit products with exact final stock_qty
for (const p of products) {
  sql.push(
    `INSERT INTO products (id, workspace_id, sku, name, unit, category_id, sale_price, cost_price, low_stock_threshold, stock_qty, active, note, search_text, created_at, updated_at) VALUES ` +
      `(${p.id}, 1, ${esc(p.sku)}, ${esc(p.name)}, ${esc(p.unit)}, ${p.categoryId}, ${p.salePrice}, ${p.costPrice}, ${p.threshold}, ${p.stock}, 1, '', ${esc(normalise(`${p.sku} ${p.name}`))}, ${esc(createdAt)}, ${esc(createdAt)});`,
  );
}

for (const d of stockDocs) {
  sql.push(
    `INSERT INTO stock_docs (id, workspace_id, code, type, reason, supplier_id, note, status, total_cost, created_by, created_at) VALUES ` +
      `(${d.id}, 1, ${esc(d.code)}, ${esc(d.type)}, ${esc(d.reason)}, ${esc(d.supplierId)}, ${esc(d.note)}, 'done', ${d.totalCost}, ${d.userId}, ${esc(d.createdAt)});`,
  );
}

for (const l of stockDocLines) {
  sql.push(
    `INSERT INTO stock_doc_lines (doc_id, product_id, qty, unit_cost) VALUES (${l.docId}, ${l.productId}, ${l.qty}, ${l.unitCost});`,
  );
}

for (const o of orders) {
  sql.push(
    `INSERT INTO sales_orders (id, workspace_id, code, status, subtotal, discount, total, cost_total, payment_method, customer_id, customer_name, customer_phone, note, search_text, created_by, created_at, cancelled_at, cancelled_by, cancel_reason) VALUES ` +
      `(${o.id}, 1, ${esc(o.code)}, ${esc(o.status)}, ${o.subtotal}, ${o.discount}, ${o.total}, ${o.costTotal}, ${esc(o.paymentMethod)}, ${esc(o.customerId)}, ${esc(o.customerName)}, ${esc(o.customerPhone)}, '', ${esc(o.searchText)}, ${o.createdBy}, ${esc(o.createdAt)}, ${esc(o.cancelledAt)}, ${esc(o.cancelledBy)}, ${esc(o.cancelReason)});`,
  );
}

for (const l of orderLines) {
  sql.push(
    `INSERT INTO sales_order_lines (order_id, product_id, sku, name, unit, qty, unit_price, unit_cost, line_total, line_discount) VALUES ` +
      `(${l.orderId}, ${l.productId}, ${esc(l.sku)}, ${esc(l.name)}, ${esc(l.unit)}, ${l.qty}, ${l.unitPrice}, ${l.unitCost}, ${l.lineTotal}, ${l.lineDiscount});`,
  );
}

for (const m of movements) {
  sql.push(
    `INSERT INTO stock_movements (id, workspace_id, product_id, qty_change, balance_after, source_type, source_id, created_by, created_at) VALUES ` +
      `(${m.id}, 1, ${m.productId}, ${m.qtyChange}, ${m.balanceAfter}, ${esc(m.sourceType)}, ${m.sourceId}, ${m.userId}, ${esc(m.createdAt)});`,
  );
}

sql.push(
  `INSERT INTO stock_counts (id, workspace_id, code, status, note, created_by, created_at, updated_at, balanced_at, balanced_by, in_doc_id, out_doc_id) VALUES ` +
    `(1, 1, 'KK-000001', 'balanced', 'Kiểm định kỳ tháng trước', 1, ${esc(isoAt(15, 14, 0))}, ${esc(isoAt(15, 15, 0))}, ${esc(isoAt(15, 15, 0))}, 1, ${balInId}, ${balOutId}), ` +
    `(2, 1, 'KK-000002', 'draft', 'Kiểm kệ đồ uống và bánh kẹo', 2, ${esc(isoAt(1, 16, 0))}, ${esc(isoAt(1, 16, 30))}, NULL, NULL, NULL, NULL);`,
);

sql.push(
  `INSERT INTO stock_count_lines (count_id, product_id, counted_qty, system_qty, diff, unit_cost) VALUES ` +
    `(1, 1, ${products[0].stock}, ${products[0].stock - 2}, 2, ${products[0].costPrice}), ` +
    `(1, 2, ${products[1].stock}, ${products[1].stock + 1}, -1, ${products[1].costPrice});`,
);

for (let i = 1; i <= 12; i++) {
  const counted = i <= 7 ? products[i - 1].stock + (i === 3 ? -1 : i === 5 ? 2 : 0) : null;
  sql.push(
    `INSERT INTO stock_count_lines (count_id, product_id, counted_qty) VALUES (2, ${i}, ${esc(counted)});`,
  );
}

sql.push(
  `INSERT INTO workspace_counters (workspace_id, kind, last_no) VALUES ` +
    `(1, 'SP', ${products.length}), (1, 'PN', ${pnSeq}), (1, 'PX', ${pxSeq}), (1, 'DH', ${dhSeq}), (1, 'KK', 2);`,
);

fs.writeFileSync(outPath, sql.join('\n') + '\n', 'utf8');
console.log(`Generated ${outPath}: ${products.length} products, ${orders.length} orders, ${movements.length} movements.`);
