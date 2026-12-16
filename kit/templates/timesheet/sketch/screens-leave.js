/* Đơn xin nghỉ: mọi nhân viên gửi được; admin duyệt có lương (trừ phép năm), không lương, hoặc từ chối. */
const leaveStatus = { pending: 'Chờ duyệt', paid: 'Nghỉ có lương', unpaid: 'Nghỉ không lương', rejected: 'Từ chối', cancelled: 'Đã huỷ' };
const leaveDays = row => { const emp = empById(row.employee); let n = 0; for (let d = row.start; d <= row.end; d = addDays(d, 1)) if (planned(emp, d)?.start) n++; return n; };
function leaveLeft(id, except) {
  const year = TODAY.slice(0, 4);
  return DB.settings.leave.paidDays - DB.leaves.filter(row => row.employee === id && row.status === 'paid' && row.start.startsWith(year) && row.id !== except)
    .reduce((sum, row) => sum + leaveDays(row), 0);
}
const leaveRange = row => vnShort(row.start) + (row.end !== row.start ? ' – ' + vnShort(row.end) : '');
function leaveRow(row) {
  const person = empById(row.employee), days = leaveDays(row);
  const actionBtn = isAdmin() && row.status === 'pending' ? action('leave-review', 'Xét đơn', 'class="btn-sm" data-id="' + row.id + '"', true)
    : !isAdmin() && row.status === 'pending' ? action('leave-cancel', 'Huỷ đơn', 'class="btn-sm btn-ghost" data-id="' + row.id + '"') : '';
  return '<div class="leave-row" data-record-id="' + row.id + '"><span class="date-box"><b>' + row.start.slice(8) + '</b><small>Th' + Number(row.start.slice(5, 7)) + '</small></span>' +
    (isAdmin() ? avatar(person) : '') + '<div class="grow"><strong>' + (isAdmin() ? esc(person?.fullName) + ' · ' : '') + leaveRange(row) + ' <span class="muted">(' + days + ' ngày làm)</span></strong><small>' +
    esc(row.reason) + (row.note ? ' · Phản hồi: ' + esc(row.note) : '') + (isAdmin() ? ' · ' + scheduleLabels[person.scheduleType] : '') + '</small></div>' + chip(leaveStatus[row.status]) + actionBtn + '</div>';
}
ACTS['leave-filter'] = button => { UI.leaveFilter = button.dataset.key; render(); };
SCREENS.leave = () => {
  if (!isAdmin()) {
    const me = meEmp(), mine = DB.leaves.filter(row => row.employee === me.id).sort((a, b) => b.start.localeCompare(a.start));
    const left = leaveLeft(me.id), pending = mine.filter(row => row.status === 'pending').length;
    return '<div class="kpis">' + kpi('Phép có lương còn lại', left + '/' + DB.settings.leave.paidDays + ' ngày', 'sky', 'leave-left') + kpi('Đơn đang chờ', pending, pending ? 'amber' : 'teal', 'pending') +
      kpi('Đã nghỉ năm ' + TODAY.slice(0, 4), mine.filter(row => row.status === 'paid' || row.status === 'unpaid').reduce((sum, row) => sum + leaveDays(row), 0) + ' ngày', 'violet', 'used') + '</div>' +
      panel('Đơn của tôi <span class="count-chip">' + mine.length + '</span>', mine.length ? '<div class="leave-list">' + mine.map(leaveRow).join('') + '</div>' : '<p class="muted sm">Bạn chưa gửi đơn nào.</p>',
        employeeIsActive(me) ? action('leave-add', icon('plus') + 'Xin nghỉ', 'class="btn-sm"', true) : '');
  }
  const filter = UI.leaveFilter || 'pending';
  const groups = { pending: ['pending'], done: ['paid', 'unpaid'], rejected: ['rejected', 'cancelled'], all: Object.keys(leaveStatus) };
  const count = key => DB.leaves.filter(row => groups[key].includes(row.status)).length;
  const rows = DB.leaves.filter(row => groups[filter].includes(row.status)).sort((a, b) => (b.created || b.start).localeCompare(a.created || a.start));
  return pageHead(seg('leave-filter', [['pending', 'Chờ duyệt · ' + count('pending')], ['done', 'Đã duyệt · ' + count('done')], ['rejected', 'Từ chối, huỷ · ' + count('rejected')], ['all', 'Tất cả']], filter, 'Lọc đơn'),
    '<span class="muted sm">Phép có lương mỗi năm: <b>' + DB.settings.leave.paidDays + ' ngày</b> · <a href="#/settings?group=leave">Đổi</a></span>') +
    '<section class="card panel">' + (rows.length ? '<div class="leave-list">' + rows.map(leaveRow).join('') + '</div>' : emptyState('plane', filter === 'pending' ? 'Không có đơn nào chờ duyệt.' : 'Chưa có đơn.')) + '</section>';
};
const mayRequestLeave = () => !isAdmin() && employeeIsActive(meEmp());
const touchesLocked = (from, to) => { for (let d = from; d <= to; d = addDays(d, 1)) if (!dateEditable(d)) return true; return false; };
ACTS['leave-add'] = button => { if (mayRequestLeave()) openSheet('leaveRequest', { date: button.dataset.date || TODAY }); };
SHEETS.leaveRequest = ({ date }) => ({ title: 'Xin nghỉ', desc: 'Admin sẽ duyệt nghỉ có lương (trừ phép năm, còn ' + leaveLeft(P.user) + ' ngày) hoặc không lương.',
  body: '<div class="grid2">' + dateField('Từ ngày', 'start', date) + dateField('Đến ngày', 'end', date) + '</div>' +
    field('Lý do', 'reason', '<textarea id="f-reason" name="reason" placeholder="Ví dụ: Về quê, khám bệnh…"></textarea>'),
  footer: action('close-sheet', 'Huỷ') + submitSheet('Gửi đơn') });
