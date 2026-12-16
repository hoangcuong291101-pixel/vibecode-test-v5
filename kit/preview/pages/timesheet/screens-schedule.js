/* Lịch làm việc: tab loại lịch, lịch bên trái (tuần/tháng), thẻ chi tiết ngày bên phải.
   Sửa giờ một ngày (hành chính) và người trong ca (theo ca) ngay trên thẻ, không mở form riêng. */
const narrowCalendar = matchMedia('(max-width: 760px)');
narrowCalendar.addEventListener('change', () => { if (location.hash.startsWith('#/schedule')) render(); });
function scheduleMode() {
  if (!isAdmin()) return meEmp()?.scheduleType;
  const requested = UI.routeQuery.get('type');
  if (typeIsEnabled(requested) && P.scheduleType !== requested) { P.scheduleType = requested; saveP(); }
  return typeIsEnabled(P.scheduleType) ? P.scheduleType : typeIsEnabled('fixed') ? 'fixed' : 'shift';
}
const typePeople = type => DB.employees.filter(employee => employeeIsActive(employee) && employee.scheduleType === type);
function scheduleToolbar(kind, monthView, label) {
  const both = Object.keys(scheduleLabels).filter(typeIsEnabled);
  const tabs = isAdmin() && both.length > 1 ? '<nav class="seg seg-links" aria-label="Loại lịch">' + both.map(type => '<a class="tab ' + (type === kind ? 'on' : '') +
    '" href="#/schedule?type=' + type + '" data-test="schedule-type-tab" data-id="' + type + '"' + (type === kind ? ' aria-current="page"' : '') + '>' + scheduleLabels[type] + '</a>').join('') + '</nav>' : '';
  const unit = monthView ? 'Tháng' : 'Tuần';
  return '<div class="toolbar">' + tabs + '<div class="range">' + action('schedule-step', icon('left'), 'data-d="-1" aria-label="' + unit + ' trước"') +
    '<strong class="range-label">' + label + '</strong>' + action('schedule-step', icon('right'), 'data-d="1" aria-label="' + unit + ' sau"') +
    action('today', 'Hôm nay', 'class="btn-sm"') + '</div>' + seg('schedule-view', [['week', 'Tuần'], ['month', 'Tháng']], monthView ? 'month' : 'week', 'Kiểu xem') + '</div>';
}
function calendar(dates, monthView, cell) {
  if (!monthView) {
    if (narrowCalendar.matches) return '<div class="card week-pick">' + dates.map((date, i) => '<button type="button" class="wp-day' + (date === TODAY ? ' today' : '') +
      '" data-act="select-day" data-date="' + date + '" aria-pressed="' + (UI.selectedDay === date) + '"><span>' + DOW[i] + '</span><b>' + Number(date.slice(-2)) + '</b>' + cell(date, 'dots') + '</button>').join('') + '</div>';
    return '<div class="card week-card"><div class="week-grid">' + dates.map((date, i) => '<div class="wc' + (date === TODAY ? ' today' : '') + (UI.selectedDay === date ? ' selected' : '') +
      '" data-act="select-day" data-date="' + date + '" data-test="schedule-week-day" data-id="' + date + '"><div class="wc-h"><span>' + DOW[i] + '</span>' +
      '<button type="button" class="mc-num" data-act="select-day" data-date="' + date + '" aria-pressed="' + (UI.selectedDay === date) + '" aria-label="' + vnLong(date) + '">' + Number(date.slice(-2)) + '</button></div>' +
      cell(date, 'week') + '</div>').join('') + '</div></div>';
  }
  const cells = Array(dow(dates[0])).fill('<div class="mc outside"></div>').concat(dates.map(date => '<div class="mc' + (date === TODAY ? ' today' : '') +
    (UI.selectedDay === date ? ' selected' : '') + '" data-act="select-day" data-date="' + date + '"><button type="button" class="mc-num" data-act="select-day" data-date="' + date +
    '" aria-pressed="' + (UI.selectedDay === date) + '" aria-label="' + vnLong(date) + '">' + Number(date.slice(-2)) + '</button>' + cell(date, narrowCalendar.matches ? 'dots' : 'month') + '</div>'));
  while (cells.length % 7) cells.push('<div class="mc outside"></div>');
  return '<div class="card month-card"><div class="month-head">' + DOW.map(day => '<span>' + day + '</span>').join('') + '</div><div class="month-grid">' + cells.join('') + '</div></div>';
}
const dpSection = (title, body, right = '') => '<div class="dp-sec"><div class="dp-sec-h"><h3>' + title + '</h3>' + right + '</div>' + body + '</div>';
function attRight(person, date) {
  const row = getEntry(person.id, date);
  if (row) { const late = analyze(row, person).late; return '<span class="muted sm num">' + timesText(row, date) + '</span>' + (late ? chip('Trễ ' + late + "'", 'amber', false) : ''); }
  if (date < TODAY) return chip('Vắng', 'rose', false);
  return '<span class="muted sm">' + (date === TODAY ? 'Chưa vào' : '—') + '</span>';
}
const personRow = (person, right = '') => '<div class="pl" data-record-id="' + person.id + '">' + avatar(person) + '<span class="grow">' + esc(person.fullName) + '</span>' + right + '</div>';
const panelHead = (date, extra = '', right = '') => '<div class="dp-head"><div><small class="muted">' + DOWL[dow(date)] + (date === TODAY ? ' · Hôm nay' : '') + '</small><h2>' + vnDate(date) + '</h2></div>' +
  '<div class="row">' + extra + right + '</div></div>';
