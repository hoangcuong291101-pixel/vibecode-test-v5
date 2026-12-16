import { useCallback, useEffect, useState } from 'react';
import { Copy, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { PERMISSION_ROWS, roleLabel } from '../../core/workspace/roles';
import {
  listMembers,
  removeMember,
  updateWorkspace,
} from '../../core/api/workspaces';
import type { Member } from '../../core/api/types';
import { getShopSettings, updateShopSettings } from '../sales-pos/index';
import { ApiError } from '../../core/api/client';
import { updateWorkspaceSchema } from 'backend/contract';
import { updateShopSettingsSchema } from 'backend/contract';
import { fieldErrors } from '../../core/helpers/form-errors';
import { formatDateVn } from '../../core/utils/format';
import { useRoute, navigate } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import { Label } from '../../core/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';
import LetterAvatar from '../../core/components/LetterAvatar';
import { StatusPill } from '../product-catalog/index';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import { formatInviteCode } from 'backend/contract';
import { CreateAccountSheet, DisabledBadge, ManagedAccountActions } from './ManagedAccounts';
import { getOpenInvite, renewOpenInvite } from './invite-codes-api';

export default function SettingsScreen() {
  const { current, reload } = useWorkspace();
  const { query } = useRoute();
  const tabParam = query.get('tab');
  const activeTab = tabParam === 'members' || tabParam === 'permissions' ? tabParam : 'shop';

  const isOwner = current?.role === 'owner';
  const wsId = current?.id;

  const [shopName, setShopName] = useState(current?.name ?? '');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [receiptFooter, setReceiptFooter] = useState('Cảm ơn quý khách, hẹn gặp lại.');
  const [receiptSize, setReceiptSize] = useState<'a5' | 'k80'>('k80');
  const [shopErrors, setShopErrors] = useState<Record<string, string>>({});
  const [savingShop, setSavingShop] = useState(false);
  const [shopLoaded, setShopLoaded] = useState(false);

  const [members, setMembers] = useState<Member[]>([]);
  const [inviteCode, setInviteCode] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<Member | null>(null);
  const [confirmRenew, setConfirmRenew] = useState(false);

  const loadShop = useCallback(async () => {
    if (!wsId) return;
    setShopName(current?.name ?? '');
    try {
      const s = await getShopSettings(wsId);
      setAddress(s.address);
      setPhone(s.phone);
      setReceiptFooter(s.receiptFooter);
      setReceiptSize(s.receiptSize);
      setShopLoaded(true);
    } catch {
      setShopLoaded(true);
    }
  }, [wsId, current?.name]);

  const loadMembers = useCallback(async () => {
    if (!wsId) return;
    try {
      const list = await listMembers(wsId);
      setMembers(list);
      if (isOwner) {
        const inv = await getOpenInvite(wsId);
        setInviteCode(inv.code);
      }
    } catch {
      // ignore
    }
  }, [wsId, isOwner]);

  useEffect(() => {
    void loadShop();
    void loadMembers();
  }, [loadShop, loadMembers]);

  if (!current || !wsId) return null;

  async function handleSaveShop(e: React.FormEvent) {
    e.preventDefault();
    if (!wsId || !isOwner) return;
    const nameRes = fieldErrors(updateWorkspaceSchema, { name: shopName });
    const settingsRes = fieldErrors(updateShopSettingsSchema, {
      address,
      phone,
      receiptFooter,
      receiptSize,
    });
    const merged: Record<string, string> = {
      ...(!nameRes.success ? (nameRes.errors as Record<string, string>) : {}),
      ...(!settingsRes.success ? (settingsRes.errors as Record<string, string>) : {}),
    };
    if (Object.keys(merged).length > 0) {
      setShopErrors(merged);
      return;
    }
    setSavingShop(true);
    try {
      if (shopName.trim() !== current?.name) {
        await updateWorkspace(wsId, { name: shopName.trim() });
        await reload();
      }
      await updateShopSettings(wsId, { address, phone, receiptFooter, receiptSize });
      setShopErrors({});
      toast.success('Đã lưu thay đổi.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không lưu được cài đặt.');
    } finally {
      setSavingShop(false);
    }
  }

  async function handleRenewCode() {
    if (!wsId) return;
    try {
      const res = await renewOpenInvite(wsId);
      setInviteCode(res.code);
      setConfirmRenew(false);
      toast.success('Đã tạo mã mời mới.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không tạo được mã mới.');
    }
  }


  async function handleRemoveMember() {
    if (!wsId || !confirmRemove) return;
    try {
      await removeMember(wsId, confirmRemove.userId);
      setConfirmRemove(null);
      await loadMembers();
      toast.success('Đã xoá thành viên.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được thành viên.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Cài đặt" subtitle="Thông tin cửa hàng, mẫu phiếu in, thành viên và phân quyền." />

      <Tabs
        value={activeTab}
        onValueChange={(v) => navigate(`/settings?tab=${v}`)}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger data-test="settings-tab-shop" value="shop">
            Cửa hàng
          </TabsTrigger>
          <TabsTrigger data-test="settings-tab-members" value="members">
            Thành viên
          </TabsTrigger>
          <TabsTrigger data-test="settings-tab-permissions" value="permissions">
            Phân quyền
          </TabsTrigger>
        </TabsList>

        <TabsContent value="shop">
          {!shopLoaded ? (
            <p className="py-8 text-sm text-muted-foreground">Đang tải…</p>
          ) : (
          <form
            noValidate
            data-test="settings-shop-form"
            onSubmit={handleSaveShop}
            className="max-w-2xl space-y-6 rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-[var(--shadow-card)]"
          >
            <TextField
              id="settings-shop-name"
              label="Tên cửa hàng"
              required
              disabled={!isOwner}
              value={shopName}
              onChange={(e) => {
                setShopName(e.target.value);
                setShopErrors((p) => ({ ...p, name: '' }));
              }}
              error={shopErrors.name}
              testId="settings-shop-name"
            />

            <div className="border-t border-border pt-5">
              <h2 className="text-base font-semibold text-foreground">Thông tin phiếu in</h2>
              <p className="mt-1 text-sm text-muted-foreground">Hiển thị trên đầu và chân phiếu bán hàng A5 / K80.</p>

              <div className="mt-4 space-y-4">
                <TextField
                  id="settings-shop-address"
                  label="Địa chỉ"
                  disabled={!isOwner}
                  placeholder="12 Lê Lợi, phường Bến Thành, TP.HCM"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setShopErrors((p) => ({ ...p, address: '' }));
                  }}
                  error={shopErrors.address}
                  testId="settings-shop-address"
                />
                <TextField
                  id="settings-shop-phone"
                  label="Điện thoại"
                  disabled={!isOwner}
                  placeholder="0283 822 1234"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setShopErrors((p) => ({ ...p, phone: '' }));
                  }}
                  error={shopErrors.phone}
                  testId="settings-shop-phone"
                />

                <div className="space-y-1.5">
                  <Label htmlFor="settings-shop-footer">Chân phiếu (tối đa 3 dòng)</Label>
                  <textarea
                    id="settings-shop-footer"
                    data-test="settings-shop-footer"
                    rows={3}
                    disabled={!isOwner}
                    value={receiptFooter}
                    onChange={(e) => {
                      setReceiptFooter(e.target.value);
                      setShopErrors((p) => ({ ...p, receiptFooter: '' }));
                    }}
                    className="w-full rounded-[var(--radius-ui)] border border-input bg-field px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] disabled:opacity-60"
                  />
                  {shopErrors.receiptFooter && (
                    <p data-test="settings-shop-footer-error" className="text-sm text-danger">
                      {shopErrors.receiptFooter}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Khổ in mặc định</Label>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      data-test="settings-shop-size-k80"
                      disabled={!isOwner}
                      onClick={() => setReceiptSize('k80')}
                      className={`rounded-[var(--radius-ui)] border px-4 py-2 text-sm font-medium transition-colors ${
                        receiptSize === 'k80'
                          ? 'border-[var(--primary-bg)] bg-[var(--color-primary-soft)] text-primary'
                          : 'border-border bg-field text-foreground'
                      }`}
                    >
                      Khổ K80 (80 mm)
                    </button>
                    <button
                      type="button"
                      data-test="settings-shop-size-a5"
                      disabled={!isOwner}
                      onClick={() => setReceiptSize('a5')}
                      className={`rounded-[var(--radius-ui)] border px-4 py-2 text-sm font-medium transition-colors ${
                        receiptSize === 'a5'
                          ? 'border-[var(--primary-bg)] bg-[var(--color-primary-soft)] text-primary'
                          : 'border-border bg-field text-foreground'
                      }`}
                    >
                      Khổ A5
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {isOwner && (
              <div className="flex justify-end">
                <Button data-test="settings-shop-save" type="submit" disabled={savingShop}>
                  {savingShop ? 'Đang lưu…' : 'Lưu thay đổi'}
                </Button>
              </div>
            )}
          </form>
          )}
        </TabsContent>

        <TabsContent value="members" className="space-y-6">
          {isOwner && (
            <div className="rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-[var(--shadow-card)]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">Mời nhân viên</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Gửi mã mời dưới đây cho nhân viên để họ tham gia cửa hàng với vai trò Nhân viên.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    data-test="settings-invite-code"
                    className="rounded-[var(--radius-ui)] border border-border bg-background px-4 py-2 font-mono text-lg font-semibold tracking-wider tabular-nums"
                  >
                    {formatInviteCode(inviteCode) || '—'}
                  </span>
                  <Button
                    data-test="settings-invite-copy"
                    type="button"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard?.writeText(formatInviteCode(inviteCode));
                      toast.success('Đã sao chép.');
                    }}
                  >
                    <Copy className="mr-1.5 size-4" aria-hidden="true" />
                    Sao chép mã
                  </Button>
                  <Button data-test="settings-invite-renew" type="button" variant="outline" onClick={() => setConfirmRenew(true)}>
                    <RefreshCw className="mr-1.5 size-4" aria-hidden="true" />
                    Tạo mã mới
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Danh sách thành viên ({members.length})</h2>
              {isOwner && (
                <Button data-test="settings-create-account" type="button" variant="outline" onClick={() => setAccountOpen(true)}>
                  <UserPlus className="mr-1.5 size-4" aria-hidden="true" />
                  Tạo tài khoản
                </Button>
              )}
            </div>
            <Table>
              <TableHeader>
                <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                  <TableHead>Thành viên</TableHead>
                  <TableHead>Tên đăng nhập</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Ngày tham gia</TableHead>
                  {isOwner && <TableHead className="text-right">Thao tác</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => (
                  <TableRow key={m.userId} data-test="settings-member-row">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <LetterAvatar name={m.displayName} seed={m.userId} size="sm" round />
                        <span className="font-medium">{m.displayName}</span>
                        {m.isMe && <StatusPill tone="primary">Bạn</StatusPill>}
                        <DisabledBadge member={m} />
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">@{m.username}</TableCell>
                    <TableCell>
                      <StatusPill tone={m.role === 'owner' ? 'primary' : 'muted'}>
                        {roleLabel(m.role)}
                      </StatusPill>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDateVn(m.joinedAt)}</TableCell>
                    {isOwner && (
                      <TableCell className="text-right">
                        {wsId && <ManagedAccountActions workspaceId={wsId} member={m} onDone={() => void loadMembers()} />}
                        {m.role !== 'owner' && (
                          <Button data-test="settings-screen-action-2"
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-danger"
                            onClick={() => setConfirmRemove(m)}
                          >
                            <Trash2 className="mr-1 size-4" aria-hidden="true" />
                            Xoá
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="permissions">
          <div
            data-test="settings-permissions-table"
            className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]"
          >
            <h2 className="mb-3 text-lg font-semibold">Bảng phân quyền theo vai trò</h2>
            <Table>
              <TableHeader>
                <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                  <TableHead>Thao tác</TableHead>
                  <TableHead>Chủ cửa hàng</TableHead>
                  <TableHead>Nhân viên</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {PERMISSION_ROWS.map((row) => (
                  <TableRow key={row.label}>
                    <TableCell className="font-medium">{row.label}</TableCell>
                    <TableCell>
                      <StatusPill tone="success">{row.owner}</StatusPill>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone={row.member === 'Không' ? 'muted' : 'primary'}>{row.member}</StatusPill>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {wsId && (
        <CreateAccountSheet open={accountOpen} onOpenChange={setAccountOpen} workspaceId={wsId} roles={[{ value: 'member', label: 'Nhân viên' }]} onDone={() => void loadMembers()} />
      )}

      <ConfirmDialog
        open={confirmRenew}
        title="Tạo mã mời mới?"
        message="Mã cũ sẽ không dùng được nữa."
        confirmLabel="Tạo mã mới"
        onCancel={() => setConfirmRenew(false)}
        onConfirm={handleRenewCode}
      />

      <ConfirmDialog
        open={!!confirmRemove}
        title={`Xoá ${confirmRemove?.displayName ?? ''} khỏi cửa hàng?`}
        message="Người này sẽ không còn truy cập được dữ liệu cửa hàng."
        confirmLabel="Xoá thành viên"
        destructive
        onCancel={() => setConfirmRemove(null)}
        onConfirm={handleRemoveMember}
      />
    </div>
  );
}