FORMS.leaveRequest = (form, values) => {
  if (!mayRequestLeave()) return;
  const errors = {}, reason = values.reason.trim();
  if (!values.start || values.start < TODAY) errors.start = 'Chọn ngày bắt đầu từ hôm nay.';
  if (!values.end || values.end < values.start || diffDays(values.start, values.end) >= 30) errors.end = 'Chọn ngày kết thúc từ ngày bắt đầu và tối đa 30 ngày.';
  else if (touchesLocked(values.start, values.end)) errors.end = 'Khoảng ngày này thuộc kỳ công đã chốt.';
  if (!reason) errors.reason = 'Vui lòng nhập lý do nghỉ.';
  else if ([...reason].length > 500) errors.reason = 'Lý do tối đa 500 ký tự.';
  if (!Object.keys(errors).length && DB.leaves.some(row => row.employee === P.user && ['pending', 'paid', 'unpaid'].includes(row.status) &&
      values.start <= row.end && row.start <= values.end)) errors.start = 'Bạn đã có đơn nghỉ trùng những ngày này.';
  if (!Object.keys(errors).length && !leaveDays({ employee: P.user, start: values.start, end: values.end })) errors.end = 'Những ngày này bạn không có lịch làm.';
  if (!showErrs(form, errors)) return;
  const row = { id: uid('l'), employee: P.user, start: values.start, end: values.end, reason, status: 'pending', created: TODAY };
  DB.leaves.push(row);
  notify('admin', 'leave', meEmp().fullName + ' xin nghỉ ' + leaveRange(row) + '.', '#/leave');
  closeSheet(); refresh(); toast('Đã gửi đơn xin nghỉ.');
};
ACTS['leave-cancel'] = button => {
  const row = DB.leaves.find(item => item.id === button.dataset.id && item.employee === P.user && item.status === 'pending');
  if (row) confirmBox({ title: 'Huỷ đơn xin nghỉ ' + leaveRange(row) + '?', confirm: 'Huỷ đơn', danger: true, onOk: () => { row.status = 'cancelled'; refresh(); toast('Đã huỷ đơn.'); } });
};
ACTS['leave-review'] = button => {
  if (isAdmin() && DB.leaves.some(row => row.id === button.dataset.id && row.status === 'pending')) openSheet('leaveReview', { id: button.dataset.id });
};
SHEETS.leaveReview = ({ id }) => {
  const row = DB.leaves.find(item => item.id === id), person = empById(row.employee), days = leaveDays(row), left = leaveLeft(row.employee);
  const pick = (value, title, sub, tint, checked) => '<label class="pick t-' + tint + '"><input type="radio" name="decision" value="' + value + '"' + (checked ? ' checked' : '') + '><span><b>' + title + '</b><small>' + sub + '</small></span></label>';
  return { title: 'Xét đơn xin nghỉ', desc: esc(person.fullName) + ' · ' + scheduleLabels[person.scheduleType],
    body: '<div class="kv"><span>Ngày nghỉ</span><b>' + vnDate(row.start) + (row.end !== row.start ? ' – ' + vnDate(row.end) : '') + '</b></div><div class="kv"><span>Số ngày làm bị ảnh hưởng</span><b>' + days + ' ngày</b></div>' +
      '<div class="kv"><span>Phép có lương còn lại</span><b>' + left + ' ngày</b></div><div class="kv"><span>Lý do</span><b>' + esc(row.reason) + '</b></div>' +
      '<fieldset class="picks picks-1"><legend>Quyết định</legend>' + pick('paid', 'Duyệt · nghỉ có lương', 'Trừ ' + days + ' ngày phép, còn ' + (left - days) + ' ngày', 'sky', days <= left) +
      pick('unpaid', 'Duyệt · nghỉ không lương', 'Không trả lương những ngày này', 'violet', days > left) + pick('rejected', 'Từ chối', 'Nhân viên vẫn đi làm theo lịch', 'rose') +
      '<span class="err" data-err="decision"></span></fieldset>' + field('Ghi chú cho nhân viên', 'note', '<textarea id="f-note" name="note" placeholder="Bắt buộc khi từ chối"></textarea>'),
    footer: action('close-sheet', 'Huỷ') + submitSheet('Lưu quyết định') };
};
FORMS.leaveReview = (form, values) => {
  if (!isAdmin()) return;
  const row = DB.leaves.find(item => item.id === UI.sheet.props.id && item.status === 'pending');
  if (!row || !['paid', 'unpaid', 'rejected'].includes(values.decision)) return showErrs(form, { decision: 'Chọn một quyết định.' });
  const errors = {}, note = values.note.trim();
  if (values.decision !== 'rejected' && touchesLocked(row.start, row.end)) errors.decision = 'Đơn thuộc kỳ công đã chốt, chỉ từ chối được.';
  else if (values.decision !== 'rejected' && DB.entries.some(entry => entry.employee === row.employee && entry.date >= row.start && entry.date <= row.end)) errors.decision = 'Đã có lượt chấm công trong khoảng nghỉ.';
  else if (values.decision === 'paid' && leaveDays(row) > leaveLeft(row.employee)) errors.decision = 'Không đủ ngày phép có lương (còn ' + leaveLeft(row.employee) + ' ngày).';
  if (values.decision === 'rejected' && !note) errors.note = 'Vui lòng nhập lý do từ chối.';
  else if ([...note].length > 200) errors.note = 'Ghi chú tối đa 200 ký tự.';
  if (!showErrs(form, errors)) return;
  Object.assign(row, { status: values.decision, note });
  notify(row.employee, 'leave', 'Đơn nghỉ ' + leaveRange(row) + ': ' + leaveStatus[values.decision].toLowerCase() + (note ? ' · ' + note : '') + '.', '#/leave');
  closeSheet(); refresh(); toast('Đã lưu quyết định.');
};
