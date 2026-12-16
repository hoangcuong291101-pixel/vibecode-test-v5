// Adapted from greatstack-pm (MIT): src/pages/Team.jsx (members table)
import { useCallback, useEffect, useState } from 'react';
import { Ban, Check, Crown, KeyRound, Link2, Lock, LockOpen, MoreHorizontal, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { changeMemberRole, listMembers, listTeamInvitations, removeMember, resetMemberPassword, revokeInvitation, setMemberAccountStatus, transferOwnership } from "../../../core/api/workspaces";
import type { Member, Role, SignupInvitation, TeamInvitation, Workspace } from "../../../core/api/types";
import Avatar from "../../../core/components/Avatar";
import ConfirmDialog from "../../../core/components/ConfirmDialog";
import EmptyState from "../../../core/components/EmptyState";
import ErrorText from "../../../core/components/ErrorText";
import OptionSelect from "../../../core/components/OptionSelect";
import PasswordField from "../../../core/components/PasswordField";
import { Button } from "../../../core/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../../../core/components/ui/dropdown-menu";
import { Skeleton } from "../../../core/components/ui/skeleton";
import { Input } from "../../../core/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../core/components/ui/table";
import { signUpSchema } from "backend/contract";
import { fieldErrors } from "../../../core/helpers/form-errors";
import { AuthFieldRules, PASSWORD_RULES } from '../../auth';
import { emitDataChanged, useDataChanged } from "../../../core/lib/refresh";
import { cn } from "../../../core/lib/utils";
import { useDelayedFlag } from "../../../core/hooks/use-loader";
import { can, PERMISSION_TABLE, ROLES, ROLE_LABELS } from '../roles';
import { errorMessage, formatJoined } from '../format';
import InviteIdentity from './InviteIdentity';

type Pending = { member: Member; action: 'remove' | 'transfer' | 'lock' | 'unlock' | 'password' } | null;
const ORDER: Record<Role, number> = { owner: 0, manager: 1, member: 2 };
const ROLE_OPTIONS = [
  { value: 'manager' as const, label: ROLE_LABELS.manager },
  { value: 'member' as const, label: ROLE_LABELS.member },
];

export default function MembersTab({ workspace }: { workspace: Workspace }) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [fallbackLink, setFallbackLink] = useState<{ id: number; url: string }>();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string>();
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string>();
  const transferring = pending?.action === 'transfer';
  const locking = pending?.action === 'lock';
  const unlocking = pending?.action === 'unlock';
  const resetting = pending?.action === 'password';
  const canManage = can(workspace.role, 'member.manage');
  const canInvite = can(workspace.role, 'invite.manage');

  const load = useCallback(() => {
    listMembers(workspace.id)
      .then((items) => {
        setMembers(items);
        setError(undefined);
      })
      .catch((caught) => setError(errorMessage(caught)));
    if (canInvite) listTeamInvitations(workspace.id).then((items) => setInvitations(items.filter((item) => item.status === 'pending')), () => undefined);
  }, [workspace.id, canInvite]);
  useEffect(load, [load]);
  useDataChanged(load);
  const showSkeleton = useDelayedFlag(members === null);

  async function changeRole(member: Member, role: Exclude<Role, 'owner'>) {
    try {
      await changeMemberRole(workspace.id, member.userId, role);
      toast.success(`${member.displayName} là ${ROLE_LABELS[role]} rồi.`);
      emitDataChanged();
    } catch (caught) {
      toast.error(errorMessage(caught));
      load();
    }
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
    setPasswordError(undefined);
    try {
      const { userId } = pending.member;
      if (resetting) await resetMemberPassword(workspace.id, userId, password);
      else if (locking || unlocking) await setMemberAccountStatus(workspace.id, userId, locking);
      else await (transferring ? transferOwnership : removeMember)(workspace.id, userId);
      toast.success(resetting ? 'Đã đặt lại mật khẩu.' : locking ? 'Đã khoá tài khoản.' : unlocking ? 'Đã mở khoá tài khoản.' : transferring ? 'Đã chuyển quyền chủ nhóm.' : 'Đã xoá khỏi nhóm.');
      setNewPassword('');
      setPending(null);
      emitDataChanged();
    } catch (caught) {
      const message = errorMessage(caught);
      if (resetting && message.toLowerCase().includes('mật khẩu')) setPasswordError(message);
      else setDialogError(message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(invitation: TeamInvitation) {
    try {
      await revokeInvitation(workspace.id, invitation.id);
      if (fallbackLink?.id === invitation.id) setFallbackLink(undefined);
      toast.success('Đã thu hồi lời mời.');
      emitDataChanged();
    } catch (caught) {
      toast.error(errorMessage(caught));
    }
  }

  async function copyLink(invitation: SignupInvitation) {
    if (!invitation.signupToken) return;
    const url = new URL(window.location.href);
    url.hash = `/sign-up?${new URLSearchParams({ invite: invitation.signupToken })}`;
    try {
      await navigator.clipboard.writeText(url.href);
      toast.success('Đã sao chép liên kết đăng ký.');
    } catch {
      setFallbackLink({ id: invitation.id, url: url.href });
    }
  }

  if (error && !members) return <ErrorText testId="team-members-error">{error}</ErrorText>;
  if (!members) return showSkeleton ? <Skeleton data-test="team-members-loading" className="h-48 w-full" aria-label="Đang tải" /> : null;
  const sorted = [...members].sort((a, b) => ORDER[a.role] - ORDER[b.role] || a.displayName.localeCompare(b.displayName, 'vi'));

  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-hidden rounded-card border border-border bg-surface">
        {sorted.length === 0 ? (
          <EmptyState testId="team-members-empty" title="Chưa có thành viên." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thành viên</TableHead>
                <TableHead>Tên đăng nhập</TableHead>
                <TableHead>Vai trò</TableHead>
                <TableHead className="text-right">Việc đang mở</TableHead>
                <TableHead className="text-right">Quá hạn</TableHead>
                <TableHead>Ngày tham gia</TableHead>
                <TableHead>
                  <span className="sr-only">Thao tác</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((member) => (
                <TableRow data-test="team-members-row" data-id={member.userId} key={member.userId}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar user={{ id: member.userId, displayName: member.displayName, avatarUrl: member.avatarUrl }} />
                      <span className="font-medium">{member.displayName}</span>
                      {member.disabled && <span data-test="team-members-disabled" className="rounded-ui bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Đã khoá</span>}
                      {member.isMe && <span className="rounded-ui bg-highlight px-2 py-0.5 text-xs font-medium text-highlight-foreground">Bạn</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">@{member.username}</TableCell>
                  <TableCell>
                    {canManage && member.role !== 'owner' ? (
                      <OptionSelect
                        testId="team-members-role"
                        value={member.role as Exclude<Role, 'owner'>}
                        options={ROLE_OPTIONS}
                        label={`Vai trò của ${member.displayName}`}
                        onValueChange={(role) => changeRole(member, role)}
                        triggerClassName="w-36"
                      />
                    ) : (
                      <span className="text-sm">{ROLE_LABELS[member.role]}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{member.openTaskCount}</TableCell>
                  <TableCell className={cn('text-right tabular-nums', member.overdueCount > 0 && 'font-medium text-destructive')}>{member.overdueCount}</TableCell>
                  <TableCell>{formatJoined(member.joinedAt)}</TableCell>
                  <TableCell className="text-right">
                    {canManage && !member.isMe && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button data-test="team-members-menu" variant="ghost" size="icon" aria-label={`Tuỳ chọn của ${member.displayName}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {member.managed && member.role !== 'owner' && <>
                            <DropdownMenuItem data-test="team-members-reset-password" onSelect={() => { setNewPassword(''); setPasswordError(undefined); setPending({ member, action: 'password' }); }}>
                              <KeyRound aria-hidden="true" />
                              Đặt lại mật khẩu
                            </DropdownMenuItem>
                            <DropdownMenuItem data-test={member.disabled ? 'team-members-unlock' : 'team-members-lock'} onSelect={() => setPending({ member, action: member.disabled ? 'unlock' : 'lock' })}>
                              {member.disabled ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />}
                              {member.disabled ? 'Mở khoá' : 'Khoá tài khoản'}
                            </DropdownMenuItem>
                          </>}
                          <DropdownMenuItem data-test="team-members-transfer" onSelect={() => setPending({ member, action: 'transfer' })}>
                            <Crown aria-hidden="true" />
                            Chuyển quyền chủ nhóm
                          </DropdownMenuItem>
                          <DropdownMenuItem data-test="team-members-remove" onSelect={() => setPending({ member, action: 'remove' })}>
                            <Trash2 aria-hidden="true" />
                            Xoá khỏi nhóm
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {canInvite && invitations.length > 0 && (
        <section className="rounded-card border border-border bg-surface p-4">
          <h2 data-test="team-members-invitations" className="text-lg font-semibold">Lời mời đang chờ</h2>
          {invitations.some(invitation => 'signupToken' in invitation && invitation.signupToken) && (
            <p role="status" data-test="team-invite-link-notice" className="mt-2 text-sm text-muted-foreground">
              Gửi liên kết đăng ký cho người chưa có tài khoản để họ tạo tài khoản và tham gia nhóm.
            </p>
          )}
          <ul className="mt-2 divide-y divide-border">
            {invitations.map((invitation) => (
              <li data-test="team-members-invitation" data-id={invitation.id} key={invitation.id} className="flex flex-wrap items-center gap-2 py-2">
                {'invitee' in invitation ? <InviteIdentity username={invitation.invitee.username} user={invitation.invitee} />
                  : <InviteIdentity username={invitation.username} user={null} />}
                {'signupToken' in invitation && (invitation.signupToken ? (
                  <Button data-test="team-members-copy-invite" variant="outline" size="sm" onClick={() => void copyLink(invitation)}>
                    <Link2 aria-hidden="true" />
                    Sao chép liên kết đăng ký
                  </Button>
                ) : <span className="text-sm text-muted-foreground">Liên kết không còn hiệu lực</span>)}
                <Button data-test="team-members-revoke" variant="outline" size="sm" onClick={() => revoke(invitation)}>
                  <Ban aria-hidden="true" />
                  Thu hồi
                </Button>
                {fallbackLink?.id === invitation.id && <Input data-test="team-invite-copy-url" aria-label="Liên kết đăng ký để gửi cho người được mời"
                  readOnly value={fallbackLink.url} onFocus={event => event.target.select()} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 data-test="team-members-permissions" className="text-base font-semibold">Vai trò và quyền</h2>
        <div className="overflow-hidden rounded-card border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quyền</TableHead>
                {ROLES.map((role) => (
                  <TableHead key={role} className="text-center">
                    {ROLE_LABELS[role]}
                    <span className="block text-xs font-normal text-muted-foreground">{members.filter((member) => member.role === role).length} người</span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {PERMISSION_TABLE.map((row) => (
                <TableRow key={row.label}>
                  <TableCell className="whitespace-normal">{row.label}</TableCell>
                  {ROLES.map((role) => (
                    <TableCell key={role} className="text-center">
                      {row.allowed[role] ? (
                        <Check className="mx-auto size-5 text-success" role="img" aria-label="Có" />
                      ) : (
                        <X className="mx-auto size-5 text-muted-foreground" role="img" aria-label="Không" />
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <ConfirmDialog
        open={pending !== null}
        title={resetting ? `Đặt lại mật khẩu cho ${pending.member.displayName}?` : locking ? `Khoá tài khoản của ${pending.member.displayName}?` : unlocking ? `Mở khoá tài khoản của ${pending.member.displayName}?` : transferring ? 'Chuyển quyền chủ nhóm?' : `Xoá ${pending?.member.displayName ?? ''} khỏi nhóm?`}
        message={resetting ? 'Người này sẽ bị đăng xuất khỏi mọi thiết bị và phải dùng mật khẩu mới.' : locking ? 'Người này sẽ bị đăng xuất và không đăng nhập được cho đến khi bạn mở khoá.' : unlocking ? 'Người này sẽ đăng nhập lại được.' : transferring ? `${pending.member.displayName} sẽ trở thành Chủ nhóm. Bạn sẽ giữ vai trò Quản lý.` : 'Việc đang mở của người này sẽ chuyển về Chưa giao.'}
        confirmIcon={resetting ? <KeyRound aria-hidden="true" /> : locking ? <Lock aria-hidden="true" /> : unlocking ? <LockOpen aria-hidden="true" /> : transferring ? <Crown aria-hidden="true" /> : undefined}
        confirmLabel={resetting ? 'Đặt lại mật khẩu' : locking ? 'Khoá tài khoản' : unlocking ? 'Mở khoá' : transferring ? 'Chuyển quyền' : 'Xoá khỏi nhóm'}
        testPrefix={resetting ? 'team-reset-password' : locking || unlocking ? 'team-account-status' : transferring ? 'team-transfer' : 'confirm'}
        destructive={!transferring && !resetting && !unlocking}
        busy={busy}
        error={dialogError}
        onConfirm={confirm}
        onCancel={() => {
          setPending(null);
          setDialogError(undefined);
          setPasswordError(undefined);
        }}
      >
        {resetting && <PasswordField testId="team-reset-password-input" label="Mật khẩu mới" placeholder="Nhập mật khẩu mới" autoComplete="new-password"
          hint={<AuthFieldRules rules={PASSWORD_RULES} />} value={newPassword} readOnly={busy} error={passwordError}
          onChange={event => { setNewPassword(event.target.value); setPasswordError(undefined); }} />}
      </ConfirmDialog>
    </div>
  );
}
