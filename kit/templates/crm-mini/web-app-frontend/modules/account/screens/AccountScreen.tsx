import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { toast } from 'sonner';
import { Camera } from 'lucide-react';
import { profileSchemaFor } from "backend/contract";
import { changePassword, removeAvatar, setAvatar, updateAccount } from "../../../core/api/auth";
import { uploadImage } from "../../../core/api/files";
import { listWorkspaces, removeMember } from "../../../core/api/workspaces";
import type { Workspace } from "../../../core/api/types";
import Avatar from "../../../core/components/Avatar";
import ConfirmDialog from "../../../core/components/ConfirmDialog";
import EmptyState from "../../../core/components/EmptyState";
import ErrorText from "../../../core/components/ErrorText";
import ModeToggle from "../../../core/components/ModeToggle";
import PageTitle from "../../../core/components/PageTitle";
import PasswordField from "../../../core/components/PasswordField";
import TeamSwatch from "../../../core/components/TeamSwatch";
import TextField from "../../../core/components/TextField";
import { Button } from "../../../core/components/ui/button";
import { Skeleton } from "../../../core/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../core/components/ui/table";
import { passwordFormSchema } from '../account-forms';
import { validateImage } from '../../file-upload/index';
import { fieldErrors, focusField, serverErrorField } from "../../../core/helpers/form-errors";
import type { FormErrors } from "../../../core/helpers/form-errors";
import { emitDataChanged } from "../../../core/lib/refresh";
import { resizeToAvatar } from "../../../core/lib/resize-image";
import { navigate } from "../../../core/router";
import { useLoader } from "../../../core/hooks/use-loader";
import { canViewTeam, ROLE_LABELS, errorMessage } from '../../team-workspace/index';
import { useAuth } from '../../auth/index';

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const profileFields = { displayName: 'account-display-name', username: 'account-username' };
const passwordFields = {
  currentPassword: 'account-current-password',
  newPassword: 'account-new-password',
  repeatPassword: 'account-repeat-password',
};
const profileServerFields = { 'Tên đăng nhập đã có người dùng': 'username' };
const passwordServerFields = { 'Mật khẩu hiện tại không đúng.': 'currentPassword' };

