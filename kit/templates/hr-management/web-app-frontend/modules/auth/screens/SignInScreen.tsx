import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { signInSchema } from "backend/contract";
import { ApiError } from "../../../core/api/client";
import { signIn } from "../../../core/api/auth";
import type { User } from "../../../core/api/auth";
import { Button } from "../../../core/components/ui/button";
import ErrorText from "../../../core/components/ErrorText";
import PasswordField from "../../../core/components/PasswordField";
import TextField from "../../../core/components/TextField";
import { fieldErrors, focusField } from "../../../core/helpers/form-errors";
import type { FormErrors } from "../../../core/helpers/form-errors";
import { AuthFieldTooltip, PASSWORD_RULES, USERNAME_RULES } from '../components/AuthFieldRules';
import AuthLayout from "../../../core/layouts/AuthLayout";

const fields = {
  username: 'sign-in-username',
  password: 'sign-in-password',
};

function signInErrorField(message: string): 'username' | 'password' | 'form' {
  const field = message.toLowerCase().replace(/^vui lòng nhập /, '');
  if (field.startsWith('tên đăng nhập')) return 'username';
  if (field.startsWith('mật khẩu')) return 'password';
  return 'form';
}

export default function SignInScreen({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [errors, setErrors] = useState<FormErrors>({});

  function changePassword(value: string) {
    setPassword(value);
    setErrors((current) => ({ ...current, password: undefined, form: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const result = fieldErrors(signInSchema, { username, password });
    if (!result.success) {
      setErrors(result.errors);
      focusField(result.firstField, fields, form);
      return;
    }
    submitting.current = true;
    setBusy(true);
    setErrors({});
    try {
      onSignedIn(await signIn(result.data));
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Có lỗi, hãy thử lại.';
      const field = error instanceof ApiError && error.status === 400 ? signInErrorField(message) : 'form';
      setErrors({ [field]: message });
      focusField(field, fields, form);
      if (error instanceof ApiError && error.status === 401) setPassword('');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Đăng nhập">
      <form data-test="sign-in-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <TextField
          id="auth-username"
          testId="sign-in-username"
          label="Tên đăng nhập"
          placeholder="Ví dụ: abc123"
          labelHelp={<AuthFieldTooltip label="tên đăng nhập" rules={USERNAME_RULES} testId="sign-in-username-help" />}
          autoComplete="username"
          autoCapitalize="none"
          value={username}
          error={errors.username}
          onChange={(event) => {
            setUsername(event.target.value);
            setErrors((current) => ({ ...current, username: undefined, form: undefined }));
          }}
        />
        <PasswordField
          id="auth-password"
          testId="sign-in-password"
          label="Mật khẩu"
          placeholder="Nhập mật khẩu"
          autoComplete="current-password"
          value={password}
          error={errors.password}
          labelHelp={<AuthFieldTooltip label="mật khẩu" rules={PASSWORD_RULES} testId="sign-in-password-help" />}
          onChange={(event) => changePassword(event.target.value)}
          onUnfilteredPaste={changePassword}
        />
        {errors.form && <ErrorText testId="sign-in-error">{errors.form}</ErrorText>}
        <div className="mt-2 flex gap-3">
          <Button data-test="sign-in-submit" type="submit" size="lg" className="flex-1" busy={busy} busyLabel="Đang đăng nhập…">
            Đăng nhập
          </Button>
          <Button asChild data-test="sign-in-to-sign-up" variant="outline" size="lg" className="flex-1">
            <a data-test="sign-in-to-sign-up" href="#/sign-up">Tạo tài khoản</a>
          </Button>
        </div>
      </form>
      <p data-test="sign-in-demo" className="mt-4 text-sm text-muted-foreground">Tài khoản dùng thử: demo / demo123.</p>
    </AuthLayout>
  );
}
