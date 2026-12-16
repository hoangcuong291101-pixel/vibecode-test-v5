// Tạo tài khoản cho nhân sự mới + đặt lại mật khẩu / khoá / mở khoá tài khoản do doanh nghiệp tạo (template-owned).
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { KeyRound, Lock, LockOpen } from 'lucide-react';
import { toast } from 'sonner';
import { signUpSchema } from 'backend/contract';
import { ApiError } from '../../../core/api/client';
import { createMemberAccount, resetMemberPassword, setMemberAccountStatus } from '../../../core/api/workspaces';
import type { Member } from '../../../core/api/types';
import ConfirmDialog from '../../../core/components/ConfirmDialog';
import ErrorText from '../../../core/components/ErrorText';
import OptionSelect from '../../../core/components/OptionSelect';
import PasswordField from '../../../core/components/PasswordField';
import RightSheet from '../../../core/components/RightSheet';
import TextField from '../../../core/components/TextField';
import { Button } from '../../../core/components/ui/button';
import { fieldErrors, focusField } from '../../../core/helpers/form-errors';
import { AuthFieldRules, DISPLAY_NAME_RULES, PASSWORD_RULES, USERNAME_RULES } from '../../auth';

export type AccountRole = { value: string; label: string };

const FIELD_IDS = { displayName: 'account-display-name', username: 'account-username', password: 'account-password' };
const SERVER_WORDS = [['tên hiển thị', 'displayName'], ['mật khẩu', 'password'], ['tên đăng nhập', 'username']] as const;

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError ? caught.message : 'Có lỗi, hãy thử lại.';
}

export function CreateAccountSheet({ open, onOpenChange, workspaceId, roles, onDone }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: number;
  roles: AccountRole[];
  onDone: () => void;
}) {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(roles[0].value);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDisplayName('');
    setUsername('');
    setPassword('');
    setRole(roles[0].value);
    setErrors({});
  }, [open, roles]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = fieldErrors(signUpSchema, { displayName, username, password });
    if (!parsed.success) {
      setErrors(parsed.errors);
      focusField(parsed.firstField, FIELD_IDS);
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await createMemberAccount(workspaceId, { username: parsed.data.username, displayName: parsed.data.displayName, password: parsed.data.password, role });
      toast.success('Đã tạo tài khoản.');
      onOpenChange(false);
      onDone();
    } catch (caught) {
      const message = errorMessage(caught);
      const field = SERVER_WORDS.find(([words]) => message.toLowerCase().includes(words))?.[1] ?? 'form';
      setErrors({ [field]: message });
      focusField(field, FIELD_IDS);
    } finally {
      setBusy(false);
    }
  }

  const clear = (key: string) => setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));

  return (
    <RightSheet
      testId="account-sheet"
      open={open}
      onOpenChange={(next) => { if (!busy) onOpenChange(next); }}
      title="Tạo tài khoản"
      dirty={displayName !== '' || username !== '' || password !== ''}
      footer={
        <>
          <Button data-test="account-cancel" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button data-test="account-submit" type="submit" form="account-form" busy={busy} busyLabel="Đang tạo…">Tạo tài khoản</Button>
        </>
      }
    >
      <form data-test="account-form" id="account-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField testId="account-display-name" label="Tên hiển thị" placeholder="Ví dụ: Nguyễn Minh Anh" hint={<AuthFieldRules rules={DISPLAY_NAME_RULES} />}
          autoComplete="off" value={displayName} readOnly={busy} error={errors.displayName}
          onChange={(event) => { setDisplayName(event.target.value); clear('displayName'); }} />
        <TextField testId="account-username" label="Tên đăng nhập" placeholder="Ví dụ: abc123" hint={<AuthFieldRules rules={USERNAME_RULES} />}
          autoComplete="off" autoCapitalize="none" value={username} readOnly={busy} error={errors.username}
          onChange={(event) => { setUsername(event.target.value); clear('username'); }} />
        <PasswordField testId="account-password" label="Mật khẩu" placeholder="Tạo mật khẩu" hint={<AuthFieldRules rules={PASSWORD_RULES} />}
          autoComplete="new-password" value={password} readOnly={busy} error={errors.password}
          onChange={(event) => { setPassword(event.target.value); clear('password'); }} />
        {roles.length > 1 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Vai trò</span>
            <OptionSelect testId="account-role" value={role} options={roles} label="Vai trò" disabled={busy} onValueChange={setRole} />
          </div>
        )}
        {errors.form && <ErrorText testId="account-error">{errors.form}</ErrorText>}
      </form>
    </RightSheet>
  );
}

