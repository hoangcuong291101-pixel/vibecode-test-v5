// Adapted from greatstack-pm (MIT): src/components/InviteMemberDialog.jsx (invite by username instead of email)
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { USERNAME_EMPTY, USERNAME_FORMAT, USERNAME_TOO_LONG, USERNAME_TOO_SHORT } from "backend/contract";
import { batchInviteSchema, inviteLookupSchema, signUpSchema } from "backend/contract";
import { ApiError } from "../../../core/api/client";
import { createMemberAccount, inviteToTeamBatch, lookupInvitee } from "../../../core/api/workspaces";
import type { InvitationIdentity } from "../../../core/api/types";
import ErrorText from "../../../core/components/ErrorText";
import OptionSelect from "../../../core/components/OptionSelect";
import PasswordField from "../../../core/components/PasswordField";
import RightSheet from "../../../core/components/RightSheet";
import TextField from "../../../core/components/TextField";
import { Button } from "../../../core/components/ui/button";
import { fieldErrors, focusField, serverErrorField } from "../../../core/helpers/form-errors";
import { emitDataChanged } from "../../../core/lib/refresh";
import { AuthFieldRules, DISPLAY_NAME_RULES, PASSWORD_RULES, USERNAME_RULES } from '../../auth';
import { ROLE_LABELS } from '../roles';
import { errorMessage } from '../format';
import InviteIdentity from './InviteIdentity';

const FORM_ID = 'invite-form';
const FIELD_IDS = { username: 'team-invite-username' };
const LOOKUP_SERVER_FIELDS = {
  [USERNAME_EMPTY]: 'username',
  [USERNAME_TOO_SHORT]: 'username',
  [USERNAME_TOO_LONG]: 'username',
  [USERNAME_FORMAT]: 'username',
};
const ACCOUNT_FIELD_IDS = { displayName: 'team-account-display-name', username: 'team-account-username', password: 'team-account-password' };
const ACCOUNT_ROLES = [
  { value: 'member' as const, label: ROLE_LABELS.member },
  { value: 'manager' as const, label: ROLE_LABELS.manager },
];
// Server sentences go under the field whose words they contain.
const ACCOUNT_SERVER_WORDS = [['tên hiển thị', 'displayName'], ['mật khẩu', 'password'], ['tên đăng nhập', 'username']] as const;
function accountErrorField(message: string): string {
  const lower = message.toLowerCase();
  return ACCOUNT_SERVER_WORDS.find(([words]) => lower.includes(words))?.[1] ?? 'form';
}
type Mode = 'existing' | 'create';
type Props = { open: boolean; onOpenChange: (open: boolean) => void; workspaceId: number };

