/* Dữ liệu mẫu và phép tính lịch, kỳ công tự động, lương theo cài đặt. */
function makeSeed() {
  const credential = username => ({ username, password: 'demo123' });
  const person = (id, fullName, position, scheduleType, rate, extra = {}) => ({ id, fullName, position, phone: '', birthDate: '',
    startDate: '2025-03-01', status: 'active', scheduleType, account: null, rates: [{ date: '2025-03-01', ...rate }], ...extra });
  const employees = [
    person('e2', 'Trần Văn Minh', 'Quản lý cửa hàng', 'fixed', { kind: 'monthly', amount: 12000000 },
      { phone: '0901234567', birthDate: '1995-10-02', account: credential('minh') }),
    person('e5', 'Phạm Thu Hà', 'Kế toán', 'fixed', { kind: 'monthly', amount: 9000000 },
      { phone: '0938111222', birthDate: '1998-04-18', account: credential('thuha') }),
    person('e8', 'Bùi Thanh Tùng', 'Thủ kho', 'fixed', { kind: 'monthly', amount: 8500000 }, { birthDate: '1993-07-09' }),
    person('e3', 'Nguyễn Thị Lan', 'Pha chế', 'shift', { kind: 'hourly', amount: 30000 },
      { phone: '0912345678', birthDate: '2000-12-20', account: credential('lan'), canEditOwnShifts: true }),
    person('e6', 'Đỗ Quang Huy', 'Pha chế', 'shift', { kind: 'hourly', amount: 30000 }, { account: credential('huy') }),
    person('e7', 'Vũ Ngọc Mai', 'Thu ngân', 'shift', { kind: 'hourly', amount: 27000 }, { birthDate: '2003-02-11' }),
    { ...person('e4', 'Lê Hoài An', 'Phục vụ', 'shift', { kind: 'hourly', amount: 25000 }), startDate: '2026-12-01',
      rates: [{ date: '2026-12-01', kind: 'hourly', amount: 25000 }, { date: '2026-12-15', kind: 'hourly', amount: 28000 }] }
  ];
  const templates = [
    { id: 't1', name: 'Ca sáng', start: '07:00', end: '12:00', tint: 'amber' },
    { id: 't2', name: 'Ca chiều', start: '12:00', end: '17:00', tint: 'sky' },
    { id: 't4', name: 'Ca tối', start: '17:00', end: '22:00', tint: 'violet' },
    { id: 't3', name: 'Ca đêm', start: '22:00', end: '06:00', tint: 'rose' }
  ];
  const rules = [
    { id: 'r1', name: 'Phụ cấp gửi xe', description: '', direction: 'add', unit: 'money', value: 100000, employee: 'all' },
    { id: 'r3', name: 'Phụ cấp ăn trưa', description: '', direction: 'add', unit: 'perDay', value: 30000, employee: 'fixed' },
    { id: 'r2', name: 'Bảo hiểm (phần người lao động)', description: '', direction: 'subtract', unit: 'percent', value: 10.5, employee: 'fixed' }
  ];
  const standingShifts = [
    { employee: 'e3', date: '2026-01-01', shifts: ['t1', 't1', 't1', 't1', 't1', 't2', ''] },
    { employee: 'e6', date: '2026-01-01', shifts: ['t2', 't4', 't4', '', 't4', 't4', 't1'] },
    { employee: 'e7', date: '2026-01-01', shifts: ['t4', 't2', '', 't2', 't2', 't1', 't4'] },
    { employee: 'e4', date: '2026-12-01', shifts: ['t3', '', 't1', 't3', 't3', '', 't2'] }
  ];
  const leaves = [
    { id: 'l0', employee: 'e5', start: '2026-11-20', end: '2026-11-20', reason: 'Khám sức khoẻ', status: 'paid', created: '2026-11-15' },
    { id: 'l4', employee: 'e7', start: '2026-11-17', end: '2026-11-17', reason: 'Việc riêng', status: 'unpaid', created: '2026-11-12' },
    { id: 'l1', employee: 'e2', start: '2026-12-11', end: '2026-12-11', reason: 'Việc gia đình', status: 'paid', created: '2026-12-02' },
    { id: 'l3', employee: 'e6', start: '2026-12-12', end: '2026-12-12', reason: 'Thi cuối kỳ', status: 'pending', created: '2026-12-08' },
    { id: 'l2', employee: 'e5', start: '2026-12-17', end: '2026-12-18', reason: 'Về quê dự đám cưới', status: 'pending', created: '2026-12-09' }
  ];
  const holidays = [
    { id: 'h1', name: 'Ngày thành lập quán', start: '2026-12-24', end: '2026-12-24', paid: true },
    { id: 'h2', name: 'Tết Dương lịch', start: '2027-01-01', end: '2027-01-01', paid: true },
    { id: 'h3', name: 'Tết Nguyên đán', start: '2027-02-05', end: '2027-02-11', paid: true }
  ];
  const settings = {
    period: { startDay: 1, attendanceAfter: 3, payrollAfter: 7 },
    late: { grace: 5, penalty: true, amount: 20000 },
    overtime: { enabled: true, minMinutes: 30, mode: 'multiplier', weekday: 1.5, holiday: 3, amount: 40000 },
    leave: { paidDays: 12 },
    advance: { enabled: true, percent: 50, perPeriod: 2 },
    notify: { clock: true, late: true, leave: true, advance: true, report: true, period: true }
  };
  const database = { employees, templates, rules, leaves, holidays, settings, standingShifts, entries: [], payroll: {}, payEdits: {},
    fixed: [{ date: '2025-01-01', start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00', days: [0, 1, 2, 3, 4] }],
    dayHours: [{ date: '2026-12-31', start: '08:00', end: '12:00' }],
    roster: { '2026-12-13': { t1: ['e3', 'e7'], t2: ['e6'], t4: ['e4'] } },
    scheduleTypes: { fixed: true, shift: true },
    typeDefaults: { fixed: { kind: 'monthly', amount: 8000000 }, shift: { kind: 'hourly', amount: 28000 } },
    advances: [
      { id: 'a1', employee: 'e3', amount: 500000, reason: 'Đóng học phí', date: '2026-12-05', status: 'approved' },
      { id: 'a2', employee: 'e6', amount: 1000000, reason: 'Sửa xe', date: '2026-12-08', status: 'pending' }
    ],
    reports: [
      { id: 'p1', employee: 'e3', kind: 'payroll', period: '2026-11', date: '2026-12-04', status: 'open',
        message: 'Ngày 11/11 em làm đến 12:30 nhưng bảng công ghi 12:00.' }
    ],
    notices: [
      { id: 'n1', to: 'admin', kind: 'late', text: 'Phạm Thu Hà vào ca muộn 12 phút.', at: '2026-12-09T08:12', link: '#/', read: false },
      { id: 'n2', to: 'admin', kind: 'clock', text: 'Nguyễn Thị Lan đã vào Ca sáng lúc 06:57.', at: '2026-12-09T06:57', link: '#/', read: false },
      { id: 'n3', to: 'admin', kind: 'leave', text: 'Phạm Thu Hà xin nghỉ 17/12 – 18/12.', at: '2026-12-09T07:40', link: '#/leave', read: false },
      { id: 'n4', to: 'admin', kind: 'advance', text: 'Đỗ Quang Huy xin ứng 1.000.000 đ.', at: '2026-12-08T20:15', link: '#/advances', read: true },
      { id: 'n5', to: 'admin', kind: 'report', text: 'Nguyễn Thị Lan báo sai bảng lương tháng 11/2026.', at: '2026-12-04T09:30', link: '#/records?tab=payroll&period=2026-11', read: true },
      { id: 'n6', to: 'admin', kind: 'period', text: 'Đã chốt bảng công và tính lương tháng 11/2026. Hạn soát lương: hết 09/12.', at: '2026-12-03T00:05', link: '#/records?tab=payroll&period=2026-11', read: true },
      { id: 'n7', to: 'e3', kind: 'period', text: 'Bảng lương tháng 11/2026 đã tính. Kiểm tra và báo sai trước 10/12.', at: '2026-12-03T00:05', link: '#/records?tab=payroll&period=2026-11', read: false },
      { id: 'n8', to: 'e3', kind: 'advance', text: 'Đơn ứng 500.000 đ đã được duyệt.', at: '2026-12-05T10:00', link: '#/advances', read: true }
    ] };
  database.entries = seedEntries(database);
  return database;
}

/* Sinh lượt chấm công 01/10 → 08/12 theo lịch, có vài lượt trễ và làm thêm; hôm nay 3 người đang trong ca. */
function seedEntries(db) {
  const hash = text => [...text].reduce((sum, ch, i) => (sum * 31 + ch.charCodeAt(0) * (i + 7)) % 9973, 7);
  const rows = [];
  let n = 0;
  for (let date = '2026-10-01'; date <= '2026-12-08'; date = addDays(date, 1)) {
    for (const emp of db.employees) {
      const plan = scheduled(emp, date, db);
      if (!plan?.start) continue;
      const h = hash(emp.id + date);
      if (h % 41 === 0) continue;
      const late = h % 9 === 0 ? 8 + h % 9 : -(h % 6);
      const extra = h % 11 === 0 ? 45 + h % 40 : h % 5;
      const s = dtMin(date + 'T' + plan.start) + late;
      let e = dtMin(date + 'T' + plan.end) + extra;
      if (plan.end <= plan.start) e += 1440;
      rows.push({ id: 'c' + (++n), employee: emp.id, date, inAt: minToDt(s), outAt: minToDt(e), source: h % 13 === 0 ? 'Admin' : 'Nhân viên' });
    }
  }
  rows.push({ id: 'c' + (++n), employee: 'e2', date: '2026-11-21', inAt: '2026-11-21T09:00', outAt: '2026-11-21T12:00', source: 'Nhân viên' });
  rows.push({ id: 'c' + (++n), employee: 'e2', date: '2026-12-09', inAt: '2026-12-09T07:58', outAt: '', source: 'Nhân viên' });
  rows.push({ id: 'c' + (++n), employee: 'e5', date: '2026-12-09', inAt: '2026-12-09T08:12', outAt: '', source: 'Nhân viên' });
  rows.push({ id: 'c' + (++n), employee: 'e3', date: '2026-12-09', inAt: '2026-12-09T06:57', outAt: '', source: 'Nhân viên' });
  return rows;
}
const minToDt = m => { const d = new Date(m * 60000); return fmtD(d) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };

const lastDay = month => month + '-' + pad(daysInMonth(month));
const effective = (versions, date) => versions.filter(version => version.date <= date)
  .sort((a, b) => b.date.localeCompare(a.date))[0];
function configAt(item, date) {
  if (!item) return null;
  if (!item.versions) return item;
  const version = effective(item.versions, date);
  return version && !version.removed ? { ...version, id: item.id } : null;
}
function saveVersion(list, id, date, values) {
  let item = list.find(row => row.id === id);
  if (!item) { item = { id, versions: [] }; list.push(item); }
  if (!item.versions) item.versions = [{ ...item, date: '0001-01-01' }];
  item.versions = item.versions.filter(version => version.date !== date).concat({ ...values, date });
  Object.assign(item, values);
}
const templatesOn = date => DB.templates.map(item => configAt(item, date)).filter(Boolean);
const getEntry = (id, date) => DB.entries.find(entry => entry.employee === id && entry.date === date);
const openingEntry = id => DB.entries.find(entry => entry.employee === id && !entry.outAt);
const clone = data => JSON.parse(JSON.stringify(data));
const scheduleLabels = { fixed: 'Hành chính', shift: 'Theo ca' };
const typeTint = type => type === 'fixed' ? 'violet' : 'sky';
const typeIsEnabled = type => DB.scheduleTypes[type] === true;
const employeeIsActive = employee => employee?.status === 'active' && typeIsEnabled(employee.scheduleType);

/* ---- kỳ công: tự tính mỗi đêm, chốt theo số ngày cài đặt ---- */
const periodOf = date => { const s = DB.settings.period.startDay, m = monthOf(date); return s === 1 || +date.slice(8) < s ? m : addMonths(m, 1); };
function periodRange(key) {
  const s = DB.settings.period.startDay;
  return s === 1 ? [key + '-01', lastDay(key)] : [addMonths(key, -1) + '-' + pad(s), key + '-' + pad(s - 1)];
}
function periodTimes(key) {
  const [start, end] = periodRange(key), attClose = addDays(end, DB.settings.period.attendanceAfter);
  return { start, end, attClose, payClose: addDays(attClose, DB.settings.period.payrollAfter) };
}
function periodState(key) {
  const t = periodTimes(key);
  if (TODAY < t.start) return 'future';
  if (TODAY <= t.end) return 'running';
  if (TODAY < t.attClose) return 'closing';
  if (TODAY < t.payClose) return 'review';
  return 'locked';
}
const attendanceEditable = key => ['running', 'closing'].includes(periodState(key));
const payrollReady = key => ['review', 'locked'].includes(periodState(key));
const payrollEditable = key => periodState(key) === 'review';
const dateEditable = date => ['future', 'running', 'closing'].includes(periodState(periodOf(date)));
const periodLabel = key => DB.settings.period.startDay === 1 ? monthLabel(key) : 'Kỳ ' + key.slice(5) + '/' + key.slice(0, 4);
const periodDates = (key, upto) => { const [start, end] = periodRange(key), out = []; for (let d = start; d <= end && (!upto || d <= upto); d = addDays(d, 1)) out.push(d); return out; };
const computedUpto = key => { const end = periodRange(key)[1], y = addDays(TODAY, -1); return y < end ? y : end; };

/* ---- lịch: kế hoạch (chưa tính nghỉ) và lịch thực (có đơn nghỉ) ---- */
const holidayOn = (date, db = DB) => db.holidays.find(row => row.start <= date && row.end >= date);
const leaveOn = (id, date, db = DB) => db.leaves.find(row => row.employee === id && (row.status === 'paid' || row.status === 'unpaid') && row.start <= date && row.end >= date);
function fixedHours(date, db = DB) {
  const base = effective(db.fixed, date), custom = db.dayHours.find(row => row.date === date);
  if (custom) return { ...base, start: custom.start, end: custom.end, custom: true };
  return base?.days.includes(dow(date)) ? base : null;
}
function rosterRaw(date, db = DB) {
  if (db.roster[date]) return db.roster[date];
  const out = {};
  for (const emp of db.employees.filter(row => row.scheduleType === 'shift')) {
    const id = effective(db.standingShifts.filter(row => row.employee === emp.id), date)?.shifts[dow(date)];
    if (id) (out[id] ||= []).push(emp.id);
  }
  return out;
}
function planned(emp, date, db = DB) {
  if (!emp || date < emp.startDate || (emp.inactiveSince && date >= emp.inactiveSince)) return null;
  if (emp.scheduleType === 'shift') {
    const raw = rosterRaw(date, db), tid = Object.keys(raw).find(id => raw[id].includes(emp.id));
    const template = tid && configAt(db.templates.find(row => row.id === tid), date);
    return template ? { ...template, tid } : null;
  }
  const holiday = holidayOn(date, db);
  if (holiday) return { name: holiday.name, holiday: true, paid: holiday.paid };
  const hours = fixedHours(date, db);
  return hours ? { name: 'Hành chính', start: hours.start, end: hours.end, breakStart: hours.breakStart, breakEnd: hours.breakEnd, custom: hours.custom } : null;
}
function scheduled(emp, date, db = DB) {
  const plan = planned(emp, date, db), leave = plan?.start && leaveOn(emp.id, date, db);
  return leave ? { name: leave.status === 'paid' ? 'Nghỉ có lương' : 'Nghỉ không lương', leave: leave.status, plan } : plan;
}

/* ---- một lượt: giờ trong lịch, tăng ca, làm ngày lễ, trễ ---- */
const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
function windowOf(plan, date) {
  if (!plan?.start) return null;
  const start = dtMin(date + 'T' + plan.start);
  let end = dtMin(date + 'T' + plan.end);
  if (end <= start) end += 1440;
  return [start, end];
}
function analyze(entry, emp, db = DB) {
  const plan = planned(emp, entry.date, db), win = windowOf(plan, entry.date), set = db.settings;
  const lateRaw = win ? Math.max(0, dtMin(entry.inAt) - win[0]) : 0;
  const late = lateRaw > set.late.grace ? lateRaw : 0;
  if (!entry.outAt) return { open: true, worked: 0, regular: 0, ot: 0, holiday: 0, late };
  const i = dtMin(entry.inAt), o = dtMin(entry.outAt);
  const rest = plan?.breakStart ? overlap(i, o, dtMin(entry.date + 'T' + plan.breakStart), dtMin(entry.date + 'T' + plan.breakEnd)) : 0;
  const worked = o - i - rest;
  if (holidayOn(entry.date, db) && emp.scheduleType === 'fixed') return { worked, regular: 0, ot: 0, holiday: worked, late: 0 };
  const inside = win ? Math.max(0, overlap(i, o, win[0], win[1]) - rest) : 0;
  const extra = worked - inside;
  const ot = set.overtime.enabled && extra >= set.overtime.minMinutes ? extra : 0;
  return { worked, regular: worked - ot, ot, holiday: 0, late };
}
const minutesWorked = entry => analyze(entry, empById(entry.employee) || { scheduleType: 'shift' }).worked;

/* ---- tổng hợp một người trong kỳ (tới ngày đã tính) ---- */
function personPeriod(emp, key, db = DB) {
  const upto = computedUpto(key), all = periodDates(key), dates = all.filter(date => date <= upto);
  const entries = db.entries.filter(row => row.employee === emp.id && row.date >= all[0] && row.date <= upto);
  const sum = { emp, entries, workDays: 0, plannedWorked: 0, regular: 0, ot: 0, holiday: 0, lates: 0, missing: 0, paidLeave: 0, unpaidLeave: 0,
    paidHoliday: 0, absent: 0, standard: 0, dailyMin: 0, paidLeaveMin: 0, regularPay: 0 };
  for (const date of all) {
    const plan = planned(emp, date, db);
    if (plan?.start) { sum.standard++; const w = windowOf(plan, date); sum.dailyMin += w[1] - w[0] - (plan.breakStart ? toMin(plan.breakEnd) - toMin(plan.breakStart) : 0); }
    else if (plan?.holiday && plan.paid) sum.standard++;
  }
  sum.dailyMin = sum.standard ? sum.dailyMin / Math.max(1, sum.standard) : 480;
  for (const date of dates) {
    const plan = planned(emp, date, db), leave = plan?.start && leaveOn(emp.id, date, db), dayRows = entries.filter(row => row.date === date);
    if (plan?.holiday && plan.paid) sum.paidHoliday++;
    if (leave) {
      if (leave.status === 'paid') { sum.paidLeave++; const w = windowOf(plan, date); sum.paidLeaveMin += w[1] - w[0]; } else sum.unpaidLeave++;
    } else if (plan?.start && !dayRows.length && date < TODAY) sum.absent++;
    for (const row of dayRows) {
      const a = analyze(row, emp, db), rate = effective(emp.rates, date);
      if (a.open) { sum.missing++; continue; }
      sum.regular += a.regular; sum.ot += a.ot; sum.holiday += a.holiday; if (a.late) sum.lates++;
      if (rate?.kind === 'hourly') sum.regularPay += a.regular * rate.amount / 60;
    }
    if (dayRows.some(row => row.outAt)) { sum.workDays++; if (plan?.start) sum.plannedWorked++; }
  }
  return sum;
}

/* ---- phiếu lương: tự tính theo cài đặt, áp sửa tay của admin ---- */
function payLine(emp, key, db = DB) {
  const p = personPeriod(emp, key, db), end = periodRange(key)[1], rate = effective(emp.rates, end), set = db.settings;
  if (!rate) return null;
  let base, baseNote, hourly;
  if (rate.kind === 'monthly') {
    const paidDays = p.plannedWorked + p.paidLeave + p.paidHoliday;
    base = p.standard ? Math.round(rate.amount * Math.min(paidDays, p.standard) / p.standard) : 0;
    baseNote = paidDays + '/' + p.standard + ' ngày công · ' + money(rate.amount) + '/tháng';
    hourly = p.standard ? rate.amount / p.standard / (p.dailyMin / 60) : 0;
  } else {
    hourly = rate.amount;
    base = Math.round(p.regularPay + p.paidLeaveMin * rate.amount / 60);
    baseNote = fmtH(p.regular) + ' giờ × ' + money(rate.amount) + (p.paidLeave ? ' + ' + p.paidLeave + ' ngày phép' : '');
  }
  const items = [];
  const ot = set.overtime;
  if (p.ot && ot.enabled) items.push({ key: 'ot', name: 'Tăng ca', note: fmtH(p.ot) + ' giờ × ' + (ot.mode === 'multiplier' ? String(ot.weekday).replace('.', ',') + ' lương giờ' : money(ot.amount)),
    amount: Math.round(p.ot / 60 * (ot.mode === 'multiplier' ? hourly * ot.weekday : ot.amount)) });
  if (p.holiday) items.push({ key: 'holiday', name: 'Làm ngày lễ', note: fmtH(p.holiday) + ' giờ × ' + String(ot.holiday).replace('.', ',') + ' lương giờ',
    amount: Math.round(p.holiday / 60 * hourly * ot.holiday) });
  if (p.lates && set.late.penalty) items.push({ key: 'late', name: 'Phạt đi muộn', note: p.lates + ' lần × ' + money(set.late.amount), amount: -p.lates * set.late.amount });
  for (const raw of db.rules) {
    const rule = configAt(raw, end);
    if (!rule || !(rule.employee === 'all' || rule.employee === emp.id || rule.employee === emp.scheduleType)) continue;
    items.push({ key: 'rule:' + raw.id, name: rule.name, note: rule.unit === 'perDay' ? p.workDays + ' ngày × ' + money(rule.value) : ruleValueText(rule), amount: ruleAmount(rule, base, p.workDays) });
  }
  const [start] = periodRange(key);
  for (const adv of db.advances.filter(row => row.employee === emp.id && row.status === 'approved' && row.date >= start && row.date <= end)) {
    items.push({ key: 'adv:' + adv.id, name: 'Tạm ứng', note: vnDate(adv.date), amount: -adv.amount });
  }
  const edits = db.payEdits[key]?.[emp.id] || { over: {}, manual: [] };
  const shown = items.map(item => edits.over[item.key] ? { ...item, ...edits.over[item.key], edited: true } : item).filter(item => !item.removed)
    .concat(edits.manual.map(item => ({ ...item, key: 'm:' + item.id, manual: true })));
  return { employee: emp.id, name: emp.fullName, kind: rate.kind, base, baseNote, items: shown, sum: p };
}
function payLines(key) {
  const [start, end] = periodRange(key);
  if (periodState(key) === 'locked' && DB.payroll[key]) return DB.payroll[key].lines;
  const lines = DB.employees.filter(emp => emp.startDate <= end && (emp.status === 'active' || DB.entries.some(row => row.employee === emp.id && row.date >= start && row.date <= end)))
    .map(emp => payLine(emp, key)).filter(Boolean);
  if (periodState(key) === 'locked') { DB.payroll[key] = { lines: clone(lines) }; save(); }
  return lines;
}
function ruleAmount(rule, base, workedDays) {
  const value = rule.unit === 'percent' ? Math.round(base * rule.value / 100) : rule.unit === 'perDay' ? rule.value * workedDays : rule.value;
  return (rule.direction === 'add' ? 1 : -1) * value;
}
const ruleValueText = rule => rule.unit === 'percent' ? String(rule.value).replace('.', ',') + '% lương cơ bản' : money(rule.value) + (rule.unit === 'perDay' ? '/ngày công' : '/tháng');
const netPay = line => line.base + line.items.reduce((sum, item) => sum + item.amount, 0);