const pendingOn = (date, people) => DB.leaves.filter(row => row.status === 'pending' && row.start <= date && row.end >= date && people.some(person => person.id === row.employee));

/* ---- Hành chính: ô ngày hiện giờ làm và số người ---- */
function fixedDay(date, people) {
  const working = [], off = [];
  for (const person of people) { const shift = shiftAt(person, date); if (shift?.leave) off.push([person, shift]); else if (shift?.start) working.push(person); }
  return { hours: fixedHours(date), holiday: holidayOn(date), working, off };
}
function fixedCell(people) {
  return (date, mode) => {
    const d = fixedDay(date, people);
    if (!isAdmin()) {
      const mine = shiftAt(meEmp(), date);
      if (mode === 'dots') return '<span class="mc-dots">' + (mine ? '<i class="t-' + shiftTint(mine) + '"></i>' : '') + '</span>';
      return mine ? '<span class="ev t-' + shiftTint(mine) + '">' + esc(mine.start ? mine.start + '–' + mine.end : mine.name) + '</span>' : '<span class="mc-off">Nghỉ</span>';
    }
    if (mode === 'dots') return '<span class="mc-dots">' + (d.holiday ? '<i class="t-teal"></i>' : d.working.length ? '<i class="t-violet"></i>' : '') + (d.off.length ? '<i class="t-rose"></i>' : '') + '</span>';
    const top = d.holiday ? '<span class="mc-tag t-teal">' + icon('gift') + esc(d.holiday.name) + '</span>' : d.hours ? '<span class="mc-hours num' + (d.hours.custom ? ' custom' : '') + '">' +
      d.hours.start + '–' + d.hours.end + '</span>' : '<span class="mc-off">Nghỉ</span>';
    const counts = d.working.length || d.off.length ? '<span class="mc-counts"><span class="cnt t-violet" title="Đi làm">' + icon('users') + d.working.length + '</span>' +
      (d.off.length ? '<span class="cnt t-rose" title="Nghỉ">' + icon('plane') + d.off.length + '</span>' : '') + '</span>' : '';
    if (mode === 'week') return top + (d.working.length || d.off.length ? '<div class="wc-lines"><span>Đi làm <b>' + d.working.length + '</b></span><span>Nghỉ <b>' + d.off.length + '</b></span></div>' +
      (d.working.length ? avatarStack(d.working, 3) : '') : '');
    return top + counts;
  };
}
function fixedPanel(date, people) {
  const d = fixedDay(date, people), editable = isAdmin() && date >= TODAY && dateEditable(date) && !d.holiday;
  let hours;
  if (UI.hoursEdit === date && editable) {
    const value = d.hours || effective(DB.fixed, date);
    hours = '<form class="inline-edit" data-form="dayHours" data-date="' + date + '" novalidate><div class="row">' + textInput('start', value.start, 'type="time" aria-label="Giờ bắt đầu"') +
      '<span class="muted">–</span>' + textInput('end', value.end, 'type="time" aria-label="Giờ kết thúc"') + '</div><span class="err" data-err="end"></span><div class="row">' +
      '<button class="btn btn-primary btn-sm" type="submit">' + icon('check') + 'Lưu giờ ngày này</button>' + action('hours-cancel', 'Huỷ', 'class="btn-sm"') +
      (d.hours?.custom ? action('hours-reset', 'Về giờ mặc định', 'class="btn-ghost btn-sm" data-date="' + date + '"') : '') + '</div></form>';
  } else {
    hours = '<div class="dp-hours">' + (d.holiday ? icon('gift') + '<span><b>' + esc(d.holiday.name) + '</b><small>Nghỉ lễ ' + (d.holiday.paid ? 'có lương' : 'không lương') + '</small></span>' :
      d.hours ? icon('clock') + '<span><b class="num">' + d.hours.start + ' – ' + d.hours.end + '</b><small>' + (d.hours.custom ? 'Giờ riêng ngày này' : 'Giờ mặc định') +
        (d.hours.breakStart ? ' · nghỉ trưa ' + d.hours.breakStart + '–' + d.hours.breakEnd : '') + '</small></span>' : icon('calendar') + '<span><b>Không phải ngày làm</b><small>Làm ngày này tính tăng ca</small></span>') + '</div>';
  }
  const hoursRight = editable && UI.hoursEdit !== date ? action('hours-edit', icon('pencil') + 'Sửa', 'class="btn-sm" data-date="' + date + '" data-test="schedule-hours-edit"') : '';
  let body = dpSection('Giờ làm', hours, hoursRight);
  if (isAdmin()) {
    body += dpSection('Đi làm <span class="count-chip">' + d.working.length + '</span>', d.working.length ? d.working.map(person => personRow(person, attRight(person, date))).join('') : '<p class="muted sm">Không có ai.</p>');
    const extra = people.filter(person => !d.working.includes(person) && !d.off.some(([p]) => p === person) && getEntry(person.id, date));
    if (extra.length) body += dpSection('Làm ngoài lịch <span class="count-chip">' + extra.length + '</span>', extra.map(person => personRow(person, attRight(person, date) + chip('Tăng ca', 'amber', false))).join(''));
    const pending = pendingOn(date, people);
    body += dpSection('Nghỉ <span class="count-chip">' + d.off.length + '</span>', (d.off.length ? d.off.map(([person, shift]) => personRow(person, chip(shift.leave === 'paid' ? 'Có lương' : 'Không lương', shiftTint(shift), false))).join('') :
      pending.length ? '' : '<p class="muted sm">Không ai nghỉ.</p>') + pending.map(row => personRow(empById(row.employee), '<a class="chip t-amber" href="#/leave" data-test="schedule-pending-leave">Chờ duyệt</a>')).join(''));
  } else body += staffDay(date);
  return '<aside class="card day-panel" data-test="schedule-day-panel">' + panelHead(date, d.hours?.custom ? chip('Giờ riêng', 'amber', false) : '') + body + staffFoot(date) + '</aside>';
}
function staffDay(date) {
  const me = meEmp(), shift = shiftAt(me, date), row = getEntry(me.id, date);
  return dpSection('Lịch của bạn', '<div class="row wrap">' + shiftChip(shift) + '</div>') +
    (row || (shift?.start && date <= TODAY) ? dpSection('Chấm công', personRow(me, attRight(me, date))) : '') +
    DB.leaves.filter(item => item.employee === me.id && item.start <= date && item.end >= date).map(item => dpSection('Đơn xin nghỉ', '<div class="row">' + chip(leaveStatus[item.status]) + '<span class="muted sm">' + esc(item.reason) + '</span></div>')).join('');
}
const staffFoot = date => !isAdmin() && employeeIsActive(meEmp()) && date >= TODAY && dateEditable(date) && !DB.leaves.some(row => row.employee === P.user && row.status !== 'rejected' && row.status !== 'cancelled' && row.start <= date && row.end >= date)
  ? '<div class="dp-foot">' + action('leave-add', icon('plane') + 'Xin nghỉ ngày này', 'data-date="' + date + '"') + '</div>' : '';
