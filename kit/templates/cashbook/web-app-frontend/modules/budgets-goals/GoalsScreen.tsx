import { useEffect, useState } from 'react';
import { MoreVertical, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { GOAL_ICONS, createGoalSchema, goalMoneySchema, updateGoalSchema } from 'backend/contract';
import type { GoalIcon } from 'backend/contract';
import type { WalletColor } from 'backend/contract';
import { ApiError } from '../../core/api/client';
import { contributeGoal, createGoal, deleteGoal, getGoalHistory, listGoals, updateGoal, withdrawGoal } from './goals-api';
import type { Goal, GoalHistoryItem, Wallet } from '../../core/api/cashbook-types';
import { listWallets } from '../wallet-ledger/index';
import AmountText from '../../core/components/AmountText';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import EmptyState from '../../core/components/EmptyState';
import ErrorText from '../../core/components/ErrorText';
import MoneyInput from '../../core/components/MoneyInput';
import ProgressRing from './ProgressRing';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import { Badge } from '../../core/components/ui/badge';
import { Button } from '../../core/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../core/components/ui/dropdown-menu';
import { Input } from '../../core/components/ui/input';
import { Label } from '../../core/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../core/components/ui/select';
import { WalletColorPicker } from '../wallet-ledger/index';
import { fieldErrors } from '../../core/helpers/form-errors';
import type { FormErrors } from '../../core/helpers/form-errors';
import ScreenHeader from '../../core/layouts/ScreenHeader';
import { GOAL_ICON_MAP } from './goal-icons';
import { cn } from '../../core/lib/utils';
import { useQuickAdd } from '../wallet-ledger/index';
import { formatMoney } from '../wallet-ledger/index';
import { addMonthsToDate, formatDateVi, todayVn } from '../wallet-ledger/index';

export default function GoalsScreen() {
  const { dataVersion, bumpVersion } = useQuickAdd();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [totals, setTotals] = useState({ saved: 0, target: 0, active: 0 });
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState<number | null>(null);
  const [rawTarget, setRawTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [color, setColor] = useState<WalletColor>('w1');
  const [icon, setIcon] = useState<GoalIcon>('piggy-bank');

  const [moneyGoal, setMoneyGoal] = useState<{ goal: Goal; mode: 'contribute' | 'withdraw' } | null>(null);
  const [moneyAmount, setMoneyAmount] = useState<number | null>(null);
  const [rawMoney, setRawMoney] = useState('');
  const [moneyWalletId, setMoneyWalletId] = useState<number | null>(null);
  const [moneyDate, setMoneyDate] = useState(todayVn());
  const [moneyNote, setMoneyNote] = useState('');

  const [detailGoal, setDetailGoal] = useState<Goal | null>(null);
  const [history, setHistory] = useState<GoalHistoryItem[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);

  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listGoals(), listWallets(false)]).then(
      ([gRes, wRes]) => {
        if (!active) return;
        setGoals(gRes.items);
        setTotals(gRes.totals);
        setWallets(wRes.items.filter((w) => !w.archived));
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
    setTargetAmount(null);
    setRawTarget('');
    setTargetDate('');
    setColor('w1');
    setIcon('piggy-bank');
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(g: Goal) {
    setEditing(g);
    setName(g.name);
    setTargetAmount(g.targetAmount);
    setRawTarget(String(g.targetAmount));
    setTargetDate(g.targetDate ?? '');
    setColor(g.color);
    setIcon(g.icon);
    setErrors({});
    setFormOpen(true);
  }

  function openMoney(g: Goal, mode: 'contribute' | 'withdraw') {
    setMoneyGoal({ goal: g, mode });
    setMoneyAmount(null);
    setRawMoney('');
    setMoneyWalletId(wallets[0]?.id ?? null);
    setMoneyDate(todayVn());
    setMoneyNote('');
    setErrors({});
  }

  function openDetail(g: Goal) {
    setDetailGoal(g);
    setHistory([]);
    getGoalHistory(g.id).then((res) => setHistory(res.items), () => {});
  }

  async function handleSaveGoal() {
    setErrors({});
    const amt = rawTarget.trim() ? (targetAmount ?? Number.NaN) : 0;
    const payload = {
      name,
      targetAmount: amt,
      targetDate: targetDate || null,
      color,
      icon,
    };
    const check = fieldErrors(editing ? updateGoalSchema : createGoalSchema, payload);
    if (!check.success) {
      setErrors(check.errors);
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateGoal(editing.id, check.data);
        toast.success('Đã lưu thay đổi.');
      } else {
        await createGoal(check.data as Parameters<typeof createGoal>[0]);
        toast.success('Đã thêm mục tiêu.');
      }
      bumpVersion();
      setFormOpen(false);
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Không lưu được mục tiêu.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMoney() {
    if (!moneyGoal) return;
    setErrors({});
    const amt = rawMoney.trim() ? (moneyAmount ?? Number.NaN) : 0;
    const payload = {
      amount: amt,
      walletId: moneyWalletId ?? 0,
      date: moneyDate,
      note: moneyNote,
    };
    const check = fieldErrors(goalMoneySchema, payload);
    if (!check.success) {
      setErrors(check.errors);
      return;
    }

    setBusy(true);
    try {
      if (moneyGoal.mode === 'contribute') {
        const res = await contributeGoal(moneyGoal.goal.id, check.data);
        toast.success(`Đã góp ${formatMoney(check.data.amount)}.`);
        if (res.justAchieved) {
          toast.success(`Chúc mừng, bạn đã đạt mục tiêu ${moneyGoal.goal.name}.`);
        }
      } else {
        await withdrawGoal(moneyGoal.goal.id, check.data);
        toast.success(`Đã rút ${formatMoney(check.data.amount)}.`);
      }
      bumpVersion();
      setMoneyGoal(null);
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Không thực hiện được.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleArchive(g: Goal) {
    try {
      await updateGoal(g.id, { archived: !g.archived });
      toast.success(g.archived ? 'Đã khôi phục mục tiêu.' : 'Đã lưu trữ mục tiêu.');
      bumpVersion();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không cập nhật được.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteGoal(deleteTarget.id);
      toast.success('Đã xoá mục tiêu.');
      bumpVersion();
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được.');
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  }

  const activeGoals = goals.filter((g) => !g.archived);
  const archivedGoals = goals.filter((g) => g.archived);
  const selectedSourceWallet = wallets.find((w) => w.id === moneyWalletId);
  const willOverdraft =
    moneyGoal?.mode === 'contribute' &&
    selectedSourceWallet &&
    moneyAmount !== null &&
    moneyAmount > selectedSourceWallet.balance;

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Mục tiêu tiết kiệm"
        secondaryQuickAdd
        actions={
          <Button type="button" data-test="goal-add" onClick={openAdd} className="h-12 gap-2 rounded-pill px-5">
            <Plus className="size-4" />
            Thêm mục tiêu
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-card bg-card p-5 shadow-card">
          <p className="text-[13px] text-muted-foreground">Đã để dành</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-foreground">{formatMoney(totals.saved)}</p>
        </div>
        <div className="rounded-card bg-card p-5 shadow-card">
          <p className="text-[13px] text-muted-foreground">Tổng cần</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-foreground">{formatMoney(totals.target)}</p>
        </div>
        <div className="rounded-card bg-card p-5 shadow-card">
          <p className="text-[13px] text-muted-foreground">Đang thực hiện</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-foreground">{totals.active} mục tiêu</p>
        </div>
      </div>

      {activeGoals.length === 0 ? (
        <EmptyState
          testId="goals-empty"
          title="Chưa có mục tiêu nào"
          hint="Đặt một mục tiêu để biết mỗi tháng cần để dành bao nhiêu."
          action={<Button data-test="goals-them-muc-tieu" type="button" onClick={openAdd}>Thêm mục tiêu</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {activeGoals.map((g) => (
            <div key={g.id} data-test="goal-card" data-id={g.id} className="flex flex-col justify-between gap-4 rounded-card bg-card p-6 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-4">
                  <ProgressRing percent={g.percent} color={g.color} ariaLabel={`${g.name}: ${g.percent}%`} />
                  <div className="min-w-0">
                    <button data-test="goals-open-detail" type="button" onClick={() => openDetail(g)} className="text-left text-base font-semibold text-foreground hover:underline">
                      {g.name}
                    </button>
                    <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
                      {formatMoney(g.saved)} / {formatMoney(g.targetAmount)}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {g.status === 'achieved' && <Badge className="bg-success text-on-primary">Đã đạt</Badge>}
                      {g.status === 'overdue' && <Badge variant="destructive">Quá hạn</Badge>}
                      {g.targetDate && <span className="text-xs text-muted-foreground">Đến {formatDateVi(g.targetDate)}</span>}
                    </div>
                  </div>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button data-test="goals-thao-tac" type="button" variant="ghost" size="icon" aria-label="Thao tác" className="size-8">
                      <MoreVertical className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openMoney(g, 'withdraw')}>Rút tiền</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openEdit(g)}>Sửa</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => void handleArchive(g)}>Lưu trữ</DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(g)}>Xoá</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground">
                  {g.status === 'achieved'
                    ? 'Đã hoàn thành mục tiêu'
                    : g.status === 'overdue'
                      ? `Còn thiếu ${formatMoney(g.remaining)}`
                      : g.monthlyNeeded
                        ? `Cần góp ${formatMoney(g.monthlyNeeded)} mỗi tháng`
                        : `Còn thiếu ${formatMoney(g.remaining)}`}
                </p>
                <Button data-test="goals-gop-tien" type="button" size="sm" onClick={() => openMoney(g, 'contribute')} className="rounded-pill">
                  Góp tiền
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {archivedGoals.length > 0 && (
        <div>
          <Button data-test="goals-set-show-archived" type="button" variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? 'Ẩn' : 'Hiện'} đã lưu trữ ({archivedGoals.length})
          </Button>
          {showArchived && (
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 opacity-70">
              {archivedGoals.map((g) => (
                <div key={g.id} className="flex items-center justify-between rounded-card bg-card p-4 shadow-card">
                  <div>
                    <p className="font-semibold">{g.name}</p>
                    <p className="text-xs text-muted-foreground">{formatMoney(g.targetAmount)}</p>
                  </div>
                  <Button data-test="goals-khoi-phuc" type="button" variant="outline" size="sm" onClick={() => void handleArchive(g)}>
                    Khôi phục
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <RightSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? 'Sửa mục tiêu' : 'Thêm mục tiêu'}
        testId="goal-sheet"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button data-test="goals-huy-2" type="button" variant="outline" onClick={() => setFormOpen(false)}>Huỷ</Button>
            <Button type="button" data-test="goal-save" busy={busy} busyLabel="Đang lưu…" onClick={() => void handleSaveGoal()}>
              Lưu
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <TextField
            id="goal-name"
            testId="goal-name"
            label="Tên mục tiêu"
            placeholder="Ví dụ: Mua xe máy"
            value={name}
            error={errors.name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((err) => ({ ...err, name: undefined }));
            }}
          />

          <MoneyInput
            testId="goal-target"
            label="Số tiền cần"
            value={targetAmount}
            error={errors.targetAmount}
            onChange={(val, raw) => {
              setTargetAmount(val);
              setRawTarget(raw);
              setErrors((err) => ({ ...err, targetAmount: undefined }));
            }}
          />

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="goal-date">Hạn (tuỳ chọn)</Label>
              <div className="flex gap-1">
                {[3, 6, 12].map((m) => (
                  <Button data-test="goals-set-target-date"
                    key={m}
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 rounded-pill px-2 text-xs"
                    onClick={() => setTargetDate(addMonthsToDate(todayVn(), m))}
                  >
                    +{m === 12 ? '1 năm' : `${m} tháng`}
                  </Button>
                ))}
              </div>
            </div>
            <Input id="goal-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            {errors.targetDate && <ErrorText>{errors.targetDate}</ErrorText>}
          </div>

          <div className="flex flex-col gap-2">
            <Label>Màu sắc</Label>
            <WalletColorPicker value={color} onChange={setColor} />
          </div>

          <div className="flex flex-col gap-2">
            <Label>Biểu tượng</Label>
            <div className="grid grid-cols-6 gap-2">
              {GOAL_ICONS.map((ic) => {
                const IconComp = GOAL_ICON_MAP[ic];
                return (
                  <button data-test="goals-icon-option"
                    key={ic}
                    type="button"
                    aria-label={ic}
                    aria-pressed={icon === ic}
                    onClick={() => setIcon(ic)}
                    className={cn(
                      'grid size-10 place-items-center rounded-ui border transition-colors',
                      icon === ic ? 'border-ring bg-hover text-foreground' : 'border-transparent hover:bg-hover text-muted-foreground',
                    )}
                  >
                    <IconComp className="size-5" />
                  </button>
                );
              })}
            </div>
          </div>

          {errors.form && <ErrorText>{errors.form}</ErrorText>}
        </div>
      </RightSheet>

      <RightSheet
        open={Boolean(moneyGoal)}
        onOpenChange={(o) => !o && setMoneyGoal(null)}
        title={moneyGoal ? (moneyGoal.mode === 'contribute' ? `Góp vào ${moneyGoal.goal.name}` : `Rút từ ${moneyGoal.goal.name}`) : ''}
        testId="goal-money-sheet"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button data-test="goals-huy" type="button" variant="outline" onClick={() => setMoneyGoal(null)}>Huỷ</Button>
            <Button type="button" data-test="goal-money-save" busy={busy} busyLabel="Đang lưu…" onClick={() => void handleSaveMoney()}>
              Lưu
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <MoneyInput
            testId="goal-money-amount"
            label="Số tiền"
            size="lg"
            value={moneyAmount}
            error={errors.amount}
            onChange={(val, raw) => {
              setMoneyAmount(val);
              setRawMoney(raw);
              setErrors((err) => ({ ...err, amount: undefined }));
            }}
          />

          <div className="flex flex-col gap-1.5">
            <Label>{moneyGoal?.mode === 'contribute' ? 'Từ ví' : 'Về ví'}</Label>
            <Select value={moneyWalletId ? String(moneyWalletId) : ''} onValueChange={(v) => setMoneyWalletId(Number(v))}>
              <SelectTrigger aria-label="Ví"><SelectValue placeholder="Chọn ví" /></SelectTrigger>
              <SelectContent>
                {wallets.map((w) => (
                  <SelectItem key={w.id} value={String(w.id)}>{w.name} ({formatMoney(w.balance)})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {willOverdraft && selectedSourceWallet && (
              <p className="text-xs font-medium text-highlight">Số dư {selectedSourceWallet.name} sẽ âm.</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="gm-date">Ngày</Label>
            <Input id="gm-date" type="date" value={moneyDate} onChange={(e) => setMoneyDate(e.target.value)} />
          </div>

          <TextField
            id="gm-note"
            label="Ghi chú"
            value={moneyNote}
            onChange={(e) => setMoneyNote(e.target.value)}
          />

          {errors.form && <ErrorText>{errors.form}</ErrorText>}
        </div>
      </RightSheet>

      <RightSheet
        open={Boolean(detailGoal)}
        onOpenChange={(o) => !o && setDetailGoal(null)}
        title={detailGoal?.name ?? ''}
        testId="goal-detail-sheet"
      >
        {detailGoal && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-4">
              <ProgressRing percent={detailGoal.percent} color={detailGoal.color} ariaLabel={detailGoal.name} />
              <div>
                <p className="text-lg font-semibold tabular-nums">{formatMoney(detailGoal.saved)} / {formatMoney(detailGoal.targetAmount)}</p>
                {detailGoal.targetDate && <p className="text-sm text-muted-foreground">Hạn: {formatDateVi(detailGoal.targetDate)}</p>}
              </div>
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold">Lịch sử góp / rút</h3>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có giao dịch góp hoặc rút nào.</p>
              ) : (
                <div className="divide-y divide-border">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium">{h.direction === 'in' ? 'Góp từ' : 'Rút về'} {h.wallet.name}</p>
                        <p className="text-xs text-muted-foreground">{formatDateVi(h.date)}</p>
                      </div>
                      <AmountText value={h.amount} signed tone={h.direction === 'in' ? 'income' : 'expense'} className="font-semibold" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </RightSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        title="Xoá mục tiêu này?"
        message={`Bạn chắc chắn muốn xoá mục tiêu "${deleteTarget?.name ?? ''}"?`}
        confirmLabel="Xoá"
        destructive
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
