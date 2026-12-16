/* Đăng nhập hai vai. Tên và mật khẩu mẫu chỉ dùng trong sketch local. */
const normalUsername = value => value.trim().toLowerCase();
const usernameError = username => !username ? 'Vui lòng nhập tên đăng nhập.' :
  username.length < 3 ? 'Tên đăng nhập cần ít nhất 3 ký tự.' :
  username.length > 30 ? 'Tên đăng nhập tối đa 30 ký tự.' :
  !/^[a-z0-9._]+$/.test(username) ? 'Tên đăng nhập chỉ gồm chữ thường không dấu, số, dấu chấm và dấu gạch dưới.' : '';
function passwordError(password) {
  if (!password) return 'Vui lòng nhập mật khẩu.';
  if (/\s/.test(password)) return 'Mật khẩu không được có khoảng trắng.';
  if (/[^!-~]/.test(password)) return 'Mật khẩu chỉ gồm chữ không dấu, số và ký hiệu trên bàn phím.';
  if (password.length < 6) return 'Mật khẩu cần ít nhất 6 ký tự.';
  if (password.length > 128) return 'Mật khẩu tối đa 128 ký tự.';
  return '';
}
const USERNAME_RULES = ['Từ 3 đến 30 ký tự', 'Chỉ gồm chữ thường không dấu, số, dấu chấm (.) và gạch dưới (_)'];
const PASSWORD_RULES = ['Từ 6 đến 128 ký tự', 'Chỉ gồm chữ không dấu, số và ký hiệu trên bàn phím', 'Không chứa khoảng trắng hoặc xuống dòng'];
function passwordInput(name, test, autocomplete, placeholder = '') {
  return '<div class="password-row">' + textInput(name, '', 'type="password" autocomplete="' + autocomplete + '"' + (placeholder ? ' placeholder="' + esc(placeholder) + '"' : '')) +
    action('password-toggle', icon('eye'), 'data-field="' + name + '" data-test="' + test + '-toggle" aria-label="Hiện mật khẩu"') + '</div>';
}
ACTS['help-tip'] = button => {
  const wrap = button.closest('.help-tip');
  const next = wrap.dataset.open !== 'true';
  $$('.help-tip[data-open="true"]').forEach(el => { el.dataset.open = 'false'; $('button', el)?.setAttribute('aria-expanded', 'false'); });
  wrap.dataset.open = String(next);
  button.setAttribute('aria-expanded', String(next));
};
ACTS['password-toggle'] = button => {
  const input = button.form.elements[button.dataset.field];
  input.type = input.type === 'password' ? 'text' : 'password';
  button.setAttribute('aria-label', input.type === 'password' ? 'Hiện mật khẩu' : 'Ẩn mật khẩu');
};
AUTH.signIn = () => '<div class="auth"><div class="auth-brand" data-test="auth-brand"><div class="brand-logo">' + icon('clock', 'xl') +
  '</div><div class="brand-name">Chấm công</div><p class="brand-lead">Lịch làm, bảng công và bảng lương</p></div>' +
  '<div class="auth-form"><div class="auth-box"><h2 data-test="auth-title">Đăng nhập</h2><form data-form="signin" data-test="sign-in-form" novalidate>' +
  field('Tên đăng nhập', 'username', textInput('username', '', 'autocomplete="username" autocapitalize="none" autofocus placeholder="Ví dụ: lan_01"'), '', 'sign-in-username',
    fieldHelp('tên đăng nhập', USERNAME_RULES, 'sign-in-username-help')) +
  field('Mật khẩu', 'password', passwordInput('password', 'sign-in-password', 'current-password', 'Nhập mật khẩu'), '', 'sign-in-password',
    fieldHelp('mật khẩu', PASSWORD_RULES, 'sign-in-password-help')) +
  '<div role="alert" class="err" data-test="sign-in-error"></div><button class="btn btn-primary wide" type="submit" data-test="sign-in-submit">Đăng nhập</button></form>' +
  '<p class="muted sm" data-test="sign-in-demo">Tài khoản mẫu: <b>demo</b> (admin) hoặc <b>lan</b> (nhân viên), mật khẩu <b>demo123</b>.</p></div></div></div>';
FORMS.signin = (form, values) => {
  const username = normalUsername(values.username), errors = {};
  if (!username) errors.username = 'Vui lòng nhập tên đăng nhập.';
  if (!values.password) errors.password = 'Vui lòng nhập mật khẩu.';
  if (!showErrs(form, errors)) return;
  const employee = DB.employees.find(item => employeeIsActive(item) &&
    item.account?.username === username && item.account.password === values.password);
  const admin = username === 'demo' && values.password === 'demo123';
  if (!admin && !employee) {
    $('[data-test="sign-in-error"]', form).textContent = 'Tên đăng nhập hoặc mật khẩu không đúng';
    form.elements.password.value = '';
    form.elements.password.focus();
    return;
  }
  P.user = admin ? 'admin' : employee.id;
  saveP(); go(landingRoute());
};