ACTS['hours-edit'] = button => { UI.hoursEdit = button.dataset.date; render(); };
ACTS['hours-cancel'] = () => { UI.hoursEdit = null; render(); };
ACTS['hours-reset'] = button => {
  if (!isAdmin() || !dateEditable(button.dataset.date)) return;
  DB.dayHours = DB.dayHours.filter(row => row.date !== button.dataset.date); UI.hoursEdit = null; refresh(); toast('Đã dùng lại giờ mặc định.');
};
FORMS.dayHours = (form, values) => {
  const date = form.dataset.date;
  if (!isAdmin() || date < TODAY || !dateEditable(date)) return;
  const errors = {};
  if (!values.start || !values.end || values.end <= values.start) errors.end = 'Giờ kết thúc phải sau giờ bắt đầu.';
  if (!showErrs(form, errors)) return;
  const base = effective(DB.fixed, date);
  DB.dayHours = DB.dayHours.filter(row => row.date !== date);
  if (!(base?.days.includes(dow(date)) && base.start === values.start && base.end === values.end)) DB.dayHours.push({ date, start: values.start, end: values.end });
  UI.hoursEdit = null; refresh(); toast('Đã lưu giờ làm ngày ' + vnShort(date) + '.');
};

/* ---- Theo ca: ô ngày hiện đủ các ca và số người ---- */
function shiftDay(date, people) {
  const raw = rosterRaw(date);
  const groups = templatesOn(date).slice().sort((a, b) => a.start.localeCompare(b.start)).map(tpl => ({ tpl,
    people: (raw[tpl.id] || []).map(empById).filter(person => person && people.includes(person) && !shiftAt(person, date)?.leave) }));
  return { groups, off: people.filter(person => shiftAt(person, date)?.leave) };
}
const shortName = name => name.replace(/^Ca /, '');
function shiftCell(people) {
  return (date, mode) => {
    if (!isAdmin()) {
      const mine = shiftAt(meEmp(), date);
      if (mode === 'dots') return '<span class="mc-dots">' + (mine ? '<i class="t-' + shiftTint(mine) + '"></i>' : '') + '</span>';
      return mine ? '<span class="ev t-' + shiftTint(mine) + '">' + esc(mine.start ? mine.name : mine.name) + (mine.start ? ' <small>' + mine.start + '</small>' : '') + '</span>' : '<span class="mc-off">Nghỉ</span>';
    }
    const { groups } = shiftDay(date, people);
    if (mode === 'dots') return '<span class="mc-dots">' + groups.filter(group => group.people.length).map(group => '<i class="t-' + shiftTint(group.tpl) + '"></i>').join('') + '</span>';
    if (mode === 'week') return groups.map(group => '<div class="wk-shift t-' + shiftTint(group.tpl) + (group.people.length ? '' : ' zero') + '"><span class="row"><b>' + esc(shortName(group.tpl.name)) +
      '</b><span class="wk-n">' + group.people.length + '</span></span><small class="num">' + group.tpl.start + '–' + group.tpl.end + '</small>' + (group.people.length ? avatarStack(group.people, 3) : '') + '</div>').join('');
    return '<div class="mc-evs">' + groups.map(group => '<span class="ev t-' + shiftTint(group.tpl) + (group.people.length ? '' : ' zero') + '"><span>' + esc(shortName(group.tpl.name)) +
      '</span><b>' + group.people.length + '</b></span>').join('') + '</div>';
  };
}
function canEditRoster(date) {
  if (date < TODAY || !dateEditable(date)) return false;
  if (isAdmin()) return true;
  const me = meEmp();
  return employeeIsActive(me) && me.scheduleType === 'shift' && me.canEditOwnShifts && date > TODAY;
}
function shiftPanel(date, people) {
  const { groups, off } = shiftDay(date, people), editable = canEditRoster(date), editing = editable && UI.rosterEdit === date;
  const me = isAdmin() ? null : meEmp();
  const taken = new Set(groups.flatMap(group => group.people.map(person => person.id)));
  const free = (isAdmin() ? people : [me]).filter(person => !taken.has(person.id) && !shiftAt(person, date)?.leave);
  const blocks = groups.map(group => {
    const visible = isAdmin() ? group.people : group.people.filter(person => person.id === me.id);
    let list;
    if (editing) {
      list = '<div class="chips">' + visible.map(person => '<span class="pchip">' + avatar(person) + esc(firstName(person.fullName)) +
        action('roster-remove', icon('x'), 'class="btn-ghost btn-icon btn-sm" data-date="' + date + '" data-shift="' + group.tpl.id + '" data-emp="' + person.id + '" aria-label="Bỏ ' + esc(person.fullName) + ' khỏi ' + esc(group.tpl.name) + '"') + '</span>').join('') +
        (!isAdmin() && group.people.length > visible.length ? '<span class="muted sm">+' + (group.people.length - visible.length) + ' người khác</span>' : '') + '</div>' +
        '<div class="sp-add"><select class="select" aria-label="Thêm nhân viên vào ' + esc(group.tpl.name) + '"' + (free.length ? '' : ' disabled') + '>' +
        (free.length ? '<option value="">Chọn nhân viên…</option>' + free.map(person => '<option value="' + person.id + '">' + esc(person.fullName) + '</option>').join('') : '<option>Không còn ai trống</option>') + '</select>' +
        action('roster-add', icon('check'), 'class="btn-primary btn-icon" data-date="' + date + '" data-shift="' + group.tpl.id + '" aria-label="Thêm vào ' + esc(group.tpl.name) + '"' + (free.length ? '' : ' disabled')) + '</div>';
    } else {
      list = visible.length ? visible.map(person => personRow(person, attRight(person, date))).join('') : isAdmin() ? '<p class="muted sm">Chưa xếp ai.</p>' : '';
    }
    return '<section class="sp-shift t-' + shiftTint(group.tpl) + '" data-test="schedule-shift" data-id="' + group.tpl.id + '"><div class="sp-h"><span class="tdot"></span><b>' + esc(group.tpl.name) +
      '</b><small class="num">' + group.tpl.start + '–' + group.tpl.end + (group.tpl.end <= group.tpl.start ? ' (+1)' : '') + '</small><span class="count-chip">' + group.people.length + ' người</span></div>' + list + '</section>';
  }).join('');
  const editBtn = editable ? action('roster-edit', editing ? icon('check') + 'Xong' : icon('pencil') + 'Sửa', 'class="btn-sm' + (editing ? ' btn-primary' : '') + '" data-date="' + date + '" data-test="schedule-roster-edit"') : '';
  const offList = isAdmin() && (off.length || pendingOn(date, people).length) ? dpSection('Nghỉ <span class="count-chip">' + off.length + '</span>', off.map(person => personRow(person, chip(shiftAt(person, date).leave === 'paid' ? 'Có lương' : 'Không lương', shiftTint(shiftAt(person, date)), false))).join('') +
    pendingOn(date, people).map(row => personRow(empById(row.employee), '<a class="chip t-amber" href="#/leave">Chờ duyệt</a>')).join('')) : '';
  const hint = editing ? '<p class="hint-box">' + icon('repeat') + '<span>Chỉ đổi ngày ' + vnShort(date) + '. Lịch lặp lại hằng tuần đặt ở ' + (isAdmin() ? '<a href="#/settings?group=shift">Cài đặt › Theo ca</a>' : 'Cài đặt của admin') + '.</span></p>' : '';
  const staff = !isAdmin() ? staffDay(date) : '';
  return '<aside class="card day-panel" data-test="schedule-day-panel">' + panelHead(date, '', editBtn) + (isAdmin() || editing ? blocks : staff) + offList + hint + (editing ? '' : staffFoot(date)) + '</aside>';
}
ACTS['roster-edit'] = button => { if (canEditRoster(button.dataset.date)) { UI.rosterEdit = UI.rosterEdit === button.dataset.date ? null : button.dataset.date; render(); } };
function rosterEditable(date, emp) {
  const person = empById(emp);
  return canEditRoster(date) && employeeIsActive(person) && person.scheduleType === 'shift' && (isAdmin() || emp === P.user) && !getEntry(emp, date);
}
ACTS['roster-remove'] = button => {
  const { date, shift, emp } = button.dataset;
  if (!rosterEditable(date, emp)) return toast('Không bỏ được: người này đã chấm công ngày này.', 'error');
  DB.roster[date] = clone(rosterRaw(date));
  DB.roster[date][shift] = (DB.roster[date][shift] || []).filter(id => id !== emp);
  refresh(); toast('Đã bỏ ' + firstName(empById(emp).fullName) + ' khỏi ca ngày ' + vnShort(date) + '.');
};
ACTS['roster-add'] = button => {
  const { date, shift } = button.dataset, select = button.closest('.sp-add').querySelector('select'), emp = select.value;
  if (!emp) { toast('Chọn một nhân viên để thêm.', 'error'); select.focus(); return; }
  if (!rosterEditable(date, emp) || shiftAt(empById(emp), date)?.leave) return;
  const raw = clone(rosterRaw(date));
  if (Object.values(raw).some(list => list.includes(emp))) return toast('Người này đã có ca khác ngày này.', 'error');
  (raw[shift] ||= []).push(emp); DB.roster[date] = raw;
  refresh(); toast('Đã thêm ' + firstName(empById(emp).fullName) + ' vào ca.');
};

