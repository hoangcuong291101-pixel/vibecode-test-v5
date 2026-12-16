/* Chấm công hôm nay. Admin và nhân viên ghi vào cùng lượt; trễ và tăng ca tính theo cài đặt. */
const shiftAt = (employee, date) => scheduled(employee, date);
const coveredDates = (start, days) => Array.from({ length: days }, (_, index) => addDays(start, index));
const shiftTint = shift => shift?.tint || (shift?.leave ? (shift.leave === 'paid' ? 'sky' : 'rose') : shift?.holiday ? 'teal' : shift?.start ? 'violet' : 'slate');
const shiftChip = shift => !shift ? chip('Nghỉ', 'slate', false) :
  chip(shift.name + (shift.start ? ' ' + shift.start + '–' + shift.end : ''), shiftTint(shift), false);
const displayStamp = (stamp, date) => stamp ? dtTime(stamp) + (dtDate(stamp) === date ? '' : ' (' + vnShort(dtDate(stamp)) + ')') : '—';
const timesText = (row, date) => !row ? '' : row.outAt ? displayStamp(row.inAt, date) + ' – ' + displayStamp(row.outAt, date) : 'Đang làm từ ' + displayStamp(row.inAt, date);
function attendanceStatus(person, date, row) {
  const shift = shiftAt(person, date);
  if (row) {
    const state = row.outAt ? 'Đã ra ca' : 'Đang trong ca', a = analyze(row, person);
    if (!shift?.start) return state + ' · Ngoài lịch, tính tăng ca';
    return state + (a.late ? ' · Trễ ' + a.late + ' phút' : ' · Đúng giờ');
  }
  if (!shift?.start) return shift?.name || 'Ngày nghỉ';
  const win = windowOf(shift, date);
  if (dtMin(NOW()) >= win[1]) return 'Vắng';
  return 'Chưa chấm công';
}
function attendanceGroup(employee) {
  const row = openingEntry(employee.id) || getEntry(employee.id, TODAY);
  if (row) return row.outAt ? 'done' : 'working';
  return shiftAt(employee, TODAY)?.start && attendanceStatus(employee, TODAY, null) !== 'Vắng' ? 'waiting' : 'off';
}
const homeGroups = [
  ['waiting', 'Chưa vào ca', 'amber'], ['working', 'Trong ca', 'violet'],
  ['done', 'Đã ra ca', 'teal'], ['off', 'Nghỉ / vắng', 'rose']
];
function personItem(employee) {
  const open = openingEntry(employee.id), row = open || getEntry(employee.id, TODAY);
  const date = row?.date || TODAY, shift = shiftAt(employee, date);
  const late = row ? analyze(row, employee).late : 0;
  let right = '';
  if (row && late) right = chip('Trễ ' + late + ' phút', 'amber', false);
  else if (row) right = '<span class="muted sm num">' + displayStamp(row.inAt, date) + (row.outAt ? '–' + displayStamp(row.outAt, date) : '') + '</span>';
  else if (shift?.leave) right = chip(shift.leave === 'paid' ? 'Có lương' : 'Không lương', shiftTint(shift), false);
  else if (attendanceStatus(employee, date, null) === 'Vắng') right = chip('Vắng', 'rose', false);
  else if (shift?.start && dtMin(NOW()) > dtMin(date + 'T' + shift.start) + DB.settings.late.grace) right = chip('Quá giờ vào', 'amber', false);
  return '<button type="button" class="person-item" data-act="clock-person" data-emp="' + employee.id + '" data-record-id="' + employee.id + '">' +
    avatar(employee) + '<span class="grow"><strong>' + esc(employee.fullName) + '</strong><small>' +
    (shift?.start ? esc(shift.name) + ' · ' + shift.start + '–' + shift.end : scheduleLabels[employee.scheduleType] + ' · ' + esc(shift?.name || 'Ngày nghỉ')) +
    '</small></span>' + right + '</button>';
}
ACTS['home-type'] = button => { UI.homeType = button.dataset.key; render(); };
function staffWeek(employee) {
  const start = weekStart(TODAY);
  return '<div class="week-strip">' + coveredDates(start, 7).map((date, i) => {
    const shift = shiftAt(employee, date);
    return '<div class="ws-day' + (date === TODAY ? ' today' : '') + '"><span class="ws-dow">' + DOW[i] + '</span><b>' + Number(date.slice(-2)) +
      '</b><span class="ws-dot t-' + (shift ? shiftTint(shift) : 'none') + '" title="' + esc(shift ? shift.name : 'Nghỉ') + '"></span><small>' +
      (shift?.start ? shift.start : shift ? esc(shift.leave ? 'Nghỉ' : shift.name) : 'Nghỉ') + '</small></div>';
  }).join('') + '</div>';
}
SCREENS[''] = () => {
  if (!isAdmin()) {
    const employee = meEmp(), open = openingEntry(employee.id), row = getEntry(employee.id, TODAY);
    const shift = shiftAt(employee, TODAY), key = periodOf(TODAY), sum = personPeriod(employee, key);
    return '<div class="staff-home"><section class="clock-card"><div class="clock-top">' + avatar(employee) + '<div class="grow"><strong>' + esc(employee.fullName) +
      '</strong><small>' + esc(employee.position) + '</small></div>' + shiftChip(shift) + '</div><div class="clock-time num" data-test="clock-time">' + P.sim +
      '</div><p class="clock-status" data-test="clock-status">' + attendanceStatus(employee, open?.date || TODAY, open || row) + '</p>' +
      (row?.outAt ? '<p class="clock-done">' + icon('circlecheck') + ' Đã ra ca lúc ' + displayStamp(row.outAt, TODAY) + '</p>' :
        action(open ? 'clock-out' : 'clock-in', icon(open ? 'square' : 'play') + (open ? 'Ra ca' : 'Vào ca'), 'class="clock-btn ' + (open ? 'out' : '') + '"', !open)) +
      (open ? '<p class="clock-sub">Đã vào lúc ' + displayStamp(open.inAt, TODAY) + '</p>' : '') + '</section>' +
      panel('Tuần này', staffWeek(employee), '<a class="btn btn-sm" href="#/schedule">Xem lịch</a>') +
      '<div class="mini-stats"><a class="card mini-stat" href="#/records?tab=attendance&period=' + key + '" data-metric="hours"><small>Giờ công ' + periodLabel(key).toLowerCase() + '</small><b class="num">' +
      fmtH(sum.regular + sum.ot) + ' giờ</b><small>' + (sum.ot ? 'Tăng ca ' + fmtH(sum.ot) + ' giờ' : 'Tính đến hết ' + vnShort(computedUpto(key))) + '</small></a>' +
      '<a class="card mini-stat" href="#/leave" data-metric="leave"><small>Phép có lương còn lại</small><b class="num">' + leaveLeft(employee.id) + ' ngày</b><small>Năm ' + TODAY.slice(0, 4) + '</small></a></div></div>';
  }
  const type = typeIsEnabled(UI.homeType) ? UI.homeType : 'all';
  const people = DB.employees.filter(employee => (employeeIsActive(employee) || openingEntry(employee.id)) && (type === 'all' || employee.scheduleType === type));
  const scheduledToday = people.filter(person => shiftAt(person, TODAY)?.start).length;
  const typeSeg = Object.values(DB.scheduleTypes).every(Boolean) ? seg('home-type', [['all', 'Tất cả'], ['fixed', 'Hành chính'], ['shift', 'Theo ca']], type, 'Lọc loại nhân viên') : '';
  const board = homeGroups.map(([key, label, tint]) => {
    const list = people.filter(person => attendanceGroup(person) === key);
    return '<section class="card col-card" data-test="clock-column" data-id="' + key + '"><div class="panel-h"><h2><span class="tdot t-' + tint + '"></span>' + label +
      '</h2><span class="count-chip" data-metric="' + key + '">' + list.length + '</span></div><div class="col-list">' +
      (list.length ? list.map(personItem).join('') : '<p class="col-empty">Không có ai</p>') + '</div></section>';
  }).join('');
  return pageHead('<b>' + scheduledToday + '</b> người có lịch hôm nay · bấm vào tên để ghi giờ', typeSeg) + '<div class="board">' + board + '</div>';
};
ACTS['clock-person'] = button => { if (isAdmin() && empById(button.dataset.emp)) openSheet('clockPerson', { emp: button.dataset.emp }); };
SHEETS.clockPerson = ({ emp }) => {
  const employee = empById(emp), open = openingEntry(emp), row = open || getEntry(emp, TODAY);
  const date = row?.date || TODAY, attrs = 'data-emp="' + emp + '" data-date="' + date + '"', locked = !dateEditable(date);
  return { title: employee.fullName, desc: scheduleLabels[employee.scheduleType] + ' · ' + vnLong(date),
    body: '<div class="kv"><span>Lịch</span>' + shiftChip(shiftAt(employee, date)) + '</div><div class="kv"><span>Trạng thái</span><b>' +
      attendanceStatus(employee, date, row) + '</b></div><div class="kv"><span>Giờ vào</span><b class="num">' + displayStamp(row?.inAt, date) +
      '</b></div><div class="kv"><span>Giờ ra</span><b class="num">' + (open ? 'Chưa ra' : displayStamp(row?.outAt, date)) + '</b></div>' +
      (row?.source ? '<div class="kv"><span>Nguồn</span><b>' + esc(row.source) + '</b></div>' : '') +
      (locked ? '<p class="muted">Kỳ công này đã chốt.</p>' : ''),
    footer: locked || !employeeIsActive(employee) ? action('close-sheet', 'Đóng') : action('edit-time', row ? 'Sửa giờ' : 'Nhập giờ thủ công', attrs) +
      (!row?.outAt ? action(open ? 'clock-out' : 'clock-in', open ? 'Ra ca ngay' : 'Vào ca ngay', attrs, true) : '') };
};
const clockEmployee = button => isAdmin() ? empById(button.dataset.emp) : meEmp();
ACTS['clock-in'] = button => {
  const employee = clockEmployee(button);
  if (!employeeIsActive(employee) || openingEntry(employee.id) || getEntry(employee.id, TODAY)) return;
  const row = { id: uid('c'), employee: employee.id, date: TODAY, inAt: NOW(), outAt: '', source: isAdmin() ? 'Admin' : 'Nhân viên' };
  DB.entries.push(row);
  const shift = shiftAt(employee, TODAY), late = analyze(row, employee).late;
  notify('admin', 'clock', employee.fullName + ' đã vào ' + (shift?.start ? shift.name : 'ca ngoài lịch') + ' lúc ' + P.sim + '.', '#/');
  if (late) notify('admin', 'late', employee.fullName + ' vào ca muộn ' + late + ' phút.', '#/');
  if (UI.sheet?.kind === 'clockPerson') closeSheet();
  refresh(); toast(late ? 'Đã ghi giờ vào, trễ ' + late + ' phút.' : 'Đã ghi giờ vào.');
};
ACTS['clock-out'] = button => {
  const employee = clockEmployee(button);
  const row = employee && openingEntry(employee.id);
  if (!row || !dateEditable(row.date)) return;
  if (dtMin(NOW()) - dtMin(row.inAt) > 1440) return toast('Lượt mở quá 24 giờ. Admin cần bổ sung giờ ra.', 'error');
  if (NOW() <= row.inAt) return toast('Giờ ra phải sau giờ vào.', 'error');
  row.outAt = NOW(); row.outBy = isAdmin() ? 'Admin' : 'Nhân viên';
  const ot = analyze(row, employee).ot;
  notify('admin', 'clock', employee.fullName + ' đã ra ca lúc ' + P.sim + (ot ? ', tăng ca ' + durText(ot) : '') + '.', '#/');
  if (UI.sheet?.kind === 'clockPerson') closeSheet();
  refresh(); toast('Đã ghi giờ ra.' + (ot ? ' Tăng ca ' + durText(ot) + '.' : ''));
};
ACTS['edit-time'] = button => {
  const { emp, date, period } = button.dataset;
  if (isAdmin() && dateEditable(date) && empById(emp)) openSheet('time', { emp, date, period });
};
SHEETS.time = ({ emp, date }) => {
  const row = getEntry(emp, date);
  return { title: row ? 'Sửa giờ chấm công' : 'Nhập giờ chấm công', desc: esc(empById(emp).fullName) + ', ' + vnDate(date),
    body: dateField('Giờ vào', 'inTime', row ? dtTime(row.inAt) : '', 'time') +
      dateField('Giờ ra', 'outAt', row?.outAt, 'datetime-local') +
      field('Lý do', 'reason', textInput('reason', ''), row ? 'Bắt buộc khi sửa giờ.' : ''),
    footer: action('close-sheet', 'Huỷ') + submitSheet('Lưu giờ') };
};
FORMS.time = (form, values) => {
  const { emp, date, period } = UI.sheet.props, row = getEntry(emp, date);
  if (!isAdmin() || !dateEditable(date)) return;
  const errors = {}, inAt = date + 'T' + values.inTime;
  if (!values.inTime) errors.inTime = 'Vui lòng nhập giờ vào.';
  else if (inAt > NOW()) errors.inTime = 'Giờ vào không thể ở tương lai.';
  if (values.outAt && (values.outAt <= inAt || values.outAt > NOW() || dtMin(values.outAt) - dtMin(inAt) > 1440)) {
    errors.outAt = 'Giờ ra phải sau giờ vào, trong vòng 24 giờ và không ở tương lai.';
  }
  const overlaps = values.inTime && DB.entries.some(other => other.employee === emp && other.id !== row?.id &&
    (!values.outAt || other.inAt < values.outAt) && (!other.outAt || inAt < other.outAt));
  if (overlaps) errors.inTime ||= 'Lượt này trùng giờ với một lượt khác của nhân viên.';
  const reason = values.reason.trim();
  if (row && !reason) errors.reason = 'Vui lòng nhập lý do sửa.';
  if (!showErrs(form, errors)) return;
  if (row) Object.assign(row, { inAt, outAt: values.outAt, reason, source: 'Sửa tay' });
  else DB.entries.push({ id: uid('c'), employee: emp, date, inAt, outAt: values.outAt, reason, source: 'Sửa tay' });
  closeSheet(); refresh();
  if (period) openSheet('attendancePerson', { emp, period });
  toast('Đã lưu giờ chấm công.');
};