// Nhãn "Đã khoá" bên cạnh tên thành viên.
export function DisabledBadge({ member }: { member: Member }) {
  if (!member.disabled) return null;
  return <span data-test="account-disabled" className="rounded-ui bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Đã khoá</span>;
}

// Nút "Đặt lại mật khẩu" và "Khoá/Mở khoá" cho tài khoản do doanh nghiệp tạo (không phải chủ, không phải chính mình).
export function ManagedAccountActions({ workspaceId, member, onDone }: { workspaceId: number; member: Member; onDone: () => void }) {
  const [pending, setPending] = useState<'password' | 'lock' | 'unlock' | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string>();
  const [dialogError, setDialogError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (!member.managed || member.role === 'owner' || member.isMe) return null;
  const resetting = pending === 'password';
  const locking = pending === 'lock';

  function close() {
    setPending(null);
    setNewPassword('');
    setPasswordError(undefined);
    setDialogError(undefined);
  }

  async function confirm() {
    if (!pending || busy) return;
    let password = '';
    if (resetting) {
      const parsed = fieldErrors(signUpSchema.pick({ password: true }), { password: newPassword });
      if (!parsed.success) return setPasswordError(parsed.errors.password);
      password = parsed.data.password;
    }
    setBusy(true);
    setDialogError(undefined);
    try {
      if (resetting) await resetMemberPassword(workspaceId, member.userId, password);
      else await setMemberAccountStatus(workspaceId, member.userId, locking);
      toast.success(resetting ? 'Đã đặt lại mật khẩu.' : locking ? 'Đã khoá tài khoản.' : 'Đã mở khoá tài khoản.');
      close();
      onDone();
    } catch (caught) {
      const message = errorMessage(caught);
      if (resetting && message.toLowerCase().includes('mật khẩu')) setPasswordError(message);
      else setDialogError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button data-test="account-reset-password" variant="ghost" size="sm" onClick={() => setPending('password')}>
        <KeyRound className="size-4" aria-hidden="true" />
        Đặt lại mật khẩu
      </Button>
      <Button data-test={member.disabled ? 'account-unlock' : 'account-lock'} variant="ghost" size="sm" onClick={() => setPending(member.disabled ? 'unlock' : 'lock')}>
        {member.disabled ? <LockOpen className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
        {member.disabled ? 'Mở khoá' : 'Khoá tài khoản'}
      </Button>
      <ConfirmDialog
        open={pending !== null}
        title={resetting ? `Đặt lại mật khẩu cho ${member.displayName}?` : locking ? `Khoá tài khoản của ${member.displayName}?` : `Mở khoá tài khoản của ${member.displayName}?`}
        message={resetting ? 'Người này sẽ bị đăng xuất khỏi mọi thiết bị và phải dùng mật khẩu mới.' : locking ? 'Người này sẽ bị đăng xuất và không đăng nhập được cho đến khi bạn mở khoá.' : 'Người này sẽ đăng nhập lại được.'}
        confirmLabel={resetting ? 'Đặt lại mật khẩu' : locking ? 'Khoá tài khoản' : 'Mở khoá'}
        testPrefix={resetting ? 'account-reset' : 'account-status'}
        destructive={locking}
        busy={busy}
        error={dialogError}
        onConfirm={confirm}
        onCancel={close}
      >
        {resetting && <PasswordField testId="account-reset-input" label="Mật khẩu mới" placeholder="Nhập mật khẩu mới" autoComplete="new-password"
          hint={<AuthFieldRules rules={PASSWORD_RULES} />} value={newPassword} readOnly={busy} error={passwordError}
          onChange={(event) => { setNewPassword(event.target.value); setPasswordError(undefined); }} />}
      </ConfirmDialog>
    </>
  );
}
