/* Hồ sơ và cấp tài khoản trong một lần lưu. */
const statusOf = employee => !typeIsEnabled(employee.scheduleType) ? ['Loại lịch đã tắt', 'slate'] : employee.status === 'active' ? ['Đang làm', 'teal'] : ['Ngừng hoạt động', 'rose'];
ACTS['people-type'] = button => { UI.peopleType = button.dataset.key; render(); };
SCREENS.people = () => {
  const type = UI.peopleType || 'all';
  const list = DB.employees.filter(employee => type === 'all' || employee.scheduleType === type);
  const counts = key => DB.employees.filter(employee => key === 'all' || employee.scheduleType === key).length;
  return pageHead(seg('people-type', [['all', 'Tất cả · ' + counts('all')], ['fixed', 'Hành chính · ' + counts('fixed')], ['shift', 'Theo ca · ' + counts('shift')]], type, 'Lọc loại lịch'),
    action('employee-add', icon('plus') + 'Thêm nhân viên', '', true)) +
  '<section class="card"><div class="tbl-wrap"><table class="tbl people-list"><thead><tr><th>Nhân viên</th><th>Loại lịch</th><th>Lương</th><th>Tài khoản</th><th>Trạng thái</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>' +
  (list.length ? list.map(employee => {
    const rate = effective(employee.rates, TODAY), [status, tint] = statusOf(employee);
    return '<tr class="open-row" data-test="people-row" data-act="employee-edit" data-id="' + employee.id + '" data-record-id="' + employee.id + '"><td><span class="row">' + avatar(employee) +
      '<span><button class="name-link" type="button" data-act="employee-edit" data-test="people-open-profile" data-id="' + employee.id + '">' + esc(employee.fullName) + '</button>' +
      '<small class="muted block">' + esc(employee.position) + (employee.birthDate ? ' · ' + employeeAge(employee.birthDate) + ' tuổi' : '') + '</small></span></span></td><td>' +
      chip(scheduleLabels[employee.scheduleType], employee.scheduleType === 'fixed' ? 'violet' : 'sky', false) + '</td><td class="num">' +
      (rate ? money(rate.amount) + '<small class="muted">' + (rate.kind === 'hourly' ? '/giờ' : '/tháng') + '</small>' : '—') + '</td><td>' +
      (employee.account ? '<span class="row sm">' + icon('shield') + esc(employee.account.username) + '</span>' : '<span class="muted sm">Chưa cấp</span>') + '</td><td>' + chip(status, tint) + '</td><td>' +
      action('employee-edit', icon('pencil'), 'class="btn-ghost btn-sm" data-id="' + employee.id + '" aria-label="Sửa ' + esc(employee.fullName) + '"') + '</td></tr>';
  }).join('') : '<tr><td colspan="6">' + emptyState('users', 'Chưa có nhân viên thuộc loại này.') + '</td></tr>') + '</tbody></table></div></section>';
};
function employeeAge(date) {
  if (!date) return '—';
  return Number(TODAY.slice(0, 4)) - Number(date.slice(0, 4)) - Number(TODAY.slice(5) < date.slice(5));
}
ACTS['employee-add'] = () => { if (isAdmin()) openSheet('employee'); };
ACTS['employee-edit'] = button => {
  if (isAdmin() && empById(button.dataset.id)) openSheet('employee', { id: button.dataset.id });
};
SHEETS.employee = ({ id }) => {
  const employee = empById(id) || {};
  const type = employee.scheduleType || (typeIsEnabled('shift') && !typeIsEnabled('fixed') ? 'shift' : UI.peopleType === 'shift' ? 'shift' : 'fixed');
  const rate = effective(employee.rates || [], TODAY) || DB.typeDefaults[type];
  return {
    title: id ? 'Sửa hồ sơ' : 'Thêm nhân viên', desc: id ? esc(employee.position || '') : 'Tạo hồ sơ, đặt lịch, lương và cấp tài khoản trong một lần lưu.', footer: action('close-sheet', 'Huỷ') + submitSheet('Lưu nhân viên'),
    body: '<h3 class="form-sec">Thông tin</h3><div class="grid2">' +
      field('Họ tên', 'fullName', textInput('fullName', employee.fullName)) +
      field('Chức vụ', 'position', textInput('position', employee.position)) + dateField('Ngày sinh', 'birthDate', employee.birthDate) +
      field('Số điện thoại', 'phone', textInput('phone', employee.phone, 'inputmode="tel"')) +
      dateField('Ngày vào làm', 'startDate', employee.startDate || TODAY) +
      options('Trạng thái', 'status', [['active', 'Đang làm'], ['inactive', 'Ngừng hoạt động']], employee.status || 'active') +
      '</div><h3 class="form-sec">Lịch làm</h3><div class="grid2">' +
      options('Loại lịch', 'scheduleType', Object.entries(scheduleLabels), type, 'data-change="employee-schedule-type"') +
      '<p class="muted sm" id="schedule-type-note" hidden>Loại lịch này đang tắt. Hồ sơ chỉ lưu ở trạng thái ngừng hoạt động.</p>' +
      '<label class="row"><input type="checkbox" name="canEditOwnShifts" value="yes"' +
        (employee.canEditOwnShifts ? ' checked' : '') + '> Cho nhân viên tự sửa ca của mình</label>' +
      '<p class="muted sm" id="fixed-defaults">' + esc(fixedSummary()) + '</p>' +
      '<details id="profile-week"><summary>Mẫu tuần theo ca</summary>' + dateField('Áp dụng mẫu từ', 'patternDate', TODAY) +
      DOW.map((day, i) => options(day, 'pattern' + i, [['', 'Nghỉ'], ...DB.templates.map(row => [row.id, esc(row.name)])],
        effective(DB.standingShifts.filter(row => row.employee === id), TODAY)?.shifts[i] || '')).join('') + '</details>' +
      '<p class="muted sm span2" id="pay-default-note">' + (id ? '' : 'Lương điền sẵn theo mặc định của loại lịch (Cài đặt), sửa được.') + '</p>' +
      '</div><h3 class="form-sec">Lương</h3><div class="grid2">' +
      options('Kiểu lương', 'payKind', [['hourly', 'Theo giờ'], ['monthly', 'Cố định theo tháng']], rate?.kind || 'hourly') +
      field('Mức lương (đồng)', 'payRate', textInput('payRate', rate ? fmtNum(rate.amount) : '', 'data-money="1"')) +
      dateField('Mức lương áp dụng từ', 'rateDate', id ? TODAY : employee.startDate || TODAY) +
      '</div><h3 class="form-sec">Tài khoản đăng nhập</h3><div class="grid2">' +
      field('Tên đăng nhập', 'username', textInput('username', employee.account?.username, 'autocomplete="off" autocapitalize="none" placeholder="Ví dụ: lan_01"'), '', 'employee-username',
        fieldHelp('tên đăng nhập', USERNAME_RULES, 'employee-username-help')) +
      field(id && employee.account ? 'Mật khẩu mới' : 'Mật khẩu', 'password', passwordInput('password', 'employee-password', 'new-password', 'Nhập mật khẩu'),
        employee.account ? 'Để trống nếu giữ mật khẩu hiện tại.' : 'Để trống cả hai ô nếu chưa cấp tài khoản.', 'employee-password',
        fieldHelp('mật khẩu', PASSWORD_RULES, 'employee-password-help')) + '</div>',
    after: root => syncEmployeeStatus($('[name="scheduleType"]', root))
  };
};
function fixedSummary() {
  const rule = effective(DB.fixed, TODAY);
  return rule ? 'Lịch kế thừa · ' + rule.days.map(day => DOW[day]).join(', ') + ' · ' + rule.start + '–' + rule.end : '';
}
function syncEmployeeStatus(input) {
  if (!input) return;
  const disabled = !typeIsEnabled(input.value);
  const status = input.form.elements.status;
  Array.from(status.options).find(option => option.value === 'active').disabled = disabled;
  const permission = input.form.elements.canEditOwnShifts;
  permission.disabled = input.value !== 'shift' || disabled;
  permission.closest('label').hidden = input.value !== 'shift';
  $('#fixed-defaults', input.form).hidden = input.value !== 'fixed';
  $('#profile-week', input.form).hidden = input.value !== 'shift';
  if (disabled) status.value = 'inactive';
  const form = input.form;
  if (!UI.sheet?.props.id && !form.dataset.payTouched) {
    const preset = DB.typeDefaults[input.value];
    form.elements.payKind.value = preset.kind; form.elements.payRate.value = fmtNum(preset.amount);
  }
  if (!form.dataset.payWatch) {
    form.dataset.payWatch = '1';
    form.addEventListener('input', event => { if (['payRate', 'payKind'].includes(event.target.name)) form.dataset.payTouched = '1'; });
  }
  $('#schedule-type-note', input.form).hidden = !disabled;
}
ACTS['employee-schedule-type'] = syncEmployeeStatus;
FORMS.employee = (form, values) => {
  if (!isAdmin()) return;
  const employee = empById(UI.sheet.props.id), username = normalUsername(values.username);
  const amount = parseMoney(values.payRate), error = {};
  if (values.status === 'active' && !typeIsEnabled(values.scheduleType)) error.status = 'Bật loại lịch này trước khi bật hoạt động.';
  if (employee && values.status === 'inactive' && openingEntry(employee.id)) error.status = 'Bổ sung giờ ra trước khi ngừng hoạt động.';
  if (!values.fullName.trim()) error.fullName = 'Vui lòng nhập họ tên.';
  if (values.birthDate && values.birthDate > TODAY) error.birthDate = 'Ngày sinh không thể ở tương lai.';
  if (values.phone && !/^\d{9,11}$/.test(values.phone.replace(/\s/g, ''))) error.phone = 'Số điện thoại không hợp lệ.';
  if (!values.startDate) error.startDate = 'Vui lòng chọn ngày vào làm.';
  const payError = moneyFieldError(values.payRate, amount, { label: 'Mức lương' });
  if (payError) error.payRate = payError;
  const oldRate = effective(employee?.rates || [], TODAY);
  const changedRate = !oldRate || oldRate.kind !== values.payKind || oldRate.amount !== amount;
  if (changedRate && (!values.rateDate || values.rateDate < values.startDate)) error.rateDate = 'Chọn ngày áp dụng từ ngày vào làm.';
  else if (changedRate && periodState(periodOf(values.rateDate)) === 'locked') {
    error.rateDate = 'Chọn ngày áp dụng sau kỳ công đã chốt gần nhất.';
  }
  if (username || values.password || employee?.account) {
    const badName = usernameError(username);
    if (badName) error.username = badName;
    else if (username === 'demo' || DB.employees.some(other => other.id !== employee?.id && other.account?.username === username)) {
      error.username = 'Tên đăng nhập đã có người dùng';
    }
    if (!employee?.account || values.password) {
      const badPassword = passwordError(values.password);
      if (badPassword) error.password = badPassword;
    }
  }
  const pattern = DOW.map((_, i) => values['pattern' + i]);
  const original = effective(DB.standingShifts.filter(row => row.employee === employee?.id), TODAY);
  const patternChanged = values.scheduleType === 'shift' && pattern.some((value, i) => value !== (original?.shifts[i] || ''));
  if (patternChanged && (!values.patternDate || values.patternDate < TODAY || values.patternDate < values.startDate || !dateEditable(values.patternDate))) {
    error.patternDate = 'Chọn ngày trong kỳ mở, từ hôm nay và từ ngày vào làm.';
  }
  if (patternChanged && values.patternDate) {
    const index = pattern.findIndex(id => id && !templatesOn(values.patternDate).some(item => item.id === id));
    if (index >= 0) error['pattern' + index] = 'Ca mẫu chưa áp dụng vào ngày bắt đầu.';
  }
  if (!showErrs(form, error)) return;
  const rates = employee?.rates.slice() || [];
  if (changedRate) {
    const sameDate = rates.findIndex(rate => rate.date === values.rateDate);
    const rate = { date: values.rateDate, kind: values.payKind, amount };
    if (sameDate < 0) rates.push(rate);
    else rates[sameDate] = rate;
  }
  const data = {
    fullName: values.fullName.trim(), position: values.position.trim(), phone: values.phone.trim(),
    canEditOwnShifts: values.scheduleType === 'shift' && values.canEditOwnShifts === 'yes',
    birthDate: values.birthDate, startDate: values.startDate, status: values.status, scheduleType: values.scheduleType,
    inactiveSince: values.status === 'inactive' ? employee?.inactiveSince || TODAY : null, rates,
    account: username ? { username, password: values.password || employee?.account.password } : null
  };
  const employeeId = employee?.id || uid('e');
  if (patternChanged) DB.standingShifts = DB.standingShifts.filter(row => row.employee !== employeeId || row.date !== values.patternDate)
    .concat({ employee: employeeId, date: values.patternDate, shifts: pattern });
  if (employee) Object.assign(employee, data);
  else DB.employees.push({ id: employeeId, ...data });
  closeSheet(); refresh(); toast('Đã lưu nhân viên.');
};
