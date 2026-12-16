/* Công và lương theo kỳ. Không có nút tạo/chốt: hệ thống tự tính công mỗi đêm cho ngày hôm trước,
   tự chốt công và tính lương, tự chốt lương theo ngày cài đặt. Admin sửa trong hạn, nhân viên báo sai. */
const recordLabels = { attendance: 'Bảng công', payroll: 'Bảng lương' };
const recordHref = (tab, period = '') => '#/records?tab=' + tab + (period ? '&period=' + period : '');
const kpi = (label, value, tint, test, sub = '') => '<div class="kpi t-' + tint + '" data-metric="' + test + '"><small>' + label + '</small><b class="num">' + value + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
function attState(key) {
  const state = periodState(key);
  return state === 'running' ? ['Đang ghi công', 'violet'] : state === 'closing' ? ['Chờ chốt', 'amber'] : ['Đã chốt', 'teal'];
}
function payState(key) {
  const state = periodState(key);
  return state === 'review' ? ['Đang soát', 'amber'] : state === 'locked' ? ['Đã chốt', 'teal'] : ['Chưa tính', 'slate'];
}
function recordPeriods() {
  const current = periodOf(TODAY), first = isAdmin() ? '2026-10-01' : meEmp().startDate;
  return [0, 1, 2, 3].map(i => addMonths(current, -i)).filter(key => periodRange(key)[1] >= first);
}
function timeline(key) {
  const t = periodTimes(key);
  const step = (label, date, done, current) => '<li class="tl-step' + (done ? ' done' : current ? ' current' : '') + '"><i>' + (done ? icon('check') : '') + '</i><span><b>' + label + '</b><small>' + date + '</small></span></li>';
  return '<ol class="tl" aria-label="Mốc của kỳ">' + step('Ghi công', vnShort(t.start) + ' – ' + vnShort(t.end), TODAY > t.end, TODAY >= t.start && TODAY <= t.end) +
    step('Chốt công, tính lương', vnShort(t.attClose), TODAY >= t.attClose, TODAY > t.end && TODAY < t.attClose) +
    step('Chốt lương', vnShort(t.payClose), TODAY >= t.payClose, TODAY >= t.attClose && TODAY < t.payClose) + '</ol>';
}
function recordsList(tab) {
  return '<div class="period-list">' + recordPeriods().map(key => {
    const [att, attTint] = attState(key), [pay, payTint] = payState(key), [start, end] = periodRange(key);
    const reports = isAdmin() ? DB.reports.filter(row => row.period === key && row.status === 'open').length : 0;
    return '<a class="card period-row" href="' + recordHref(tab, key) + '" data-test="records-open-period" data-id="' + key + '"><span class="date-box"><b>' + key.slice(5) +
      '</b><small>' + key.slice(0, 4) + '</small></span><span class="pr-title"><strong>' + periodLabel(key) + '</strong><small class="muted">' + vnShort(start) + ' – ' + vnShort(end) +
      '</small></span>' + timeline(key) + '<span class="pr-chips"><span class="step"><small>Công</small>' + chip(att, attTint) + '</span><span class="step"><small>Lương</small>' + chip(pay, payTint) + '</span>' +
      (reports ? chip(reports + ' báo sai', 'rose', false) : '') + '</span>' + icon('right') + '</a>';
  }).join('') + '</div>';
}
SCREENS.records = () => {
  const tab = UI.routeQuery.get('tab') === 'payroll' ? 'payroll' : 'attendance';
  const key = UI.routeQuery.get('period');
  const valid = recordPeriods().includes(key);
  const tabs = '<nav class="seg seg-links" aria-label="Công và lương">' + Object.entries(recordLabels).map(([id, label]) =>
    '<a class="tab ' + (id === tab ? 'on' : '') + '" href="' + recordHref(id, valid ? key : '') + '"' + (id === tab ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') + '</nav>';
  if (!valid) return pageHead(tabs, '<span class="muted sm">' + icon('timer') + ' Tự tính lúc 00:05 mỗi đêm' + (isAdmin() ? ' · <a href="#/settings?group=period">Đổi ngày chốt</a>' : '') + '</span>') + recordsList(tab);
  UI.period = key;
  return pageHead('<a class="btn btn-sm" href="' + recordHref(tab) + '">' + icon('left') + 'Các kỳ</a>' + tabs, '') +
    (tab === 'attendance' ? attendanceDetail(key) : payrollDetail(key));
};
function detailHead(title, state, actions, key) {
  return '<section class="card detail-card"><div class="detail-head"><div><h2>' + title + '</h2>' + chip(state[0], state[1]) + '</div><div class="row wrap">' + actions + '</div></div>' + timeline(key) + '</section>';
}
function reportPanel(key, kind) {
  const rows = DB.reports.filter(row => row.period === key && row.kind === kind && (isAdmin() || row.employee === P.user));
  if (!rows.length) return '';
  return panel('Báo sai ' + (kind === 'attendance' ? 'bảng công' : 'bảng lương') + ' <span class="count-chip">' + rows.length + '</span>', '<div class="leave-list">' + rows.map(row => {
    const person = empById(row.employee);
    return '<div class="leave-row" data-record-id="' + row.id + '">' + avatar(person) + '<div class="grow"><strong>' + esc(person.fullName) + ' · ' + vnShort(row.date) + '</strong><small>' + esc(row.message) +
      (row.reply ? ' · Admin: ' + esc(row.reply) : '') + '</small></div>' + chip(row.status === 'open' ? 'Chưa xử lý' : 'Đã xử lý') +
      (isAdmin() && row.status === 'open' ? action('report-done', icon('check') + 'Đã xử lý', 'class="btn-sm" data-id="' + row.id + '"') : '') + '</div>';
  }).join('') + '</div>', '', 'report-panel');
}
const visiblePeople = key => { const [, end] = periodRange(key); return DB.employees.filter(emp => (isAdmin() || emp.id === P.user) && emp.startDate <= end && (emp.status === 'active' || DB.entries.some(row => row.employee === emp.id && row.date <= end && row.date >= periodRange(key)[0]))); };

/* ---- bảng công ---- */
function attendanceDetail(key) {
  const t = periodTimes(key), state = periodState(key), editable = attendanceEditable(key), upto = computedUpto(key);
  const sums = visiblePeople(key).map(emp => personPeriod(emp, key));
  const total = sums.reduce((a, s) => ({ minutes: a.minutes + s.regular + s.ot, ot: a.ot + s.ot, lates: a.lates + s.lates, missing: a.missing + s.missing }), { minutes: 0, ot: 0, lates: 0, missing: 0 });
  const actions = (isAdmin() ? action('attendance-export', icon('download') + 'Xuất CSV') : '') +
    (!isAdmin() && editable ? action('report-add', icon('flag') + 'Báo sai bảng công', 'data-kind="attendance"') : '');
  const info = state === 'future' ? '' : '<p class="hint-box' + (editable ? '' : ' done') + '">' + icon(editable ? 'timer' : 'circlecheck') + '<span>' + (editable
    ? 'Tự cập nhật lúc 00:05 mỗi đêm' + (upto >= t.start ? ', đã tính đến hết <b>' + vnDate(upto) + '</b>' : '') + '. ' + (isAdmin() ? 'Sửa giờ được đến hết <b>' + vnDate(addDays(t.attClose, -1)) + '</b>, sau đó hệ thống chốt công và tính lương.' : 'Thấy sai thì bấm Báo sai trước <b>' + vnDate(t.attClose) + '</b>.')
    : 'Đã chốt ngày ' + vnDate(t.attClose) + '. Không sửa được nữa.') + '</span></p>';
  const kpis = '<div class="kpis">' + (isAdmin() ? kpi('Nhân viên', sums.length, 'violet', 'people') : kpi('Ngày công', sums[0]?.workDays || 0, 'violet', 'days')) +
    kpi('Giờ công', fmtH(total.minutes) + ' giờ', 'sky', 'hours') + kpi('Tăng ca', fmtH(total.ot) + ' giờ', 'amber', 'ot') +
    kpi(isAdmin() ? 'Lượt trễ · thiếu giờ ra' : 'Lượt trễ', total.lates + (isAdmin() ? ' · ' + total.missing : ''), total.lates || total.missing ? 'rose' : 'teal', 'issues') + '</div>';
  const table = '<section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nhân viên</th><th class="r">Ngày công</th><th class="r">Giờ công</th><th class="r">Tăng ca</th><th class="r">Nghỉ có / không lương</th><th class="r">Trễ</th><th class="r">Vắng</th><th><span class="sr-only">Chi tiết</span></th></tr></thead><tbody>' +
    sums.map(s => '<tr class="open-row" data-act="attendance-person" data-emp="' + s.emp.id + '" data-record-id="' + s.emp.id + '"><th scope="row"><span class="row">' + avatar(s.emp) + '<span>' + esc(s.emp.fullName) +
      '<small class="muted block">' + scheduleLabels[s.emp.scheduleType] + '</small></span></span></th><td class="r num">' + s.workDays + (s.missing ? ' ' + chip('Thiếu ra ' + s.missing, 'rose', false) : '') +
      '</td><td class="r num">' + fmtH(s.regular) + '</td><td class="r num">' + (s.ot ? fmtH(s.ot) : '—') + '</td><td class="r num">' + s.paidLeave + ' / ' + s.unpaidLeave + '</td><td class="r num">' + (s.lates || '—') +
      '</td><td class="r num">' + (s.absent || '—') + '</td><td class="r">' + action('attendance-person', 'Từng ngày' + icon('right'), 'class="btn-ghost btn-sm" data-emp="' + s.emp.id + '"') + '</td></tr>').join('') +
    '</tbody></table></div></section>';
  return detailHead('Bảng công ' + periodLabel(key).toLowerCase(), attState(key), actions, key) + info + kpis + reportPanel(key, 'attendance') + table;
}
ACTS['attendance-person'] = button => {
  const emp = button.dataset.emp;
  if (isAdmin() || emp === P.user) openSheet('attendancePerson', { emp, period: UI.period });
};
function dayNotes(person, date, row) {
  const plan = planned(person, date), shift = shiftAt(person, date), notes = [];
  if (shift?.leave) notes.push(chip(shift.name, shiftTint(shift), false));
  if (plan?.holiday) notes.push(chip(plan.name, 'teal', false));
  if (row) {
    const a = analyze(row, person);
    if (a.open) notes.push(chip('Thiếu giờ ra', 'rose', false));
    if (a.late) notes.push(chip('Trễ ' + a.late + "'", 'amber', false));
    if (a.ot) notes.push(chip('Tăng ca ' + fmtH(a.ot) + 'g', 'violet', false));
    if (a.holiday) notes.push(chip('Làm lễ ' + fmtH(a.holiday) + 'g', 'teal', false));
    if (row.source === 'Sửa tay') notes.push(chip('Sửa tay', 'slate', false));
  } else if (plan?.start && !shift?.leave && date < TODAY) notes.push(chip('Vắng', 'rose', false));
  return notes.join(' ');
}
SHEETS.attendancePerson = ({ emp, period }) => {
  const person = empById(emp), editable = isAdmin() && attendanceEditable(period), upto = periodState(period) === 'running' ? TODAY : computedUpto(period);
  const rows = periodDates(period, upto).filter(date => getEntry(emp, date) || planned(person, date)).reverse().map(date => {
    const row = getEntry(emp, date), plan = planned(person, date), a = row && analyze(row, person);
    return '<tr data-record-id="' + (row?.id || date) + '"><td><b>' + vnShort(date) + '</b> <small class="muted">' + DOW[dow(date)] + '</small></td><td class="muted sm">' + (plan?.start ? plan.start + '–' + plan.end : plan ? '—' : 'Ngoài lịch') +
      '</td><td class="num">' + displayStamp(row?.inAt, date) + '</td><td class="num">' + (row && !row.outAt ? '—' : displayStamp(row?.outAt, date)) + '</td><td class="num">' + (a && !a.open ? fmtH(a.worked) : '—') +
      '</td><td>' + dayNotes(person, date, row) + '</td>' + (editable ? '<td>' + action('edit-time', icon('pencil'), 'class="btn-ghost btn-sm" aria-label="Sửa giờ ' + vnShort(date) + '" data-emp="' + emp + '" data-date="' + date + '" data-period="' + period + '"') + '</td>' : '') + '</tr>';
  }).join('');
  const s = personPeriod(person, period);
  return { title: 'Công từng ngày', desc: esc(person.fullName) + ' · ' + periodLabel(period),
    body: '<div class="mini-kv"><span><small>Ngày công</small><b>' + s.workDays + '</b></span><span><small>Giờ công</small><b>' + fmtH(s.regular) + '</b></span><span><small>Tăng ca</small><b>' + fmtH(s.ot) + '</b></span><span><small>Trễ</small><b>' + s.lates + '</b></span></div>' +
      (rows ? '<div class="tbl-wrap"><table class="tbl tbl-sm"><thead><tr><th>Ngày</th><th>Lịch</th><th>Vào</th><th>Ra</th><th>Giờ</th><th>Ghi chú</th>' + (editable ? '<th></th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="muted">Chưa có ngày nào.</p>'),
    footer: editable ? action('attendance-add', icon('plus') + 'Thêm lượt', 'data-emp="' + emp + '"') + action('close-sheet', 'Đóng', '', true)
      : !isAdmin() && attendanceEditable(period) ? action('report-add', icon('flag') + 'Báo sai bảng công', 'data-kind="attendance"') : action('close-sheet', 'Đóng') };
};
ACTS['attendance-add'] = button => { if (isAdmin() && attendanceEditable(UI.period)) openSheet('attendanceAdd', { emp: button.dataset.emp, period: UI.period }); };
SHEETS.attendanceAdd = ({ period }) => ({ title: 'Chọn ngày cần thêm lượt', body: dateField('Ngày làm', 'date', computedUpto(period) >= periodRange(period)[0] ? computedUpto(period) : TODAY),
  footer: action('close-sheet', 'Huỷ') + submitSheet('Tiếp tục') });
FORMS.attendanceAdd = (form, values) => {
  const { emp, period } = UI.sheet.props;
  if (!isAdmin() || !attendanceEditable(period)) return;
  const [start, end] = periodRange(period);
  if (!showErrs(form, values.date >= start && values.date <= end && values.date <= TODAY && values.date >= empById(emp).startDate ? {} :
    { date: 'Chọn ngày trong kỳ, từ ngày vào làm đến hôm nay.' })) return;
  if (getEntry(emp, values.date)) { openSheet('time', { emp, date: values.date, period }); return; }
  openSheet('time', { emp, date: values.date, period });
};
ACTS['attendance-export'] = () => {
  if (!isAdmin()) return;
  const key = UI.period, [start, end] = periodRange(key);
  downloadCsv('bang-cong-' + key + '.csv', [['Ngày', 'Nhân viên', 'Giờ vào', 'Giờ ra', 'Phút công', 'Phút tăng ca', 'Phút trễ'],
    ...DB.entries.filter(row => row.date >= start && row.date <= end).map(row => { const emp = empById(row.employee), a = analyze(row, emp);
      return [vnDate(row.date), emp?.fullName, row.inAt, row.outAt, a.open ? '' : a.regular, a.ot, a.late]; })]);
};

/* ---- bảng lương ---- */
function payrollDetail(key) {
  const t = periodTimes(key), ready = payrollReady(key), editable = payrollEditable(key);
  const actions = (isAdmin() && ready ? action('payroll-export', icon('download') + 'Xuất CSV') : '') +
    (!isAdmin() && editable ? action('report-add', icon('flag') + 'Báo sai bảng lương', 'data-kind="payroll"') : '');
  const head = detailHead('Bảng lương ' + periodLabel(key).toLowerCase(), payState(key), actions, key);
  if (!ready) return head + emptyState('timer', 'Bảng lương sẽ tự tính ngày <b>' + vnDate(t.attClose) + '</b>, ngay khi chốt công.' + (isAdmin() ? ' Có thể xem công đang ghi ở Bảng công.' : ''),
    '<a class="btn" href="' + recordHref('attendance', key) + '">Mở bảng công</a>');
  const lines = payLines(key).filter(line => isAdmin() || line.employee === P.user);
  const part = (line, test) => line.items.filter(test).reduce((sum, item) => sum + item.amount, 0);
  const isExtra = item => item.key === 'ot' || item.key === 'holiday';
  const totals = lines.reduce((a, line) => ({ base: a.base + line.base, extra: a.extra + part(line, isExtra), other: a.other + part(line, item => !isExtra(item)), net: a.net + netPay(line) }), { base: 0, extra: 0, other: 0, net: 0 });
  const info = '<p class="hint-box' + (editable ? '' : ' done') + '">' + icon(editable ? 'pencil' : 'circlecheck') + '<span>' + (editable
    ? 'Đang soát. ' + (isAdmin() ? 'Sửa khoản cộng/trừ của từng phiếu đến hết <b>' + vnDate(addDays(t.payClose, -1)) + '</b>; ngày ' + vnShort(t.payClose) + ' hệ thống chốt lương.' : 'Số liệu có thể còn thay đổi. Thấy sai thì bấm Báo sai trước <b>' + vnDate(t.payClose) + '</b>.')
    : 'Đã chốt ngày ' + vnDate(t.payClose) + '.') + '</span></p>';
  const kpis = '<div class="kpis">' + kpi('Lương cơ bản', money(totals.base), 'violet', 'base') + kpi('Tăng ca, ngày lễ', moneySigned(totals.extra), 'amber', 'extra') +
    kpi('Khoản cộng/trừ khác', moneySigned(totals.other), totals.other >= 0 ? 'teal' : 'rose', 'adjust') + kpi('Thực nhận', money(totals.net), 'sky', 'net') + '</div>';
  const table = '<section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nhân viên</th><th class="r">Lương cơ bản</th><th class="r">Tăng ca, lễ</th><th class="r">Cộng/trừ khác</th><th class="r">Thực nhận</th><th><span class="sr-only">Phiếu</span></th></tr></thead><tbody>' +
    lines.map(line => { const person = empById(line.employee) || { id: line.employee, fullName: line.name };
      return '<tr class="open-row" data-act="payroll-line" data-emp="' + line.employee + '" data-record-id="' + line.employee + '"><th scope="row"><span class="row">' + avatar(person) + '<span>' + esc(line.name) +
        '<small class="muted block">' + esc(line.baseNote) + '</small></span></span></th><td class="r num">' + money(line.base) + '</td><td class="r num">' + (part(line, isExtra) ? moneySigned(part(line, isExtra)) : '—') +
        '</td><td class="r num">' + moneySigned(part(line, item => !isExtra(item))) + (line.items.some(item => item.edited || item.manual) ? ' ' + chip('Sửa tay', 'amber', false) : '') + '</td><td class="r num"><b>' + money(netPay(line)) + '</b></td><td class="r">' +
        action('payroll-line', 'Phiếu' + icon('right'), 'class="btn-ghost btn-sm" data-emp="' + line.employee + '"') + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  return head + info + kpis + reportPanel(key, 'payroll') + table;
}
ACTS['payroll-export'] = () => {
  if (!isAdmin() || !payrollReady(UI.period)) return;
  const key = UI.period;
  downloadCsv('bang-luong-' + key + (payrollEditable(key) ? '-dang-soat' : '') + '.csv', [['Nhân viên', 'Lương cơ bản', 'Cộng/trừ', 'Thực nhận'],
    ...payLines(key).map(line => [line.name, line.base, netPay(line) - line.base, netPay(line)])]);
};
const findLine = (emp, key) => (isAdmin() || emp === P.user) && payrollReady(key) ? payLines(key).find(line => line.employee === emp) : null;
ACTS['payroll-line'] = button => { if (findLine(button.dataset.emp, UI.period)) openSheet('payslip', { emp: button.dataset.emp, period: UI.period }); };
const editsOf = (key, emp) => { DB.payEdits[key] ||= {}; return DB.payEdits[key][emp] ||= { over: {}, manual: [] }; };
SHEETS.payslip = ({ emp, period }) => {
  const line = findLine(emp, period), editable = isAdmin() && payrollEditable(period);
  const row = item => '<div class="stepline"><span>' + esc(item.name) + (item.note ? '<small>' + esc(item.note) + '</small>' : '') + '</span>' + (item.edited || item.manual ? chip('Sửa tay', 'amber', false) : '') + '<b class="num">' + moneySigned(item.amount) + '</b>' +
    (editable ? '<span class="row">' + action('pay-item-edit', icon('pencil'), 'class="btn-ghost btn-sm" data-key="' + item.key + '" aria-label="Sửa ' + esc(item.name) + '"') +
      action('pay-item-remove', icon('trash'), 'class="btn-ghost btn-sm" data-key="' + item.key + '" aria-label="Bỏ ' + esc(item.name) + '"') + '</span>' : '') + '</div>';
  return { title: 'Phiếu lương', desc: esc(line.name) + ' · ' + periodLabel(period) + (payrollEditable(period) ? ' · đang soát' : ''),
    body: '<div class="slip-total"><small>Thực nhận</small><b class="num">' + money(netPay(line)) + '</b></div><div class="stepline"><span>Lương cơ bản<small>' + esc(line.baseNote) + '</small></span><b class="num">' + money(line.base) + '</b></div>' +
      line.items.map(row).join('') + (editable ? '<h3 class="form-sec">Thêm khoản phát sinh</h3><div class="grid2">' + field('Tên khoản', 'name', textInput('name', '', 'placeholder="Ví dụ: Thưởng doanh số"')) +
        options('Cộng hoặc trừ', 'direction', [['add', 'Cộng'], ['subtract', 'Trừ']], 'add') + field('Số tiền', 'value', textInput('value', '', 'data-money="1" inputmode="numeric"')) +
        field('Lý do', 'reason', textInput('reason', '')) + '</div>' : ''),
    footer: editable ? action('close-sheet', 'Đóng') + submitSheet('Thêm khoản') : !isAdmin() && payrollEditable(period) ? action('report-add', icon('flag') + 'Báo sai bảng lương', 'data-kind="payroll"') : action('close-sheet', 'Đóng') };
};
function readMoneyItem(values, needName) {
  const errors = {}, amount = parseMoney(values.value || '');
  if (needName && !values.name.trim()) errors.name = 'Vui lòng nhập tên khoản.';
  const message = moneyFieldError(values.value || '', amount, { min: 1 }); if (message) errors.value = message;
  if (!values.reason.trim()) errors.reason = 'Vui lòng nhập lý do.';
  return { errors, amount: (values.direction === 'subtract' ? -1 : 1) * (amount || 0) };
}
FORMS.payslip = (form, values) => {
  const { emp, period } = UI.sheet.props;
  if (!isAdmin() || !payrollEditable(period)) return;
  const { errors, amount } = readMoneyItem(values, true);
  if (!showErrs(form, errors)) return;
  editsOf(period, emp).manual.push({ id: uid('m'), name: values.name.trim(), note: values.reason.trim(), amount });
  refresh(); toast('Đã thêm khoản phát sinh.');
};
ACTS['pay-item-edit'] = button => { const { emp, period } = UI.sheet.props; if (isAdmin() && payrollEditable(period)) openSheet('payItem', { emp, period, key: button.dataset.key }); };
SHEETS.payItem = ({ emp, period, key }) => {
  const item = findLine(emp, period).items.find(row => row.key === key);
  return { title: 'Sửa khoản · ' + item.name, desc: 'Giá trị tự tính: ' + esc(item.note || ''),
    body: options('Cộng hoặc trừ', 'direction', [['add', 'Cộng'], ['subtract', 'Trừ']], item.amount < 0 ? 'subtract' : 'add') +
      field('Số tiền', 'value', textInput('value', fmtNum(item.amount), 'data-money="1" inputmode="numeric"')) + field('Lý do sửa', 'reason', textInput('reason', '')),
    footer: action('pay-item-back', 'Quay lại') + submitSheet('Lưu khoản') };
};
ACTS['pay-item-back'] = () => openSheet('payslip', { emp: UI.sheet.props.emp, period: UI.sheet.props.period });
FORMS.payItem = (form, values) => {
  const { emp, period, key } = UI.sheet.props;
  if (!isAdmin() || !payrollEditable(period)) return;
  const { errors, amount } = readMoneyItem(values, false);
  if (!showErrs(form, errors)) return;
  const edits = editsOf(period, emp);
  if (key.startsWith('m:')) Object.assign(edits.manual.find(row => 'm:' + row.id === key), { amount, note: values.reason.trim() });
  else edits.over[key] = { amount, note: 'Sửa tay: ' + values.reason.trim() };
  save(); render(); openSheet('payslip', { emp, period }); toast('Đã sửa khoản.');
};
ACTS['pay-item-remove'] = button => {
  const { emp, period } = UI.sheet.props, key = button.dataset.key;
  if (!isAdmin() || !payrollEditable(period)) return;
  confirmBox({ title: 'Bỏ khoản này khỏi phiếu?', confirm: 'Bỏ khoản', danger: true, onOk: () => {
    const edits = editsOf(period, emp);
    if (key.startsWith('m:')) edits.manual = edits.manual.filter(row => 'm:' + row.id !== key); else edits.over[key] = { removed: true };
    refresh(); toast('Đã bỏ khoản.');
  } });
};

/* ---- nhân viên báo sai, admin xử lý ---- */
ACTS['report-add'] = button => {
  const kind = button.dataset.kind, ok = kind === 'payroll' ? payrollEditable(UI.period) : attendanceEditable(UI.period);
  if (!isAdmin() && ok) openSheet('report', { kind, period: UI.period });
};
SHEETS.report = ({ kind, period }) => ({ title: 'Báo sai ' + (kind === 'payroll' ? 'bảng lương' : 'bảng công'), desc: periodLabel(period) + ' · admin sẽ sửa và báo lại cho bạn.',
  body: field('Sai ở đâu?', 'message', '<textarea id="f-message" name="message" placeholder="Ví dụ: Ngày 05/12 em ra ca lúc 17:30 nhưng bảng ghi 17:00."></textarea>', 'Ghi rõ ngày và giờ đúng.'),
  footer: action('close-sheet', 'Huỷ') + submitSheet('Gửi báo sai') });
FORMS.report = (form, values) => {
  const { kind, period } = UI.sheet.props, message = values.message.trim();
  if (isAdmin()) return;
  if (!showErrs(form, !message ? { message: 'Vui lòng mô tả chỗ sai.' } : [...message].length > 500 ? { message: 'Tối đa 500 ký tự.' } : {})) return;
  DB.reports.push({ id: uid('p'), employee: P.user, kind, period, date: TODAY, status: 'open', message });
  notify('admin', 'report', meEmp().fullName + ' báo sai ' + (kind === 'payroll' ? 'bảng lương ' : 'bảng công ') + periodLabel(period).toLowerCase() + '.', recordHref(kind, period));
  closeSheet(); refresh(); toast('Đã gửi báo sai cho admin.');
};
ACTS['report-done'] = button => {
  const row = DB.reports.find(item => item.id === button.dataset.id && item.status === 'open');
  if (!isAdmin() || !row) return;
  confirmBox({ title: 'Đánh dấu đã xử lý?', body: 'Nhân viên sẽ nhận thông báo kèm phản hồi.', input: { label: 'Phản hồi (không bắt buộc)', placeholder: 'Ví dụ: Đã sửa giờ ra ngày 11/11.', max: 200, maxError: 'Tối đa 200 ký tự.' },
    confirm: 'Đã xử lý', onOk: reply => {
      Object.assign(row, { status: 'done', reply });
      notify(row.employee, 'report', 'Admin đã xử lý báo sai ' + (row.kind === 'payroll' ? 'bảng lương' : 'bảng công') + (reply ? ': ' + reply : '.'), recordHref(row.kind, row.period));
      refresh(); toast('Đã xử lý báo sai.');
    } });
};