SCREENS.schedule = () => {
  const kind = scheduleMode();
  const monthView = UI.scheduleView !== 'week';
  const month = UI.scheduleMonth || monthOf(TODAY);
  const dates = monthView ? coveredDates(month + '-01', daysInMonth(month)) : coveredDates(UI.week, 7);
  if (!dates.includes(UI.selectedDay)) UI.selectedDay = dates.includes(TODAY) ? TODAY : dates[0];
  const people = isAdmin() ? typePeople(kind) : [meEmp()];
  const label = monthView ? monthLabel(month) : vnShort(dates[0]) + ' – ' + vnDate(dates[6]);
  let main;
  if (!people.length) main = emptyState('users', 'Chưa có nhân viên đang hoạt động thuộc loại lịch này.', '<a class="btn" href="#/people">Thêm nhân viên</a>');
  else if (kind === 'fixed') main = '<div class="split">' + calendar(dates, monthView, fixedCell(people)) + fixedPanel(UI.selectedDay, people) + '</div>';
  else main = '<div class="split">' + calendar(dates, monthView, shiftCell(people)) + shiftPanel(UI.selectedDay, people) + '</div>';
  const legend = kind === 'fixed' ? '<div class="legend"><span><i class="t-violet"></i>Số người đi làm</span><span><i class="t-rose"></i>Số người nghỉ</span><span><i class="t-amber"></i>Giờ riêng của ngày</span><span><i class="t-teal"></i>Ngày lễ</span></div>'
    : '<div class="legend">' + templatesOn(dates[0]).map(row => '<span><i class="t-' + shiftTint(row) + '"></i>' + esc(row.name) + ' ' + row.start + '–' + row.end + '</span>').join('') + '<span>Số trong ô = số người</span></div>';
  return scheduleToolbar(kind, monthView, label) + main + legend;
};
ACTS.today = () => { UI.selectedDay = TODAY; UI.week = weekStart(TODAY); UI.scheduleMonth = monthOf(TODAY); render(); };
ACTS['schedule-view'] = button => {
  const next = button.dataset.key;
  if (next === 'month') UI.scheduleMonth = monthOf(UI.selectedDay || TODAY);
  if (next === 'week') UI.week = weekStart(UI.selectedDay || TODAY);
  UI.scheduleView = next;
  render();
};
ACTS['schedule-step'] = button => {
  const direction = Number(button.dataset.d);
  if (UI.scheduleView !== 'week') UI.scheduleMonth = addMonths(UI.scheduleMonth || monthOf(TODAY), direction);
  else UI.week = addDays(UI.week, direction * 7);
  render();
};
ACTS['select-day'] = (button, event) => {
  const inner = event.target.closest('button');
  if (inner && inner !== button && !inner.classList.contains('mc-num')) return;
  if (UI.selectedDay !== button.dataset.date) { UI.rosterEdit = null; UI.hoursEdit = null; }
  UI.selectedDay = button.dataset.date;
  render();
  if (narrowCalendar.matches) document.querySelector('.day-panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
