import { useEffect, useState } from 'react';
import { MoreVertical, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { createWalletSchema, updateWalletSchema } from 'backend/contract';
import type { WalletColor, WalletKind } from 'backend/contract';
import { ApiError } from '../../core/api/client';
import type { Wallet } from '../../core/api/cashbook-types';
import { createWallet, deleteWallet, listWallets, updateWallet } from './wallets-api';
import AmountText from '../../core/components/AmountText';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import ErrorText from '../../core/components/ErrorText';
import MoneyInput from '../../core/components/MoneyInput';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import DonutChartCard from '../../core/components/charts/DonutChartCard';
import { Button } from '../../core/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../core/components/ui/dropdown-menu';
import { Label } from '../../core/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../core/components/ui/select';
import WalletCard from './WalletCard';
import WalletCardRow from './WalletCardRow';
import WalletColorPicker from './WalletColorPicker';
import WalletThumb from './WalletThumb';
import { fieldErrors } from '../../core/helpers/form-errors';
import type { FormErrors } from '../../core/helpers/form-errors';
import ScreenHeader from '../../core/layouts/ScreenHeader';
import { WALLET_HEX_VAR, WALLET_KIND_LABEL } from './wallet-style';
import { useQuickAdd } from './QuickAddProvider';
import { navigate } from '../../core/router';

export default function WalletsScreen() {
  const { dataVersion, bumpVersion } = useQuickAdd();
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [goalsBalance, setGoalsBalance] = useState(0);
  const [sortBy, setSortBy] = useState<'default' | 'balance' | 'name'>('default');
  const [showArchived, setShowArchived] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Wallet | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'cash' | 'bank' | 'ewallet' | 'other'>('bank');
  const [openingBalance, setOpeningBalance] = useState<number | null>(0);
  const [rawOpening, setRawOpening] = useState('0');
  const [color, setColor] = useState<WalletColor>('w1');
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Wallet | null>(null);

  useEffect(() => {
    let active = true;
    listWallets(false).then(
      (res) => {
        if (!active) return;
        setWallets(res.items);
        setTotalBalance(res.totalBalance);
        setGoalsBalance(res.goalsBalance);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [dataVersion]);

  function openAdd() {
    setEditing(null);
    setName('');
    setKind('bank');
    setOpeningBalance(0);
    setRawOpening('0');
    setColor('w1');
    setErrors({});
    setSheetOpen(true);
  }

  function openEdit(w: Wallet) {
    setEditing(w);
    setName(w.name);
    setKind((w.kind === 'goal' ? 'other' : w.kind) as 'cash' | 'bank' | 'ewallet' | 'other');
    setOpeningBalance(w.openingBalance);
    setRawOpening(String(w.openingBalance));
    setColor(w.color);
    setErrors({});
    setSheetOpen(true);
  }

  async function handleSave() {
    setErrors({});
    const ob = rawOpening.trim() ? (openingBalance ?? Number.NaN) : 0;
    const payload = { name, kind, openingBalance: ob, color };
    const check = fieldErrors(editing ? updateWalletSchema : createWalletSchema, payload);
    if (!check.success) {
      setErrors(check.errors);
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateWallet(editing.id, check.data);
        toast.success('Đã lưu thay đổi.');
      } else {
        await createWallet(check.data as { name: string; kind: 'cash' | 'bank' | 'ewallet' | 'other'; openingBalance: number; color: WalletColor });
        toast.success('Đã thêm ví.');
      }
      bumpVersion();
      setSheetOpen(false);
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Không lưu được ví.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleArchive(w: Wallet) {
    try {
      await updateWallet(w.id, { archived: !w.archived });
      toast.success(w.archived ? 'Đã hiện lại ví.' : 'Đã ẩn ví.');
      bumpVersion();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không cập nhật được.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteWallet(deleteTarget.id);
      toast.success('Đã xoá ví.');
      bumpVersion();
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được ví.');
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  }

  const activeWallets = wallets.filter((w) => !w.archived);
  const archivedWallets = wallets.filter((w) => w.archived);
  const sortedActive = [...activeWallets].sort((a, b) => {
    if (sortBy === 'balance') return b.balance - a.balance;
    if (sortBy === 'name') return a.name.localeCompare(b.name, 'vi');
    return 0;
  });

  const positiveSum = activeWallets.filter((w) => w.balance > 0).reduce((s, w) => s + w.balance, 0);
  const largestWallet = [...activeWallets].sort((a, b) => b.balance - a.balance)[0];
  const largestPct = positiveSum > 0 && largestWallet ? Math.round((Math.max(0, largestWallet.balance) * 100) / positiveSum) : 0;

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Ví"
        secondaryQuickAdd
        actions={
          <Button
            type="button"
            data-test="wallet-add"
            onClick={openAdd}
            className="h-12 gap-2 rounded-pill px-5"
          >
            <Plus className="size-4" />
            Thêm ví
          </Button>
        }
      />

      <WalletCardRow wallets={activeWallets} totalBalance={totalBalance} goalsBalance={goalsBalance} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-card bg-card p-6 shadow-card lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Danh sách ví</h2>
              <p className="text-[13px] text-muted-foreground">{activeWallets.length} ví đang dùng</p>
            </div>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as 'default' | 'balance' | 'name')}>
              <SelectTrigger className="w-40 rounded-pill bg-hover border-0" aria-label="Sắp xếp ví">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Mặc định</SelectItem>
                <SelectItem value="balance">Số dư cao nhất</SelectItem>
                <SelectItem value="name">Tên theo chữ cái</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="divide-y divide-border">
            {sortedActive.map((w) => (
              <div
                key={w.id}
                data-test="wallet-row"
                data-id={w.id}
                className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <WalletThumb color={w.color} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{w.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {WALLET_KIND_LABEL[w.kind as WalletKind]} · {w.monthTransactionCount} giao dịch tháng này
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <AmountText value={w.balance} className="text-sm font-semibold" />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button data-test="wallets-thao-tac" type="button" variant="ghost" size="icon" aria-label="Thao tác" className="size-9">
                        <MoreVertical className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => navigate('/transactions', { wallet: String(w.id) })}>
                        Xem giao dịch
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => openEdit(w)}>Sửa</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => void handleToggleArchive(w)}>Ẩn ví</DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(w)}>
                        Xoá
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>

          {archivedWallets.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <Button data-test="wallets-set-show-archived" type="button" variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
                {showArchived ? 'Ẩn' : 'Hiện'} ví đã ẩn ({archivedWallets.length})
              </Button>
              {showArchived && (
                <div className="mt-2 divide-y divide-border opacity-70">
                  {archivedWallets.map((w) => (
                    <div key={w.id} className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-3">
                        <WalletThumb color={w.color} />
                        <span className="text-sm font-medium">{w.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <AmountText value={w.balance} className="text-sm" />
                        <Button data-test="wallets-hien-lai" type="button" variant="outline" size="sm" onClick={() => void handleToggleArchive(w)}>
                          Hiện lại
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DonutChartCard
          title="Tỷ trọng số dư"
          subtitle="Theo từng ví đang dùng"
          slices={activeWallets.map((w) => ({
            key: w.id,
            name: w.name,
            value: Math.max(0, w.balance),
            color: WALLET_HEX_VAR[w.color],
          }))}
          centerPrimary={`${largestPct}%`}
          centerSecondary={largestWallet?.name ?? ''}
        />
      </div>

      <RightSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editing ? 'Sửa ví' : 'Thêm ví'}
        testId="wallet-sheet"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button data-test="wallets-huy" type="button" variant="outline" onClick={() => setSheetOpen(false)}>
              Huỷ
            </Button>
            <Button type="button" data-test="wallet-save" busy={busy} busyLabel="Đang lưu…" onClick={() => void handleSave()}>
              Lưu
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <WalletCard
            name={name || 'Tên ví'}
            kind={kind}
            color={color}
            balance={openingBalance ?? 0}
            compact
          />

          <TextField
            id="wallet-name"
            testId="wallet-name"
            label="Tên ví"
            placeholder="Ví dụ: Vietcombank"
            value={name}
            error={errors.name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((err) => ({ ...err, name: undefined }));
            }}
          />

          <div className="flex flex-col gap-1.5">
            <Label>Loại ví</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as 'cash' | 'bank' | 'ewallet' | 'other')}>
              <SelectTrigger data-test="wallet-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Tiền mặt</SelectItem>
                <SelectItem value="bank">Ngân hàng</SelectItem>
                <SelectItem value="ewallet">Ví điện tử</SelectItem>
                <SelectItem value="other">Khác</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <MoneyInput
            testId="wallet-opening"
            label="Số dư ban đầu"
            allowNegative
            value={openingBalance}
            error={errors.openingBalance}
            onChange={(val, raw) => {
              setOpeningBalance(val);
              setRawOpening(raw);
              setErrors((err) => ({ ...err, openingBalance: undefined }));
            }}
          />

          <div className="flex flex-col gap-2">
            <Label>Màu thẻ</Label>
            <WalletColorPicker value={color} onChange={setColor} />
          </div>

          {errors.form && <ErrorText>{errors.form}</ErrorText>}
        </div>
      </RightSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        title="Xoá ví này?"
        message={`Bạn chắc chắn muốn xoá ví "${deleteTarget?.name ?? ''}"?`}
        confirmLabel="Xoá"
        destructive
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