// Left column: picture, name, username. Right column: edit blocks. One column on phones.
export function AccountScreen() {
  const { user, setUser, signOut } = useAuth();
  const result = useLoader(() => listWorkspaces(), 'my-teams');
  const teams = result.data;

  // Avatar
  const fileInput = useRef<HTMLInputElement>(null);
  const avatarButton = useRef<HTMLButtonElement>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string>();

  // Profile
  const [displayName, setDisplayName] = useState(user.displayName);
  const [username, setUsername] = useState(user.username);
  const [profileErrors, setProfileErrors] = useState<FormErrors>({});
  const [profileBusy, setProfileBusy] = useState(false);
  const profileSubmitting = useRef(false);
  useEffect(() => {
    setDisplayName(user.displayName);
    setUsername(user.username);
  }, [user.displayName, user.username]);

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<FormErrors>({});
  const [passwordBusy, setPasswordBusy] = useState(false);
  const passwordSubmitting = useRef(false);

  // Theme, teams, sign out
  const [dark, setDark] = useState(false);
  const [leaving, setLeaving] = useState<Workspace | null>(null);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [leaveError, setLeaveError] = useState<string>();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const read = () => setDark(document.documentElement.dataset.mode === 'dark');
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (avatarError && !avatarBusy) avatarButton.current?.focus();
  }, [avatarBusy, avatarError]);

  // features/file-upload.md §7: check the picked file, then the resized JPEG, before any request;
  // the message (or the server's) stays beside the picker and focus returns to the visible trigger.
  async function pickAvatar(file: File | undefined) {
    if (!file) return;
    setAvatarError(undefined);
    setAvatarBusy(true);
    let failure: string | undefined;
    try {
      failure = await validateImage(file, 'avatar');
      if (!failure) {
        const resized = await resizeToAvatar(file);
        failure = await validateImage(resized, 'avatar');
        if (!failure) {
          const uploaded = await uploadImage(resized, { purpose: 'avatar' });
          setUser(await setAvatar(uploaded.id));
          toast.success('Đã đổi ảnh.');
        }
      }
    } catch (caught) {
      failure = caught instanceof Error && caught.name !== 'EncodingError' ? errorMessage(caught) : 'Không đọc được ảnh này.';
    } finally {
      setAvatarBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
    if (failure) setAvatarError(failure);
  }

  async function dropAvatar() {
    setAvatarBusy(true);
    setAvatarError(undefined);
    try {
      setUser(await removeAvatar());
      toast.success('Đã xoá ảnh.');
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setAvatarBusy(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profileSubmitting.current) return;
    const checked = fieldErrors(profileSchemaFor(user.username), { displayName, username });
    if (!checked.success) {
      setProfileErrors(checked.errors);
      focusField(checked.firstField, profileFields, event.currentTarget);
      return;
    }
    profileSubmitting.current = true;
    setProfileBusy(true);
    setProfileErrors({});
    try {
      setUser(await updateAccount(checked.data));
      toast.success('Đã lưu.');
    } catch (caught) {
      const message = errorMessage(caught);
      const field = serverErrorField(message, profileServerFields);
      setProfileErrors({ [field]: message });
      focusField(field, profileFields);
    } finally {
      profileSubmitting.current = false;
      setProfileBusy(false);
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordSubmitting.current) return;
    const checked = fieldErrors(passwordFormSchema, { currentPassword, newPassword, repeatPassword });
    if (!checked.success) {
      setPasswordErrors(checked.errors);
      focusField(checked.firstField, passwordFields, event.currentTarget);
      return;
    }
    passwordSubmitting.current = true;
    setPasswordBusy(true);
    setPasswordErrors({});
    try {
      await changePassword({ currentPassword: checked.data.currentPassword, newPassword: checked.data.newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setRepeatPassword('');
      toast.success('Đã đổi mật khẩu. Các máy khác sẽ phải đăng nhập lại.');
    } catch (caught) {
      const message = errorMessage(caught);
      const field = serverErrorField(message, passwordServerFields);
      setPasswordErrors({ [field]: message });
      focusField(field, passwordFields);
    } finally {
      passwordSubmitting.current = false;
      setPasswordBusy(false);
    }
  }

  function changeNewPassword(value: string) {
    setNewPassword(value);
    setPasswordErrors((current) => ({ ...current, newPassword: undefined, form: undefined }));
  }

  async function leave() {
    if (!leaving) return;
    setLeaveBusy(true);
    setLeaveError(undefined);
    try {
      await removeMember(leaving.id, user.id);
      toast.success(`Đã rời nhóm ${leaving.name}.`);
      setLeaving(null);
      emitDataChanged();
      navigate('/account');
    } catch (caught) {
      setLeaveError(errorMessage(caught));
    } finally {
      setLeaveBusy(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } catch (caught) {
      toast.error(errorMessage(caught));
      setSigningOut(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle testPrefix="account" title="Tài khoản" />
      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-label="Thông tin" className="flex flex-col items-center gap-4 rounded-card border border-border bg-surface p-6 text-center">
            <input data-test="account-avatar-input" ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden aria-label="Chọn ảnh đại diện" onChange={(event) => pickAvatar(event.target.files?.[0])} />
            <div className="relative size-32 overflow-hidden rounded-full">
              <span aria-hidden="true">
                <Avatar user={user} size="xl" className="size-32 text-5xl" />
              </span>
              <button
                type="button"
                disabled={avatarBusy}
                ref={avatarButton}
                data-test="account-avatar-change"
                aria-label="Đổi ảnh đại diện"
                aria-describedby={avatarError ? 'account-avatar-error' : undefined}
                onClick={() => fileInput.current?.click()}
                className="group absolute inset-0 cursor-pointer rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-progress"
              >
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-foreground/55 text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  {avatarBusy ? <span className="text-xs font-semibold">Đang tải…</span> : <Camera className="size-7" aria-hidden="true" />}
                </span>
              </button>
            </div>
            {avatarError && <ErrorText id="account-avatar-error" testId="account-avatar-error" variant="field">{avatarError}</ErrorText>}
            {user.avatarUrl && (
              <Button data-test="account-avatar-remove" variant="ghost" size="sm" disabled={avatarBusy} onClick={dropAvatar}>
                Xoá ảnh
              </Button>
            )}
            <div className="min-w-0 max-w-full">
              <p data-test="account-profile-name" className="text-xl leading-7 font-semibold wrap-anywhere">{user.displayName}</p>
              <p data-test="account-profile-username" className="text-muted-foreground wrap-anywhere">@{user.username}</p>
            </div>
          </section>

          <Block title="Hồ sơ">
            <form data-test="account-profile-form" onSubmit={saveProfile} noValidate className="flex max-w-md flex-col gap-4">
              <TextField testId="account-display-name" label="Tên hiển thị" placeholder="Ví dụ: Nguyễn Minh Anh" value={displayName} autoComplete="name" error={profileErrors.displayName} onChange={(event) => { setDisplayName(event.target.value); setProfileErrors((current) => ({ ...current, displayName: undefined, form: undefined })); }} />
              <TextField testId="account-username" label="Tên đăng nhập" placeholder="Ví dụ: abc123" value={username} autoComplete="username" error={profileErrors.username} onChange={(event) => { setUsername(event.target.value); setProfileErrors((current) => ({ ...current, username: undefined, form: undefined })); }} />
              {profileErrors.form && <ErrorText testId="account-profile-error">{profileErrors.form}</ErrorText>}
              <div>
                <Button data-test="account-profile-submit" type="submit" busy={profileBusy} busyLabel="Đang lưu…">
                  Lưu
                </Button>
              </div>
            </form>
          </Block>

          <Block title="Đổi mật khẩu">
            <form data-test="account-password-form" onSubmit={savePassword} noValidate className="flex max-w-md flex-col gap-4">
              <PasswordField testId="account-current-password" label="Mật khẩu hiện tại" placeholder="Nhập mật khẩu hiện tại" autoComplete="current-password" value={currentPassword} error={passwordErrors.currentPassword} onChange={(event) => { setCurrentPassword(event.target.value); setPasswordErrors((current) => ({ ...current, currentPassword: undefined, form: undefined })); }} />
              <PasswordField testId="account-new-password" label="Mật khẩu mới" placeholder="Nhập mật khẩu mới" autoComplete="new-password" value={newPassword} error={passwordErrors.newPassword} onChange={(event) => changeNewPassword(event.target.value)} onUnfilteredPaste={changeNewPassword} />
              <PasswordField testId="account-repeat-password" label="Nhập lại mật khẩu mới" placeholder="Nhập lại mật khẩu mới" autoComplete="new-password" value={repeatPassword} error={passwordErrors.repeatPassword} onChange={(event) => { setRepeatPassword(event.target.value); setPasswordErrors((current) => ({ ...current, repeatPassword: undefined, form: undefined })); }} />
              {passwordErrors.form && <ErrorText testId="account-password-error">{passwordErrors.form}</ErrorText>}
              <div>
                <Button data-test="account-password-submit" type="submit" busy={passwordBusy} busyLabel="Đang đổi…">
                  Đổi mật khẩu
                </Button>
              </div>
            </form>
          </Block>
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Block title="Giao diện">
            <div className="flex items-center gap-3">
              <ModeToggle testId="account-theme" />
              <span data-test="account-theme-status" className="text-sm">{dark ? 'Đang dùng giao diện tối' : 'Đang dùng giao diện sáng'}</span>
            </div>
          </Block>

          <Block title="Nhóm đang tham gia">
            {result.error && <ErrorText testId="account-teams-error">{result.error}</ErrorText>}
            {!teams && !result.error && result.showSkeleton && <Skeleton data-test="account-teams-loading" className="h-24 w-full" aria-label="Đang tải" />}
            {teams && teams.length === 0 && <EmptyState testId="account-teams-empty" title="Chưa tham gia nhóm nào." />}
            {teams && teams.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nhóm</TableHead>
                    <TableHead>Vai trò</TableHead>
                    <TableHead>
                      <span className="sr-only">Thao tác</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teams.map((team) => (
                    <TableRow data-test="account-team" data-id={team.id} key={team.id}>
                      <TableCell>
                        <span className="inline-flex items-center gap-2">
                          <TeamSwatch color={team.color} />
                          {team.name}
                        </span>
                      </TableCell>
                      <TableCell>{ROLE_LABELS[team.role]}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          {canViewTeam(team.role) && (
                            <Button asChild data-test="account-open-team" variant="outline" size="sm">
                              <a data-test="account-open-team" href={`#/teams/${team.id}`}>Mở nhóm</a>
                            </Button>
                          )}
                          {team.role === 'owner' ? (
                            <>
                              <Button data-test="account-leave-team" variant="outline" size="sm" disabled aria-describedby={`owner-hint-${team.id}`}>
                                Rời nhóm
                              </Button>
                              <span id={`owner-hint-${team.id}`} className="text-sm text-muted-foreground">
                                Hãy chuyển quyền chủ nhóm trước khi rời nhóm
                              </span>
                            </>
                          ) : (
                            <Button
                              data-test="account-leave-team"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setLeaveError(undefined);
                                setLeaving(team);
                              }}
                            >
                              Rời nhóm
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Block>

          <Block title="Đăng xuất">
            <div>
              <Button data-test="account-sign-out" variant="outline" onClick={handleSignOut} busy={signingOut} busyLabel="Đang đăng xuất…">
                Đăng xuất
              </Button>
            </div>
          </Block>
        </div>
      </div>

      <ConfirmDialog
        open={leaving !== null}
        title={`Rời nhóm ${leaving?.name ?? ''}?`}
        message="Việc đang mở của bạn trong nhóm sẽ chuyển về Chưa giao."
        confirmLabel="Rời nhóm"
        busy={leaveBusy}
        error={leaveError}
        onConfirm={leave}
        onCancel={() => setLeaving(null)}
      />
    </div>
  );
}
