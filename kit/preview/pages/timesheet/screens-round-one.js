/* Cài đặt: 4 nhóm, 11 mục. Giá trị đơn sửa ngay trên thẻ rồi Lưu; danh sách (ca mẫu, ngày lễ, khoản) thêm/sửa bằng sheet. */
const SETTING_GROUPS = [
  ['Lịch làm', [['types', 'Loại lịch', 'sliders'], ['fixed', 'Hành chính', 'calendar'], ['shift', 'Theo ca', 'repeat'], ['holidays', 'Ngày nghỉ lễ', 'gift']]],
  ['Chấm công', [['late', 'Đi muộn', 'alarm'], ['overtime', 'Tăng ca', 'timer'], ['leave', 'Nghỉ phép', 'plane']]],
  ['Lương', [['pay', 'Khoản cộng, trừ', 'wallet'], ['advance', 'Ứng lương', 'banknote'], ['period', 'Kỳ công và lương', 'circlecheck']]],
  ['Khác', [['notify', 'Thông báo', 'bell']]]
];
const setCard = (title, desc, body, right = '', cls = '') => '<section class="card set-card ' + cls + '"><div class="panel-h"><div><h2>' + title + '</h2>' +
  (desc ? '<p class="muted sm">' + desc + '</p>' : '') + '</div>' + right + '</div>' + body + '</section>';
const setForm = (name, body, note = '') => '<form class="set-form" data-form="' + name + '" novalidate>' + body + '<div class="set-save"><button class="btn btn-primary" type="submit">' + icon('check') + 'Lưu</button>' +
  (note ? '<span class="muted sm">' + note + '</span>' : '') + '</div></form>';
const numField = (label, name, value, unit, extra = '') => field(label, name, '<div class="unit-input">' + textInput(name, value, 'inputmode="decimal" ' + extra) + '<span>' + unit + '</span></div>');
const switchRow = (name, label, sub, checked, attrs = '') => '<label class="set-row switch-row"><span class="grow">' + label + (sub ? '<small class="muted">' + sub + '</small>' : '') + '</span>' +
  '<input type="checkbox" class="switch" name="' + name + '" value="1"' + (checked ? ' checked' : '') + ' ' + attrs + '></label>';