export default function InviteSheet({ open, onOpenChange, workspaceId }: Props) {
  const [username, setUsername] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [people, setPeople] = useState<InvitationIdentity[]>([]);
  const [rowError, setRowError] = useState<{ username: string; message: string }>();
  const [busy, setBusy] = useState<'lookup' | 'send'>();
  const inFlight = useRef(false);
  const [mode, setMode] = useState<Mode>('existing');
  const [displayName, setDisplayName] = useState('');
  const [accountUsername, setAccountUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'member' | 'manager'>('member');
  const [accountErrors, setAccountErrors] = useState<Record<string, string | undefined>>({});
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode('existing');
    setDisplayName('');
    setAccountUsername('');
    setPassword('');
    setRole('member');
    setAccountErrors({});
    setUsername('');
    setErrors({});
    setPeople([]);
    setRowError(undefined);
  }, [open]);

  async function addPerson(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    const parsed = fieldErrors(inviteLookupSchema, { username });
    if (!parsed.success) {
      setErrors(parsed.errors);
      focusField(parsed.firstField, FIELD_IDS);
      return;
    }
    const candidate = parsed.data.username;
    const validation = batchInviteSchema.safeParse({ usernames: [...people.map(person => person.username), candidate] });
    if (!validation.success) {
      setErrors({ username: validation.error.issues[0].message });
      focusField('username', FIELD_IDS);
      return;
    }
    inFlight.current = true;
    setBusy('lookup');
    setErrors({});
    try {
      const person = await lookupInvitee(workspaceId, candidate);
      setPeople(current => [...current, person]);
      setUsername('');
    } catch (caught) {
      const message = errorMessage(caught);
      setErrors({ [serverErrorField(message, LOOKUP_SERVER_FIELDS)]: message });
    } finally {
      inFlight.current = false;
      setBusy(undefined);
      focusField('username', FIELD_IDS);
    }
  }

  async function send() {
    if (inFlight.current) return;
    const checked = batchInviteSchema.safeParse({ usernames: people.map(person => person.username) });
    if (!checked.success) {
      setErrors({ form: checked.error.issues[0].message });
      focusField('username', FIELD_IDS);
      return;
    }
    if (username.trim()) {
      setErrors({ username: 'Bấm + hoặc Enter để thêm tên này vào danh sách.' });
      focusField('username', FIELD_IDS);
      return;
    }
    inFlight.current = true;
    setBusy('send');
    setErrors({});
    setRowError(undefined);
    try {
      await inviteToTeamBatch(workspaceId, checked.data.usernames);
      emitDataChanged();
      toast.success('Đã gửi lời mời.');
      onOpenChange(false);
    } catch (caught) {
      const message = errorMessage(caught);
      if (caught instanceof ApiError && caught.code && people.some(person => person.username === caught.code)) {
        setRowError({ username: caught.code, message });
      } else setErrors({ form: message });
    } finally {
      inFlight.current = false;
      setBusy(undefined);
    }
  }

  async function createAccount(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    const parsed = fieldErrors(signUpSchema, { displayName, username: accountUsername, password });
    if (!parsed.success) {
      setAccountErrors(parsed.errors);
      focusField(parsed.firstField, ACCOUNT_FIELD_IDS);
      return;
    }
    inFlight.current = true;
    setCreating(true);
    setAccountErrors({});
    try {
      await createMemberAccount(workspaceId, { username: parsed.data.username, displayName: parsed.data.displayName, password: parsed.data.password, role });
      emitDataChanged();
      toast.success('Đã tạo tài khoản.');
      onOpenChange(false);
    } catch (caught) {
      const message = errorMessage(caught);
      const field = accountErrorField(message);
      setAccountErrors({ [field]: message });
      focusField(field, ACCOUNT_FIELD_IDS);
    } finally {
      inFlight.current = false;
      setCreating(false);
    }
  }

  const modes: { value: Mode; label: string }[] = [{ value: 'existing', label: 'Mời người có sẵn' }, { value: 'create', label: 'Tạo tài khoản' }];

  return (
    <RightSheet
      testId="team-invite-sheet"
      open={open}
      onOpenChange={next => { if (!inFlight.current) onOpenChange(next); }}
      title="Mời thành viên"
      dirty={username.trim() !== '' || people.length > 0 || displayName !== '' || accountUsername !== '' || password !== ''}
      footer={
        <>
          <Button data-test="team-invite-cancel" variant="outline" disabled={Boolean(busy) || creating} onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          {mode === 'existing' ? (
            <Button data-test="team-invite-submit" disabled={busy === 'lookup'} busy={busy === 'send'} busyLabel="Đang gửi…" onClick={() => void send()}>
              Gửi lời mời
            </Button>
          ) : (
            <Button data-test="team-account-submit" type="submit" form="team-account-form" busy={creating} busyLabel="Đang tạo…">
              Tạo tài khoản
            </Button>
          )}
        </>
      }
    >
      <div role="group" aria-label="Cách thêm thành viên" data-test="team-invite-mode" className="mb-4 grid grid-cols-2 gap-1 rounded-ui bg-muted p-1">
        {modes.map(item => <Button key={item.value} data-test={`team-invite-mode-${item.value}`} type="button" size="sm" aria-pressed={mode === item.value}
          variant={mode === item.value ? 'default' : 'ghost'} disabled={Boolean(busy) || creating} onClick={() => setMode(item.value)}>{item.label}</Button>)}
      </div>
      {mode === 'create' ? (
        <form data-test="team-account-form" id="team-account-form" onSubmit={createAccount} noValidate className="flex flex-col gap-4">
          <TextField testId="team-account-display-name" label="Tên hiển thị" placeholder="Ví dụ: Nguyễn Minh Anh" hint={<AuthFieldRules rules={DISPLAY_NAME_RULES} />}
            autoComplete="off" value={displayName} readOnly={creating} error={accountErrors.displayName}
            onChange={event => { setDisplayName(event.target.value); setAccountErrors(current => ({ ...current, displayName: undefined, form: undefined })); }} />
          <TextField testId="team-account-username" label="Tên đăng nhập" placeholder="Ví dụ: abc123" hint={<AuthFieldRules rules={USERNAME_RULES} />}
            autoComplete="off" autoCapitalize="none" value={accountUsername} readOnly={creating} error={accountErrors.username}
            onChange={event => { setAccountUsername(event.target.value); setAccountErrors(current => ({ ...current, username: undefined, form: undefined })); }} />
          <PasswordField testId="team-account-password" label="Mật khẩu" placeholder="Tạo mật khẩu" hint={<AuthFieldRules rules={PASSWORD_RULES} />}
            autoComplete="new-password" value={password} readOnly={creating} error={accountErrors.password}
            onChange={event => { setPassword(event.target.value); setAccountErrors(current => ({ ...current, password: undefined, form: undefined })); }} />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Vai trò</span>
            <OptionSelect testId="team-account-role" value={role} options={ACCOUNT_ROLES} label="Vai trò" disabled={creating} onValueChange={setRole} />
          </div>
          {accountErrors.form && <ErrorText testId="team-account-error">{accountErrors.form}</ErrorText>}
        </form>
      ) : <>
      <form data-test="team-invite-form" id={FORM_ID} onSubmit={addPerson} noValidate className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <TextField testId="team-invite-username" label="Tên đăng nhập" placeholder="Ví dụ: abc123" value={username} autoComplete="off" readOnly={Boolean(busy)} error={errors.username}
          onChange={event => { setUsername(event.target.value); setErrors({}); }} />
        <Button data-test="team-invite-add" aria-label="Thêm vào danh sách" type="submit" variant="outline" size="icon" className="mt-6"
          disabled={busy === 'send'} busy={busy === 'lookup'}><Plus /></Button>
      </form>
      {people.length > 0 && <ul data-test="team-invite-people" aria-label="Danh sách người được mời" className="mt-4 divide-y divide-border">
        {people.map(person => <li key={person.username} data-test="team-invite-person" data-id={person.username} className="flex flex-wrap items-center gap-2 py-2">
          <InviteIdentity {...person} />
          <Button data-test="team-invite-remove" variant="ghost" size="icon" aria-label={`Bỏ @${person.username}`} disabled={Boolean(busy)} onClick={() => {
            setPeople(current => current.filter(entry => entry.username !== person.username));
            setErrors({});
            setRowError(undefined);
          }}><X /></Button>
          {rowError?.username === person.username && <div className="basis-full"><ErrorText testId="team-invite-person-error">{rowError.message}</ErrorText></div>}
        </li>)}
      </ul>}
      {errors.form && <ErrorText testId="team-invite-send-error">{errors.form}</ErrorText>}
      </>}
    </RightSheet>
  );
}
