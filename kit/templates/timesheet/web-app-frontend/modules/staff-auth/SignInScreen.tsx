import { signInSchema } from 'backend/contract';
import { signIn } from './auth-api';
import type { User } from './auth-api';
import { PasswordField, TextField } from '../../core/components/Field';
import { useForm } from '../../core/hooks/use-form';
import { AuthFieldTooltip, PASSWORD_RULES, USERNAME_RULES } from './AuthFieldRules';
import AuthLayout from './AuthLayout';

const SERVER_FIELDS: Readonly<Record<string, string>> = {
  'Vui lòng nhập tên đăng nhập.': 'username',
  'Vui lòng nhập mật khẩu.': 'password',
};

// One form for both roles (O1: no public sign-up). A wrong pair clears the password and focuses it.
export default function SignInScreen({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const form = useForm('sign-in', { username: '', password: '' });
  async function submit() {
    const ok = await form.submit(signInSchema, form.values, async data => onSignedIn(await signIn(data)), SERVER_FIELDS);
    if (!ok && form.values.username && form.values.password) {
      form.setValues(values => ({ ...values, password: '' }));
      setTimeout(() => document.querySelector<HTMLInputElement>('[data-test="sign-in-password"]')?.focus());
    }
  }
  return <AuthLayout title="Đăng nhập">
    <form data-test="sign-in-form" noValidate onSubmit={event => { event.preventDefault(); void submit(); }}>
      <TextField
        form={form}
        name="username"
        label="Tên đăng nhập"
        labelHelp={<AuthFieldTooltip label="tên đăng nhập" rules={USERNAME_RULES} testId="sign-in-username-help" />}
        placeholder="Ví dụ: lan_01"
        autoComplete="username"
        autoCapitalize="none"
      />
      <PasswordField
        form={form}
        name="password"
        label="Mật khẩu"
        labelHelp={<AuthFieldTooltip label="mật khẩu" rules={PASSWORD_RULES} testId="sign-in-password-help" />}
        placeholder="Nhập mật khẩu"
        autoComplete="current-password"
      />
      <div role="alert" className="err" data-test="sign-in-error">{form.errors.form ?? ''}</div>
      <button className="btn btn-primary wide" type="submit" data-test="sign-in-submit" disabled={form.busy}>{form.busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form>
    <p className="muted sm" data-test="sign-in-demo">Tài khoản mẫu: <b>demo</b> (admin) hoặc <b>lan</b> (nhân viên), mật khẩu <b>demo123</b>.</p>
  </AuthLayout>;
}