const numText = n => String(n).replace('.', ',');
const readNum = (raw, min, max, int) => { const n = Number(String(raw).trim().replace(',', '.')); return String(raw).trim() && Number.isFinite(n) && n >= min && n <= max && (!int || Number.isInteger(n)) ? n : null; };
function defaultPayCard(type) {
  const value = DB.typeDefaults[type];
  return setCard('Lương mặc định', 'Điền sẵn khi thêm nhân viên ' + scheduleLabels[type].toLowerCase() + '; sửa được từng người trong Nhân viên.',
    setForm('typeDefault-' + type, '<div class="grid2">' + options('Kiểu lương', 'kind', [['hourly', 'Theo giờ'], ['monthly', 'Cố định theo tháng']], value.kind) +
      field('Mức lương', 'amount', '<div class="unit-input">' + textInput('amount', fmtNum(value.amount), 'data-money="1" inputmode="numeric"') + '<span>đ</span></div>') + '</div>'));
}
function fixedSettings() {
  const fixed = effective(DB.fixed, TODAY) || DB.fixed[0];
  const hours = setCard('Giờ làm mặc định', 'Áp dụng cho mọi nhân viên hành chính từ hôm nay. Làm ngoài giờ này được tính tăng ca.', setForm('setFixed',
    '<fieldset><legend>Ngày làm trong tuần</legend><div class="day-pills">' + DOW.map((day, i) => '<label class="day-pill"><input type="checkbox" name="days" value="' + i + '"' + (fixed.days.includes(i) ? ' checked' : '') + '><span>' + day + '</span></label>').join('') +
    '</div><span class="err" data-err="days"></span></fieldset><div class="grid2">' + dateField('Giờ vào', 'start', fixed.start, 'time') + dateField('Giờ ra', 'end', fixed.end, 'time') +
    dateField('Nghỉ trưa từ', 'breakStart', fixed.breakStart || '', 'time') + dateField('Nghỉ trưa đến', 'breakEnd', fixed.breakEnd || '', 'time') + '</div>', 'Giờ nghỉ trưa không tính công.'));
  const custom = DB.dayHours.filter(row => row.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date));
  const days = setCard('Giờ riêng từng ngày', 'Đặt ngay trên Lịch làm việc: chọn ngày rồi bấm Sửa.', custom.length ? '<div class="rows">' + custom.map(row =>
    '<div class="set-row"><span class="date-box"><b>' + row.date.slice(8) + '</b><small>Th' + Number(row.date.slice(5, 7)) + '</small></span><span class="grow">' + DOWL[dow(row.date)] +
    '<small class="muted num">' + row.start + ' – ' + row.end + '</small></span>' + action('day-hours-remove', icon('trash'), 'class="btn-ghost btn-sm" data-date="' + row.date + '" aria-label="Bỏ giờ riêng ' + vnDate(row.date) + '"') + '</div>').join('') + '</div>'
    : '<p class="muted sm">Chưa có ngày nào đặt giờ riêng.</p>', '<a class="btn btn-sm" href="#/schedule?type=fixed">' + icon('calendar') + 'Mở lịch</a>');
  return '<div class="set-grid">' + hours + '<div class="set-col">' + defaultPayCard('fixed') + days + '</div></div>';
}
function shiftSettings() {
  const people = typePeople('shift');
  const templates = setCard('Ca mẫu', 'Khung giờ để xếp lịch, mỗi ca một màu. Làm ngoài giờ ca được tính tăng ca.', '<div class="tpl-grid">' + DB.templates.map(raw => {
    const item = configAt(raw, TODAY);
    return item ? '<button type="button" class="shift-card t-' + shiftTint(item) + ' tpl" data-act="template-edit" data-id="' + raw.id + '" aria-label="Sửa ' + esc(item.name) + '"><div class="sc-h"><b>' + esc(item.name) +
      '</b>' + icon('pencil') + '</div><small class="num">' + item.start + '–' + item.end + (item.end <= item.start ? ' (+1 ngày)' : '') + '</small><span class="sc-bar"></span></button>' : '';
  }).join('') + '<button type="button" class="tpl-add" data-act="template-edit">' + icon('plus') + 'Thêm ca mẫu</button></div>');
  const weekTable = setCard('Mẫu tuần từng người', 'Lịch lặp lại mỗi tuần, đặt trước. Đổi riêng một ngày thì sửa trên thẻ ngày của Lịch làm việc.', people.length ? '<div class="tbl-wrap"><table class="tbl pattern-tbl"><thead><tr><th>Nhân viên</th>' +
    DOW.map(day => '<th>' + day + '</th>').join('') + '<th></th></tr></thead><tbody>' + people.map(person => {
      const pattern = effective(DB.standingShifts.filter(item => item.employee === person.id), TODAY);
      return '<tr data-record-id="' + person.id + '"><th scope="row"><span class="row">' + avatar(person) + esc(person.fullName) + '</span></th>' + DOW.map((_, i) => {
        const shift = configAt(DB.templates.find(row => row.id === pattern?.shifts[i]), TODAY);
        return '<td>' + (shift ? '<span class="mini t-' + shiftTint(shift) + '" title="' + shift.start + '–' + shift.end + '">' + esc(shortName(shift.name)) + '</span>' : '<span class="mini off">—</span>') + '</td>';
      }).join('') + '<td>' + action('standing-edit', icon('pencil'), 'class="btn-ghost btn-sm" aria-label="Sửa mẫu tuần ' + esc(person.fullName) + '" data-emp="' + person.id + '"') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="muted sm">Chưa có nhân viên theo ca.</p>', '', 'span2');
  const rights = setCard('Quyền tự sửa ca', 'Người được bật tự thêm hoặc bỏ mình khỏi ca từ ngày mai trên Lịch làm việc.', people.map(person =>
    '<label class="set-row switch-row">' + avatar(person) + '<span class="grow">' + esc(person.fullName) + '<small class="muted">' + esc(person.position) + '</small></span>' +
    '<input type="checkbox" class="switch" data-change="own-shift" data-emp="' + person.id + '"' + (person.canEditOwnShifts ? ' checked' : '') + ' aria-label="Cho ' + esc(person.fullName) + ' tự sửa ca"></label>').join('') || '<p class="muted sm">Chưa có nhân viên theo ca.</p>');
  return '<div class="set-grid">' + templates + defaultPayCard('shift') + weekTable + rights + '</div>';
}
function holidaySettings() {
  const list = DB.holidays.slice().sort((a, b) => a.start.localeCompare(b.start));
  return '<div class="set-grid">' + setCard('Ngày nghỉ lễ', 'Nhân viên hành chính được nghỉ những ngày này. Ai đi làm ngày lễ được tính theo hệ số lễ ở mục Tăng ca. Nhân viên theo ca vẫn làm theo ca đã xếp.',
    list.length ? '<div class="rows">' + list.map(row => '<div class="set-row" data-record-id="' + row.id + '"><span class="date-box t-teal"><b>' + row.start.slice(8) + '</b><small>Th' + Number(row.start.slice(5, 7)) + '</small></span><span class="grow">' + esc(row.name) +
      '<small class="muted">' + vnDate(row.start) + (row.end !== row.start ? ' – ' + vnDate(row.end) + ' · ' + (diffDays(row.start, row.end) + 1) + ' ngày' : '') + (row.end < TODAY ? ' · đã qua' : '') + '</small></span>' +
      chip(row.paid ? 'Có lương' : 'Không lương', row.paid ? 'teal' : 'slate', false) + action('holiday-edit', icon('pencil'), 'class="btn-ghost btn-sm" data-id="' + row.id + '" aria-label="Sửa ' + esc(row.name) + '"') +
      action('holiday-delete', icon('trash'), 'class="btn-ghost btn-sm" data-id="' + row.id + '" aria-label="Xoá ' + esc(row.name) + '"') + '</div>').join('') + '</div>' : '<p class="muted sm">Chưa có ngày lễ nào.</p>',
    action('holiday-edit', icon('plus') + 'Thêm ngày lễ', 'class="btn-sm"', true), 'span2') + '</div>';
}
function lateSettings() {
  const set = DB.settings.late, fixed = effective(DB.fixed, TODAY);
  return '<div class="set-grid">' + setCard('Đi muộn', 'Vào sau giờ bắt đầu ca quá số phút cho phép thì tính một lần trễ. Admin nhận thông báo nếu bật ở mục Thông báo.', setForm('setLate',
    numField('Số phút cho phép', 'grace', set.grace, 'phút') + switchRow('penalty', 'Phạt tiền khi đi muộn', 'Trừ vào bảng lương mỗi lần trễ', set.penalty) +
    numField('Số tiền mỗi lần trễ', 'amount', fmtNum(set.amount), 'đ', 'data-money="1"') +
    '<p class="hint-box">' + icon('alarm') + '<span>Ví dụ: giờ vào ' + (fixed?.start || '08:00') + ', cho phép ' + set.grace + ' phút → vào sau ' + hhmm(toMin(fixed?.start || '08:00') + set.grace) + ' là trễ.</span></p>')) + '</div>';
}
function overtimeSettings() {
  const ot = DB.settings.overtime;
  const pick = (value, title, sub) => '<label class="pick t-violet"><input type="radio" name="mode" value="' + value + '"' + (ot.mode === value ? ' checked' : '') + '><span><b>' + title + '</b><small>' + sub + '</small></span></label>';
  const minh = empById('e2'), rate = minh && effective(minh.rates, TODAY), hourly = rate ? Math.round(rate.amount / 22 / 8) : 68000;
  return '<div class="set-grid">' + setCard('Tăng ca', 'Không cần tạo tăng ca bằng tay: giờ làm ngoài lịch (trước giờ vào, sau giờ ra, hoặc ngày không có lịch) được tính tăng ca.', setForm('setOvertime',
    switchRow('enabled', 'Tính tăng ca', 'Tắt: nhân viên lương giờ vẫn được trả giờ làm thêm theo đơn giá thường', ot.enabled) +
    numField('Tối thiểu mỗi lần', 'minMinutes', ot.minMinutes, 'phút', 'aria-describedby="ot-min"') + '<p class="muted sm" id="ot-min">Làm thêm ít hơn mức này thì không tính tăng ca.</p>' +
    '<fieldset class="picks"><legend>Cách trả tiền tăng ca</legend>' + pick('multiplier', 'Nhân lương giờ', 'Lương giờ × hệ số') + pick('amount', 'Số tiền mỗi giờ', 'Một mức cho mọi người') + '</fieldset>' +
    '<div class="grid2">' + numField('Hệ số ngày thường', 'weekday', numText(ot.weekday), '× lương giờ') + numField('Hệ số ngày lễ', 'holiday', numText(ot.holiday), '× lương giờ') +
    numField('Số tiền mỗi giờ', 'amount', fmtNum(ot.amount), 'đ', 'data-money="1"') + '</div>' +
    '<p class="hint-box">' + icon('timer') + '<span>Lương giờ của người lương tháng = lương tháng ÷ ngày công chuẩn của kỳ ÷ số giờ một ngày. Ví dụ Minh 12.000.000 đ, 22 ngày × 8 giờ → khoảng ' + money(hourly) + '/giờ; làm thêm 2 giờ ngày thường → ' + money(Math.round(2 * hourly * ot.weekday)) + '.</span></p>')) + '</div>';
}
function leaveSettings() {
  return '<div class="set-grid">' + setCard('Nghỉ phép', 'Mọi nhân viên gửi đơn xin nghỉ. Khi duyệt, admin chọn nghỉ có lương (trừ quỹ phép năm) hoặc không lương.', setForm('setLeave',
    numField('Số ngày phép có lương mỗi năm', 'paidDays', DB.settings.leave.paidDays, 'ngày') +
    '<p class="hint-box">' + icon('plane') + '<span>Ngày nghỉ được tính theo số ngày có lịch làm trong khoảng xin nghỉ. Nghỉ không lương: lương tháng trừ theo tỉ lệ ngày, lương giờ không trả giờ đó.</span></p>'), '', '') +
    setCard('Đơn đang chờ', '', '<p class="big-value"><b>' + DB.leaves.filter(row => row.status === 'pending').length + '</b><span>đơn</span></p>', '<a class="btn btn-sm" href="#/leave">Mở đơn xin nghỉ</a>') + '</div>';
}
function adjustmentFields(item) {
  return '<div class="grid2">' + field('Tên khoản', 'name', textInput('name', item.name)) +
    options('Cộng hoặc trừ', 'direction', [['add', 'Cộng'], ['subtract', 'Trừ']], item.direction || 'add') +
    options('Đơn vị', 'unit', [['money', 'Đồng mỗi tháng'], ['perDay', 'Đồng mỗi ngày công'], ['percent', '% lương cơ bản']], item.unit || 'money') +
    field('Giá trị', 'value', textInput('value', item.value, 'inputmode="decimal"')) + field('Mô tả', 'description', textInput('description', item.description)) +
    options('Áp dụng cho', 'employee', [['all', 'Tất cả'], ...Object.entries(scheduleLabels), ...DB.employees.map(employee => [employee.id, esc(employee.fullName)])], item.employee || 'all') + dateField('Áp dụng từ', 'date', TODAY) + '</div>';
}
function readAdjustment(values) {
  const errors = {}, name = values.name.trim();
  const value = values.unit === 'percent' ? Number(values.value.replace(',', '.')) : parseMoney(values.value);
  if (!['money', 'perDay', 'percent'].includes(values.unit)) values.unit = 'money';
  if (!name) errors.name = 'Vui lòng nhập tên khoản.';
  if (!Number.isFinite(value) || value <= 0 || value > (values.unit === 'percent' ? 100 : MAX_MONEY)) errors.value = values.unit === 'percent' ? 'Nhập phần trăm lớn hơn 0 và tối đa 100.' : 'Nhập số tiền dương hợp lệ.';
  return { errors, item: { name, direction: values.direction, unit: values.unit, value, description: values.description?.trim() || '', employee: values.employee || 'all' } };
}
const scopeLabel = key => key === 'all' ? 'Tất cả' : scheduleLabels[key] || empById(key)?.fullName || '';
function paySettings() {
  const rules = DB.rules.filter(raw => configAt(raw, TODAY));
  const fixed = [['Tăng ca', DB.settings.overtime.enabled ? (DB.settings.overtime.mode === 'multiplier' ? '× ' + numText(DB.settings.overtime.weekday) + ' lương giờ' : money(DB.settings.overtime.amount) + '/giờ') : 'Đang tắt', 'overtime'],
    ['Phạt đi muộn', DB.settings.late.penalty ? money(DB.settings.late.amount) + '/lần' : 'Đang tắt', 'late'], ['Tạm ứng', 'Trừ khoản đã duyệt trong kỳ', 'advance']];
  return '<div class="set-grid">' + setCard('Khoản cộng và khoản trừ', 'Tự áp vào bảng lương theo phạm vi. Sửa từng phiếu khi bảng lương đang soát.', rules.length ? '<div class="rows">' + rules.map(raw => {
    const item = configAt(raw, TODAY);
    return '<div class="set-row"><span class="sign ' + (item.direction === 'add' ? 't-teal' : 't-rose') + '">' + (item.direction === 'add' ? '+' : '−') + '</span><span class="grow">' + esc(item.name) +
      '<small class="muted">' + ruleValueText(item) + '</small></span>' + chip(scopeLabel(item.employee), item.employee === 'fixed' ? 'violet' : item.employee === 'shift' ? 'sky' : 'slate', false) +
      action('rule-edit', icon('pencil'), 'class="btn-ghost btn-sm" aria-label="Sửa ' + esc(item.name) + '" data-id="' + item.id + '"') +
      action('rule-delete', icon('trash'), 'class="btn-ghost btn-sm" aria-label="Ngừng áp dụng ' + esc(item.name) + '" data-id="' + item.id + '"') + '</div>';
  }).join('') + '</div>' : '<p class="muted sm">Chưa có khoản nào.</p>', action('rule-edit', icon('plus') + 'Thêm khoản', 'class="btn-sm"', true)) +
    setCard('Khoản tự tính khác', 'Đặt ở mục riêng, hiện ở đây để dễ xem.', '<div class="rows">' + fixed.map(([name, value, group]) => '<a class="set-row link-row" href="#/settings?group=' + group + '"><span class="grow">' + name +
      '<small class="muted">' + value + '</small></span>' + icon('right') + '</a>').join('') + '</div>') + '</div>';
}
function advanceSettings() {
  const set = DB.settings.advance;
  return '<div class="set-grid">' + setCard('Ứng lương', 'Nhân viên xin ứng trong hạn mức; admin duyệt; khoản đã duyệt tự trừ vào bảng lương của kỳ.', setForm('setAdvance',
    switchRow('enabled', 'Cho phép xin ứng lương', '', set.enabled) + '<div class="grid2">' + numField('Tối đa', 'percent', set.percent, '% lương tạm tính') + numField('Số lần mỗi kỳ', 'perPeriod', set.perPeriod, 'lần') + '</div>' +
    '<p class="hint-box">' + icon('banknote') + '<span>Lương tạm tính = lương đã làm được từ đầu kỳ đến hôm qua.</span></p>')) + '</div>';
}
function periodSettings() {
  const set = DB.settings.period, key = periodOf(TODAY), t = periodTimes(key);
  return '<div class="set-grid">' + setCard('Kỳ công và lương', 'Không cần tạo bảng bằng tay. Mỗi đêm 00:05 hệ thống tính công của ngày hôm trước, đến ngày chốt thì tự chốt.', setForm('setPeriod',
    numField('Ngày bắt đầu kỳ công', 'startDay', set.startDay, 'hằng tháng', 'aria-describedby="p-start"') + '<p class="muted sm" id="p-start">1 = kỳ theo tháng dương lịch. Ví dụ 26 = từ 26 tháng trước đến 25 tháng này.</p>' +
    '<div class="grid2">' + numField('Chốt công và tính lương', 'attendanceAfter', set.attendanceAfter, 'ngày sau cuối kỳ') + numField('Chốt lương', 'payrollAfter', set.payrollAfter, 'ngày sau chốt công') + '</div>') +
    '<div class="preview-box"><small class="muted">Kỳ hiện tại theo cài đặt đang lưu</small><b>' + periodLabel(key) + ' · ' + vnDate(t.start) + ' – ' + vnDate(t.end) + '</b>' + timeline(key) +
    '<ul class="muted sm rule-list"><li>Từ đầu kỳ đến hết ' + vnDate(addDays(t.attClose, -1)) + ': admin sửa giờ công, nhân viên báo sai bảng công.</li><li>Ngày ' + vnDate(t.attClose) + ': chốt công, tự tính bảng lương.</li>' +
    '<li>Đến hết ' + vnDate(addDays(t.payClose, -1)) + ': admin sửa khoản trong phiếu, nhân viên xem và báo sai bảng lương.</li><li>Ngày ' + vnDate(t.payClose) + ': chốt lương, không sửa được nữa.</li></ul></div>', '', 'span2') + '</div>';
}
function notifySettings() {
  const set = DB.settings.notify;
  return '<div class="set-grid">' + setCard('Thông báo cho admin', 'Chọn việc cần báo vào chuông. Nhân viên luôn nhận thông báo về đơn, báo sai và kỳ lương của mình.', setForm('setNotify',
    Object.entries(NOTICE_KIND).map(([key, [glyph, tint, label]]) => '<label class="set-row switch-row"><span class="notice-ico t-' + tint + '">' + icon(glyph) + '</span><span class="grow">' + label + '<small class="muted">' +
      { clock: 'Khi nhân viên vào hoặc ra ca', late: 'Khi vào ca quá số phút cho phép', leave: 'Khi có đơn xin nghỉ mới', advance: 'Khi có đơn ứng lương mới', report: 'Khi nhân viên báo sai bảng công, bảng lương', period: 'Khi hệ thống chốt công, tính lương, chốt lương' }[key] +
      '</small></span><input type="checkbox" class="switch" name="' + key + '" value="1"' + (set[key] ? ' checked' : '') + '></label>').join(''))) + '</div>';
}
function typesSettings() {
  return '<form data-form="scheduleTypes" novalidate><div class="set-grid">' + Object.entries(scheduleLabels).map(([id, label]) => {
    const count = DB.employees.filter(person => person.scheduleType === id && person.status === 'active').length;
    return '<label class="type-toggle t-' + typeTint(id) + '"><span class="grow"><strong>' + label + '</strong><small>' +
      (id === 'fixed' ? 'Giờ cố định mỗi ngày, nghỉ lễ chung.' : 'Xếp theo ca mẫu, mẫu tuần từng người, sửa từng ngày.') + '</small><small>' + count + ' hồ sơ đang làm</small></span>' +
      '<input type="checkbox" class="switch" name="types" value="' + id + '"' + (typeIsEnabled(id) ? ' checked' : '') + '></label>';
  }).join('') + '</div><p class="hint-box">' + icon('alert') + '<span>Tắt một loại: nhân viên thuộc loại đó chuyển sang ngừng hoạt động, không đăng nhập và chấm công được. Bật lại thì mở từng hồ sơ trong mục Nhân viên.</span></p>' +
    '<p class="err" data-err="types"></p><button class="btn btn-primary" type="submit">Lưu loại lịch</button></form>';
}
SCREENS.settings = () => {
  const hidden = id => (id === 'fixed' || id === 'shift') && !typeIsEnabled(id);
  const all = SETTING_GROUPS.flatMap(([, items]) => items).filter(([id]) => !hidden(id));
  const asked = UI.routeQuery.get('group');
  const group = all.some(([id]) => id === asked) ? asked : all.find(([id]) => id !== 'types')[0];
  const nav = '<nav class="subnav card" aria-label="Nhóm cài đặt">' + SETTING_GROUPS.map(([title, items]) => '<p class="nav-label">' + title + '</p>' + items.filter(([id]) => !hidden(id)).map(([id, label, glyph]) =>
    '<a class="sub-item' + (id === group ? ' on' : '') + '" href="#/settings?group=' + id + '"' + (id === group ? ' aria-current="page"' : '') + '>' + icon(glyph, 'lg') + '<b>' + label + '</b></a>').join('')).join('') + '</nav>';
  const body = { types: typesSettings, fixed: fixedSettings, shift: shiftSettings, holidays: holidaySettings, late: lateSettings, overtime: overtimeSettings, leave: leaveSettings,
    pay: paySettings, advance: advanceSettings, period: periodSettings, notify: notifySettings }[group]();
  return '<div class="settings">' + nav + '<div class="set-body">' + body + '</div></div>';
};
const savedSetting = message => { refresh(); toast(message || 'Đã lưu cài đặt.'); };
['fixed', 'shift'].forEach(type => {
  FORMS['typeDefault-' + type] = (form, values) => {
    if (!isAdmin()) return;
    const amount = parseMoney(values.amount), message = moneyFieldError(values.amount, amount, { label: 'Mức lương' });
    if (!showErrs(form, message ? { amount: message } : {})) return;
    DB.typeDefaults[type] = { kind: values.kind === 'monthly' ? 'monthly' : 'hourly', amount };
    savedSetting('Đã lưu lương mặc định.');
  };
});
FORMS.setFixed = (form, values) => {
  if (!isAdmin()) return;
  const days = new FormData(form).getAll('days').map(Number), errors = {};
  if (!days.length) errors.days = 'Chọn ít nhất một ngày làm.';
  if (!values.start || !values.end || values.end <= values.start) errors.end = 'Giờ ra phải sau giờ vào.';
  if (values.breakStart || values.breakEnd) {
    if (!values.breakStart || !values.breakEnd || values.breakEnd <= values.breakStart) errors.breakEnd = 'Giờ nghỉ trưa kết thúc phải sau giờ bắt đầu.';
    else if (values.breakStart < values.start || values.breakEnd > values.end) errors.breakEnd = 'Giờ nghỉ trưa phải nằm trong giờ làm.';
  }
  if (!showErrs(form, errors)) return;
  DB.fixed = DB.fixed.filter(row => row.date !== TODAY).concat({ date: TODAY, start: values.start, end: values.end, breakStart: values.breakStart, breakEnd: values.breakEnd, days });
  savedSetting('Đã lưu giờ làm, áp dụng từ hôm nay.');
};
ACTS['day-hours-remove'] = button => { if (isAdmin()) { DB.dayHours = DB.dayHours.filter(row => row.date !== button.dataset.date); savedSetting('Đã bỏ giờ riêng.'); } };
FORMS.setLate = (form, values) => {
  if (!isAdmin()) return;
  const grace = readNum(values.grace, 0, 120, true), amount = parseMoney(values.amount), errors = {};
  if (grace === null) errors.grace = 'Nhập số phút từ 0 đến 120.';
  if (values.penalty) { const message = moneyFieldError(values.amount, amount, { min: 1 }); if (message) errors.amount = message; }
  if (!showErrs(form, errors)) return;
  DB.settings.late = { grace, penalty: Boolean(values.penalty), amount: amount || DB.settings.late.amount };
  savedSetting();
};
FORMS.setOvertime = (form, values) => {
  if (!isAdmin()) return;
  const errors = {}, minMinutes = readNum(values.minMinutes, 0, 600, true), weekday = readNum(values.weekday, 1, 10), holiday = readNum(values.holiday, 1, 10), amount = parseMoney(values.amount);
  if (minMinutes === null) errors.minMinutes = 'Nhập số phút từ 0 đến 600.';
  if (values.mode !== 'amount') { if (weekday === null) errors.weekday = 'Nhập hệ số từ 1 đến 10.'; }
  else { const message = moneyFieldError(values.amount, amount, { min: 1 }); if (message) errors.amount = message; }
  if (holiday === null) errors.holiday = 'Nhập hệ số từ 1 đến 10.';
  if (!showErrs(form, errors)) return;
  const old = DB.settings.overtime;
  DB.settings.overtime = { enabled: Boolean(values.enabled), minMinutes, mode: values.mode === 'amount' ? 'amount' : 'multiplier', weekday: weekday ?? old.weekday, holiday, amount: amount || old.amount };
  savedSetting();
};
FORMS.setLeave = (form, values) => {
  if (!isAdmin()) return;
  const paidDays = readNum(values.paidDays, 0, 60, true);
  if (!showErrs(form, paidDays === null ? { paidDays: 'Nhập số ngày từ 0 đến 60.' } : {})) return;
  DB.settings.leave.paidDays = paidDays; savedSetting();
};
FORMS.setAdvance = (form, values) => {
  if (!isAdmin()) return;
  const percent = readNum(values.percent, 1, 100, true), perPeriod = readNum(values.perPeriod, 1, 10, true), errors = {};
  if (percent === null) errors.percent = 'Nhập từ 1 đến 100.';
  if (perPeriod === null) errors.perPeriod = 'Nhập từ 1 đến 10.';
  if (!showErrs(form, errors)) return;
  DB.settings.advance = { enabled: Boolean(values.enabled), percent, perPeriod }; savedSetting();
};
FORMS.setPeriod = (form, values) => {
  if (!isAdmin()) return;
  const startDay = readNum(values.startDay, 1, 28, true), attendanceAfter = readNum(values.attendanceAfter, 1, 15, true), payrollAfter = readNum(values.payrollAfter, 1, 15, true), errors = {};
  if (startDay === null) errors.startDay = 'Nhập ngày từ 1 đến 28.';
  if (attendanceAfter === null) errors.attendanceAfter = 'Nhập từ 1 đến 15 ngày.';
  if (payrollAfter === null) errors.payrollAfter = 'Nhập từ 1 đến 15 ngày.';
  if (!showErrs(form, errors)) return;
  DB.settings.period = { startDay, attendanceAfter, payrollAfter }; savedSetting('Đã lưu kỳ công. Mốc mới áp dụng cho các kỳ chưa chốt.');
};
FORMS.setNotify = form => {
  if (!isAdmin()) return;
  const data = new FormData(form);
  DB.settings.notify = Object.fromEntries(Object.keys(NOTICE_KIND).map(key => [key, data.has(key)])); savedSetting();
};
ACTS['own-shift'] = input => {
  const person = empById(input.dataset.emp);
  if (!isAdmin() || person?.scheduleType !== 'shift') return;
  person.canEditOwnShifts = input.checked; save(); toast(input.checked ? 'Đã cho ' + person.fullName + ' tự sửa ca.' : 'Đã tắt quyền tự sửa ca.');
};
FORMS.scheduleTypes = form => {
  if (!isAdmin()) return;
  const types = new FormData(form).getAll('types');
  if (!types.length) { showErrs(form, { types: 'Chọn ít nhất một loại lịch.' }); return; }
  const affected = DB.employees.filter(employee => employeeIsActive(employee) && !types.includes(employee.scheduleType));
  if (affected.some(employee => openingEntry(employee.id))) { showErrs(form, { types: 'Bổ sung giờ ra cho nhân viên thuộc loại sắp tắt.' }); return; }
  const apply = () => {
    DB.scheduleTypes = { fixed: types.includes('fixed'), shift: types.includes('shift') };
    affected.forEach(employee => { employee.status = 'inactive'; employee.inactiveSince = TODAY; });
    savedSetting('Đã lưu loại lịch.');
  };
  if (!affected.length) apply();
  else confirmBox({ title: 'Tắt loại lịch?', body: affected.length + ' nhân viên sẽ ngừng hoạt động.', confirm: 'Tắt loại lịch', onOk: apply });
};
ACTS['holiday-edit'] = button => { if (isAdmin()) openSheet('holiday', { id: button.dataset.id }); };
SHEETS.holiday = ({ id }) => {
  const row = DB.holidays.find(item => item.id === id) || { paid: true };
  return { title: id ? 'Sửa ngày lễ' : 'Thêm ngày lễ', body: field('Tên ngày lễ', 'name', textInput('name', row.name, 'placeholder="Ví dụ: Quốc khánh"')) +
    '<div class="grid2">' + dateField('Từ ngày', 'start', row.start || TODAY) + dateField('Đến ngày', 'end', row.end || row.start || TODAY) + '</div>' +
    switchRow('paid', 'Nghỉ có lương', 'Nhân viên hành chính vẫn được tính công ngày này', row.paid), footer: action('close-sheet', 'Huỷ') + submitSheet('Lưu ngày lễ') };
};
FORMS.holiday = (form, values) => {
  if (!isAdmin()) return;
  const id = UI.sheet.props.id, name = values.name.trim(), errors = {};
  if (!name) errors.name = 'Vui lòng nhập tên ngày lễ.';
  if (!values.start) errors.start = 'Chọn ngày bắt đầu.';
  else if (!dateEditable(values.start) && values.start < TODAY) errors.start = 'Ngày này thuộc kỳ công đã chốt.';
  if (!values.end || values.end < values.start || diffDays(values.start, values.end) > 14) errors.end = 'Chọn ngày kết thúc từ ngày bắt đầu, tối đa 15 ngày.';
  else if (DB.holidays.some(row => row.id !== id && row.start <= values.end && values.start <= row.end)) errors.end = 'Trùng với một ngày lễ khác.';
  if (!showErrs(form, errors)) return;
  const data = { name, start: values.start, end: values.end, paid: Boolean(values.paid) };
  const row = DB.holidays.find(item => item.id === id);
  if (row) Object.assign(row, data); else DB.holidays.push({ id: uid('h'), ...data });
  closeSheet(); savedSetting('Đã lưu ngày lễ.');
};
ACTS['holiday-delete'] = button => {
  const row = DB.holidays.find(item => item.id === button.dataset.id);
  if (!isAdmin() || !row) return;
  if (!dateEditable(row.start) && row.start < TODAY) return toast('Ngày lễ thuộc kỳ công đã chốt.', 'error');
  confirmBox({ title: 'Xoá ngày lễ ' + row.name + '?', confirm: 'Xoá', danger: true, onOk: () => { DB.holidays = DB.holidays.filter(item => item !== row); savedSetting('Đã xoá ngày lễ.'); } });
};
ACTS['standing-edit'] = button => { if (isAdmin() && employeeIsActive(empById(button.dataset.emp))) openSheet('standing', { emp: button.dataset.emp }); };
SHEETS.standing = ({ emp }) => {
  const current = effective(DB.standingShifts.filter(item => item.employee === emp), TODAY);
  const choices = [['', 'Nghỉ'], ...templatesOn(TODAY).map(template => [template.id, esc(template.name) + ' ' + template.start + '–' + template.end])];
  return { title: 'Mẫu tuần theo ca', desc: esc(empById(emp).fullName) + ' · lặp lại mỗi tuần',
    body: dateField('Áp dụng từ', 'date', TODAY) + '<div class="grid2">' + DOWL.map((label, day) => options(label, 'day-' + day, choices, current?.shifts[day] || '')).join('') + '</div>' +
      '<p class="hint-box">' + icon('repeat') + '<span>Những ngày đã sửa riêng trên lịch giữ nguyên.</span></p>', footer: action('close-sheet', 'Huỷ') + submitSheet('Lưu mẫu tuần') };
};
FORMS.standing = (form, values) => {
  const { emp } = UI.sheet.props;
  if (!isAdmin() || !employeeIsActive(empById(emp)) || empById(emp).scheduleType !== 'shift') return;
  if (!showErrs(form, !values.date || values.date < TODAY || !dateEditable(values.date) ? { date: 'Chọn ngày áp dụng từ hôm nay trong kỳ đang mở.' } : {})) return;
  const shifts = DOWL.map((_, day) => values['day-' + day]);
  DB.standingShifts = DB.standingShifts.filter(item => item.employee !== emp || item.date !== values.date).concat({ employee: emp, date: values.date, shifts });
  closeSheet(); savedSetting('Đã lưu mẫu tuần.');
};
ACTS['template-edit'] = button => { if (isAdmin()) openSheet('template', { id: button.dataset.id }); };
SHEETS.template = ({ id }) => {
  const raw = DB.templates.find(template => template.id === id), item = configAt(raw, TODAY) || raw || {}, tint = item.tint || 'violet';
  return { title: id ? 'Sửa ca mẫu' : 'Thêm ca mẫu', desc: 'Ca qua đêm: giờ kết thúc nhỏ hơn giờ bắt đầu.', body: field('Tên ca', 'name', textInput('name', item.name, 'placeholder="Ví dụ: Ca sáng"')) +
    '<div class="grid2">' + dateField('Giờ bắt đầu', 'start', item.start, 'time') + dateField('Giờ kết thúc', 'end', item.end, 'time') + '</div>' +
    '<fieldset class="swatches"><legend>Màu trên lịch</legend>' + TINTS.map(name => '<label class="swatch t-' + name + '"><input type="radio" name="tint" value="' + name + '"' +
      (name === tint ? ' checked' : '') + ' aria-label="Màu ' + name + '"><span></span></label>').join('') + '</fieldset>' + dateField('Áp dụng từ', 'date', TODAY),
    footer: action('close-sheet', 'Huỷ') + submitSheet('Lưu ca mẫu') };
};
const validConfigDate = date => !date || date < TODAY || !dateEditable(date) ? { date: 'Chọn ngày từ hôm nay trong kỳ đang mở.' } : {};
FORMS.template = (form, values) => {
  if (!isAdmin()) return;
  const id = UI.sheet.props.id, errors = {}, name = values.name.trim();
  if (!name) errors.name = 'Vui lòng nhập tên ca.';
  if (!values.start) errors.start = 'Vui lòng nhập giờ bắt đầu.';
  if (!values.end || values.end === values.start) errors.end = 'Giờ kết thúc phải khác giờ bắt đầu.';
  if (!showErrs(form, { ...errors, ...validConfigDate(values.date) })) return;
  saveVersion(DB.templates, id || uid('t'), values.date, { name, start: values.start, end: values.end, tint: TINTS.includes(values.tint) ? values.tint : 'violet' });
  closeSheet(); savedSetting('Đã lưu ca mẫu.');
};
ACTS['rule-edit'] = button => { if (isAdmin()) openSheet('rule', { id: button.dataset.id }); };
SHEETS.rule = ({ id }) => {
  const raw = DB.rules.find(item => item.id === id);
  return { title: id ? 'Sửa khoản lương' : 'Thêm khoản lương', body: adjustmentFields(configAt(raw, TODAY) || raw || {}) + '<output class="rule-preview"></output>',
    footer: action('close-sheet', 'Huỷ') + submitSheet('Lưu khoản'), after: root => {
      const form = root.querySelector('form');
      const update = () => { const { item, errors } = readAdjustment(fd(form));
        root.querySelector('output').textContent = Object.keys(errors).length ? '' : item.name + ' · ' + (item.direction === 'add' ? '+' : '−') + ruleValueText(item) + ' · ' + scopeLabel(item.employee); };
      update(); form.addEventListener('input', update);
    } };
};
FORMS.rule = (form, values) => {
  if (!isAdmin()) return;
  const { errors, item } = readAdjustment(values);
  if (!showErrs(form, { ...errors, ...validConfigDate(values.date) })) return;
  saveVersion(DB.rules, UI.sheet.props.id || uid('r'), values.date, item);
  closeSheet(); savedSetting('Đã lưu khoản lương.');
};
ACTS['rule-delete'] = button => {
  if (!isAdmin()) return;
  const id = button.dataset.id;
  confirmBox({ title: 'Ngừng áp dụng khoản này từ hôm nay?', confirm: 'Ngừng áp dụng', onOk: () => {
    const rule = DB.rules.find(item => item.id === id);
    if (rule.versions) rule.versions = rule.versions.filter(version => version.date < TODAY);
    saveVersion(DB.rules, id, TODAY, { removed: true }); savedSetting('Đã ngừng áp dụng khoản lương.');
  } });
};
