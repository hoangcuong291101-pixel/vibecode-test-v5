import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { signUpSchema } from "backend/contract";
import { ApiError } from "../../../core/api/client";
import { previewInvitation, signUp } from "../../../core/api/auth";
import type { User } from "../../../core/api/auth";
import { Button } from "../../../core/components/ui/button";
import ErrorText from "../../../core/components/ErrorText";
import PasswordField from "../../../core/components/PasswordField";
import TextField from "../../../core/components/TextField";
import { fieldErrors, focusField, serverErrorField } from "../../../core/helpers/form-errors";
import type { FormErrors } from "../../../core/helpers/form-errors";
import { AuthFieldRules, DISPLAY_NAME_RULES, PASSWORD_RULES, USERNAME_RULES } from '../components/AuthFieldRules';
import AuthLayout from "../../../core/layouts/AuthLayout";

const fields = {
  displayName: 'sign-up-display-name',
  username: 'sign-up-username',
  password: 'sign-up-password',
};

const serverFields = { 'Tên đăng nhập đã có người dùng': 'username' };
// Other server sentences go under the field whose words they contain (features/auth.md §7).
const SERVER_WORDS = [
  ['tên hiển thị', 'displayName'],
  ['mật khẩu', 'password'],
  ['tên đăng nhập', 'username'],
] as const;

function signUpErrorField(message: string): string {
  const field = serverErrorField(message, serverFields);
  if (field !== 'form') return field;
  const lower = message.toLowerCase();
  return SERVER_WORDS.find(([words]) => lower.includes(words))?.[1] ?? 'form';
}

export default function SignUpScreen({ invite, onSignedIn }: { invite?: string | null; onSignedIn: (user: User) => void }) {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [preview, setPreview] = useState<{ username: string; workspaceName: string }>();
  const [linkError, setLinkError] = useState<string>();

  useEffect(() => {
    if (!invite) return;
    let active = true;
    previewInvitation(invite).then(
      result => { if (active) setPreview(result); },
      caught => { if (active) setLinkError(caught instanceof ApiError ? caught.message : 'Liên kết mời không còn hiệu lực.'); },
    );
    return () => { active = false; };
  }, [invite]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const result = fieldErrors(signUpSchema, { displayName, username: preview?.username ?? username, password, inviteToken: invite ?? undefined });
    if (!result.success) {
      setErrors(result.errors);
      focusField(result.firstField, fields, event.currentTarget);
      return;
    }
    submitting.current = true;
    setBusy(true);
    setErrors({});
    try {
      onSignedIn(await signUp(result.data));
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Có lỗi, hãy thử lại.';
      if (invite && error instanceof ApiError && error.status === 404) { setLinkError(message); return; }
      const field = signUpErrorField(message);
      setErrors({ [field]: message });
      focusField(field, fields);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function changePassword(value: string) {
    setPassword(value);
    setErrors((current) => ({ ...current, password: undefined, form: undefined }));
  }

  if (invite && linkError) return <AuthLayout title="Tạo tài khoản">
    <ErrorText testId="sign-up-invite-error">{linkError}</ErrorText>
    <Button asChild data-test="sign-up-invite-clear" variant="outline"><a data-test="sign-up-invite-clear" href="#/sign-up">Đăng ký tài khoản khác</a></Button>
  </AuthLayout>;
  if (invite && !preview) return <AuthLayout title="Tạo tài khoản"><p role="status" className="text-muted-foreground">Đang tải…</p></AuthLayout>;

  return (
    <AuthLayout title="Tạo tài khoản">
      {preview && <p data-test="sign-up-invite-team" className="mb-3">Lời mời vào nhóm <strong>{preview.workspaceName}</strong></p>}
      <form data-test="sign-up-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <TextField
          id="auth-display-name"
          testId="sign-up-display-name"
          label="Tên hiển thị"
          placeholder="Ví dụ: Nguyễn Minh Anh"
          hint={<AuthFieldRules rules={DISPLAY_NAME_RULES} />}
          autoComplete="name"
          value={displayName}
          error={errors.displayName}
          onChange={(event) => {
            setDisplayName(event.target.value);
            setErrors((current) => ({ ...current, displayName: undefined, form: undefined }));
          }}
        />
        <TextField
          id="auth-username"
          testId="sign-up-username"
          label="Tên đăng nhập"
          placeholder="Ví dụ: abc123"
          hint={<AuthFieldRules rules={USERNAME_RULES} />}
          autoComplete="username"
          autoCapitalize="none"
          value={preview?.username ?? username}
          readOnly={Boolean(preview)}
          error={errors.username}
          onChange={(event) => {
            setUsername(event.target.value);
            setErrors((current) => ({ ...current, username: undefined, form: undefined }));
          }}
        />
        <PasswordField
          id="auth-password"
          testId="sign-up-password"
          hint={<AuthFieldRules rules={PASSWORD_RULES} />}
          label="Mật khẩu"
          placeholder="Tạo mật khẩu"
          autoComplete="new-password"
          value={password}
          error={errors.password}
          onChange={(event) => changePassword(event.target.value)}
          onUnfilteredPaste={changePassword}
        />
        {errors.form && <ErrorText testId="sign-up-error">{errors.form}</ErrorText>}
        <div className="mt-2 flex gap-3">
          <Button data-test="sign-up-submit" type="submit" size="lg" className="flex-1" busy={busy} busyLabel="Đang tạo tài khoản…">
            Tạo tài khoản
          </Button>
          <Button asChild data-test="sign-up-to-sign-in" variant="outline" size="lg" className="flex-1">
            <a data-test="sign-up-to-sign-in" href="#/sign-in">Đăng nhập</a>
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
