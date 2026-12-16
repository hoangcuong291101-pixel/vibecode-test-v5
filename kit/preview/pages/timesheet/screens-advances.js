/* Ứng lương: nhân viên xin trong hạn mức cài đặt; admin duyệt; khoản đã duyệt tự trừ vào bảng lương của kỳ đó. */
const advStatus = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối', cancelled: 'Đã huỷ' };
function advanceLimit(emp) {
  const key = periodOf(TODAY), [start, end] = periodRange(key), set = DB.settings.advance;
  const earned = payLine(emp, key)?.base || 0;
  const used = DB.advances.filter(row => row.employee === emp.id && (row.status === 'pending' || row.status === 'approved') && row.date >= start && row.date <= end);
  const max = Math.floor(earned * set.percent / 100 / 1000) * 1000;
  return { key, earned, max, left: Math.max(0, max - used.reduce((sum, row) => sum + row.amount, 0)), countLeft: Math.max(0, set.perPeriod - used.length) };
}
function advanceRow(row) {
  const person = empById(row.employee);
  const actions = isAdmin() && row.status === 'pending' ? action('advance-reject', 'Từ chối', 'class="btn-sm btn-ghost" data-id="' + row.id + '"') + action('advance-approve', icon('check') + 'Duyệt', 'class="btn-sm" data-id="' + row.id + '"', true)
    : !isAdmin() && row.status === 'pending' ? action('advance-cancel', 'Huỷ', 'class="btn-sm btn-ghost" data-id="' + row.id + '"') : '';
  return '<div class="leave-row" data-record-id="' + row.id + '"><span class="date-box"><b>' + row.date.slice(8) + '</b><small>Th' + Number(row.date.slice(5, 7)) + '</small></span>' + (isAdmin() ? avatar(person) : '') +
    '<div class="grow"><strong>' + (isAdmin() ? esc(person.fullName) + ' · ' : '') + '<span class="num">' + money(row.amount) + '</span></strong><small>' + esc(row.reason) + (row.note ? ' · Phản hồi: ' + esc(row.note) : '') +
    (row.status === 'approved' ? ' · trừ vào ' + periodLabel(periodOf(row.date)).toLowerCase() : '') + '</small></div>' + chip(advStatus[row.status]) + actions + '</div>';
}
ACTS['advance-filter'] = button => { UI.advanceFilter = button.dataset.key; render(); };
SCREENS.advances = () => {
  const set = DB.settings.advance;
  if (!isAdmin()) {
    const me = meEmp(), limit = advanceLimit(me), mine = DB.advances.filter(row => row.employee === me.id).sort((a, b) => b.date.localeCompare(a.date));
    const can = set.enabled && employeeIsActive(me) && limit.left > 0 && limit.countLeft > 0;
    return (set.enabled ? '<div class="kpis">' + kpi('Có thể ứng', money(limit.left), 'teal', 'left', 'Tối đa ' + set.percent + '% lương tạm tính') +
      kpi('Lương tạm tính ' + periodLabel(limit.key).toLowerCase(), money(limit.earned), 'violet', 'earned', 'Tính đến hết ' + vnShort(computedUpto(limit.key))) +
      kpi('Số lần còn lại', limit.countLeft + '/' + set.perPeriod, 'sky', 'count', 'Trong kỳ này') + '</div>' : '<p class="hint-box warn">' + icon('alert') + '<span>Quán chưa bật ứng lương.</span></p>') +
      panel('Đơn ứng lương của tôi <span class="count-chip">' + mine.length + '</span>', mine.length ? '<div class="leave-list">' + mine.map(advanceRow).join('') + '</div>' : '<p class="muted sm">Bạn chưa xin ứng lần nào.</p>',
        set.enabled ? action('advance-add', icon('plus') + 'Xin ứng lương', 'class="btn-sm"' + (can ? '' : ' disabled'), true) : '');
  }
  const filter = UI.advanceFilter || 'pending', key = periodOf(TODAY), [start, end] = periodRange(key);
  const groups = { pending: ['pending'], approved: ['approved'], other: ['rejected', 'cancelled'], all: Object.keys(advStatus) };
  const count = id => DB.advances.filter(row => groups[id].includes(row.status)).length;
  const pending = DB.advances.filter(row => row.status === 'pending'), approved = DB.advances.filter(row => row.status === 'approved' && row.date >= start && row.date <= end);
  const rows = DB.advances.filter(row => groups[filter].includes(row.status)).sort((a, b) => b.date.localeCompare(a.date));
  return '<div class="kpis">' + kpi('Chờ duyệt', pending.length + ' đơn', pending.length ? 'amber' : 'teal', 'pending', money(pending.reduce((sum, row) => sum + row.amount, 0))) +
    kpi('Đã duyệt ' + periodLabel(key).toLowerCase(), money(approved.reduce((sum, row) => sum + row.amount, 0)), 'violet', 'approved', approved.length + ' lượt, trừ vào lương kỳ này') +
    kpi('Hạn mức', set.enabled ? set.percent + '% · ' + set.perPeriod + ' lần/kỳ' : 'Đang tắt', 'sky', 'limit', '<a href="#/settings?group=advance">Đổi trong Cài đặt</a>') + '</div>' +
    pageHead(seg('advance-filter', [['pending', 'Chờ duyệt · ' + count('pending')], ['approved', 'Đã duyệt · ' + count('approved')], ['other', 'Từ chối, huỷ · ' + count('other')], ['all', 'Tất cả']], filter, 'Lọc đơn'), '') +
    '<section class="card panel">' + (rows.length ? '<div class="leave-list">' + rows.map(advanceRow).join('') + '</div>' : emptyState('banknote', 'Không có đơn nào.')) + '</section>';
};
ACTS['advance-add'] = () => { if (!isAdmin() && DB.settings.advance.enabled) openSheet('advance'); };
SHEETS.advance = () => {
  const limit = advanceLimit(meEmp());
  return { title: 'Xin ứng lương', desc: 'Có thể ứng tối đa ' + money(limit.left) + ' · còn ' + limit.countLeft + ' lần trong kỳ.',
    body: field('Số tiền', 'amount', textInput('amount', '', 'data-money="1" inputmode="numeric" placeholder="Ví dụ: 500.000"'), 'Khoản được duyệt sẽ trừ vào bảng lương ' + periodLabel(limit.key).toLowerCase() + '.') +
      field('Lý do', 'reason', '<textarea id="f-reason" name="reason"></textarea>'), footer: action('close-sheet', 'Huỷ') + submitSheet('Gửi đơn') };
};
FORMS.advance = (form, values) => {
  if (isAdmin() || !DB.settings.advance.enabled) return;
  const limit = advanceLimit(meEmp()), amount = parseMoney(values.amount), errors = {}, reason = values.reason.trim();
  const message = moneyFieldError(values.amount, amount, { min: 1 });
  if (message) errors.amount = message;
  else if (amount > limit.left) errors.amount = 'Vượt hạn mức, tối đa ' + money(limit.left) + '.';
  if (!limit.countLeft) errors.amount = 'Bạn đã dùng hết số lần ứng trong kỳ.';
  if (!reason) errors.reason = 'Vui lòng nhập lý do.';
  if (!showErrs(form, errors)) return;
  DB.advances.push({ id: uid('a'), employee: P.user, amount, reason, date: TODAY, status: 'pending' });
  notify('admin', 'advance', meEmp().fullName + ' xin ứng ' + money(amount) + '.', '#/advances');
  closeSheet(); refresh(); toast('Đã gửi đơn ứng lương.');
};
const pendingAdvance = id => DB.advances.find(row => row.id === id && row.status === 'pending');
ACTS['advance-approve'] = button => {
  const row = pendingAdvance(button.dataset.id);
  if (!isAdmin() || !row) return;
  if (!dateEditable(row.date) || !['running', 'closing', 'review'].includes(periodState(periodOf(row.date)))) return toast('Kỳ lương đã chốt.', 'error');
  confirmBox({ title: 'Duyệt ứng ' + money(row.amount) + ' cho ' + empById(row.employee).fullName + '?', body: 'Khoản này sẽ trừ vào bảng lương ' + periodLabel(periodOf(row.date)).toLowerCase() + '.', confirm: 'Duyệt', onOk: () => {
    row.status = 'approved'; notify(row.employee, 'advance', 'Đơn ứng ' + money(row.amount) + ' đã được duyệt.', '#/advances'); refresh(); toast('Đã duyệt ứng lương.');
  } });
};
ACTS['advance-reject'] = button => {
  const row = pendingAdvance(button.dataset.id);
  if (!isAdmin() || !row) return;
  confirmBox({ title: 'Từ chối ứng ' + money(row.amount) + '?', input: { label: 'Lý do từ chối', required: true, error: 'Vui lòng nhập lý do từ chối.', max: 200, maxError: 'Tối đa 200 ký tự.' }, confirm: 'Từ chối', danger: true, onOk: note => {
    Object.assign(row, { status: 'rejected', note }); notify(row.employee, 'advance', 'Đơn ứng ' + money(row.amount) + ' bị từ chối: ' + note, '#/advances'); refresh(); toast('Đã từ chối.');
  } });
};
ACTS['advance-cancel'] = button => {
  const row = pendingAdvance(button.dataset.id);
  if (row?.employee === P.user) confirmBox({ title: 'Huỷ đơn ứng ' + money(row.amount) + '?', confirm: 'Huỷ đơn', danger: true, onOk: () => { row.status = 'cancelled'; refresh(); toast('Đã huỷ đơn.'); } });
};
