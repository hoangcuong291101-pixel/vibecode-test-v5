import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { RecurrenceFrequency } from 'backend/contract';
import { createRecurringSchema, updateRecurringSchema } from 'backend/contract';
import { createTransactionSchema, updateTransactionSchema } from 'backend/contract';
import { listCategories } from './categories-api';
import { ApiError } from '../../core/api/client';
import { createRecurring, deleteRecurring, updateRecurring } from './recurring-api';
import { createTransaction, deleteTransaction, updateTransaction } from './transactions-api';
import type { Category, RecurringRule, Transaction, Wallet } from '../../core/api/cashbook-types';
import { listWallets } from './wallets-api';
import CategoryGrid from './CategoryGrid';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import ErrorText from '../../core/components/ErrorText';
import MoneyInput from '../../core/components/MoneyInput';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import { Label } from '../../core/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '../../core/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import { fieldErrors } from '../../core/helpers/form-errors';
import type { FormErrors } from '../../core/helpers/form-errors';
import { todayVn, yesterdayVn } from './period';
import { recurrenceHint } from './recurrence-text';
import type { QuickAddPreset } from './QuickAddProvider';

type SheetMode =
  | { open: true; mode: 'create-tx'; preset?: QuickAddPreset }
  | { open: true; mode: 'edit-tx'; tx: Transaction }
  | { open: true; mode: 'create-recurring' }
  | { open: true; mode: 'edit-recurring'; rule: RecurringRule };

type Props = {
  state: SheetMode;
  onClose: () => void;
  onSaved: () => void;
};

export default function TransactionSheet({ state, onClose, onSaved }: Props) {
  const isRecurringMode = state.mode === 'create-recurring' || state.mode === 'edit-recurring';
  const isEdit = state.mode === 'edit-tx' || state.mode === 'edit-recurring';

  const initialType =
    state.mode === 'edit-tx'
      ? (state.tx.type as 'income' | 'expense' | 'transfer')
      : state.mode === 'edit-recurring'
        ? state.rule.type
        : state.mode === 'create-tx' && state.preset?.type
          ? state.preset.type
          : 'expense';

  const [type, setType] = useState<'income' | 'expense' | 'transfer'>(initialType);
  const [amount, setAmount] = useState<number | null>(
    state.mode === 'edit-tx'
      ? state.tx.amount
      : state.mode === 'edit-recurring'
        ? state.rule.amount
        : null,
  );
  const [rawAmount, setRawAmount] = useState<string>(
    state.mode === 'edit-tx'
      ? String(state.tx.amount)
      : state.mode === 'edit-recurring'
        ? String(state.rule.amount)
        : '',
  );
  const [walletId, setWalletId] = useState<number | null>(
    state.mode === 'edit-tx'
      ? state.tx.wallet.id
      : state.mode === 'edit-recurring'
        ? state.rule.wallet.id
        : state.mode === 'create-tx' && state.preset?.walletId
          ? state.preset.walletId
          : null,
  );
  const [toWalletId, setToWalletId] = useState<number | null>(
    state.mode === 'edit-tx'
      ? (state.tx.toWallet?.id ?? null)
      : state.mode === 'edit-recurring'
        ? (state.rule.toWallet?.id ?? null)
        : null,
  );
  const [categoryId, setCategoryId] = useState<number | null>(
    state.mode === 'edit-tx'
      ? (state.tx.category?.id ?? null)
      : state.mode === 'edit-recurring'
        ? (state.rule.category?.id ?? null)
        : state.mode === 'create-tx' && state.preset?.categoryId
          ? state.preset.categoryId
          : null,
  );
  const [date, setDate] = useState<string>(
    state.mode === 'edit-tx'
      ? state.tx.date
      : state.mode === 'edit-recurring'
        ? state.rule.startDate
        : todayVn(),
  );
  const [note, setNote] = useState<string>(
    state.mode === 'edit-tx'
      ? state.tx.note
      : state.mode === 'edit-recurring'
        ? state.rule.note
        : '',
  );
  const [frequency, setFrequency] = useState<RecurrenceFrequency | 'none'>(
    state.mode === 'edit-recurring'
      ? state.rule.frequency
      : state.mode === 'create-recurring'
        ? 'monthly'
        : 'none',
  );
  const [hasEndDate, setHasEndDate] = useState<boolean>(
    state.mode === 'edit-recurring' ? Boolean(state.rule.endDate) : false,
  );
  const [endDate, setEndDate] = useState<string>(
    state.mode === 'edit-recurring' && state.rule.endDate ? state.rule.endDate : '',
  );

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listWallets(true), listCategories()]).then(
      ([wRes, cRes]) => {
        if (!active) return;
        setWallets(wRes.items);
        setCategories(cRes.items);
        if (!isEdit && walletId === null) {
          const firstNormal = wRes.items.find((w) => !w.archived && w.kind !== 'goal');
          if (firstNormal) setWalletId(firstNormal.id);
        }
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [isEdit, walletId]);

  const normalWallets = wallets.filter((w) => (!w.archived || w.id === walletId) && w.kind !== 'goal');
  const goalWallets = wallets.filter((w) => (!w.archived || w.id === walletId || w.id === toWalletId) && w.kind === 'goal');
  const transferWallets = [...normalWallets, ...goalWallets];

  const visibleCategories = categories.filter(
    (c) => c.kind === (type === 'income' ? 'income' : 'expense') && (!c.archived || c.id === categoryId),
  );

  const title = isRecurringMode
    ? isEdit
      ? 'Sửa định kỳ'
      : 'Thêm định kỳ'
    : isEdit
      ? 'Sửa giao dịch'
      : 'Thêm giao dịch';

  async function handleSave(addMore: boolean) {
    setErrors({});
    if (!rawAmount.trim()) {
      setErrors({ amount: 'Vui lòng nhập số tiền.' });
      return;
    }
    if (amount === null) {
      setErrors({ amount: 'Số tiền không hợp lệ.' });
      return;
    }

    const useRecurring = isRecurringMode || (!isEdit && frequency !== 'none');

    if (useRecurring) {
      const payload = {
        type,
        amount,
        walletId: walletId ?? 0,
        toWalletId: type === 'transfer' ? toWalletId : null,
        categoryId: type === 'transfer' ? null : categoryId,
        note,
        frequency: (frequency === 'none' ? 'monthly' : frequency) as RecurrenceFrequency,
        startDate: date,
        endDate: isRecurringMode && hasEndDate && endDate ? endDate : null,
      };
      const check = fieldErrors(state.mode === 'edit-recurring' ? updateRecurringSchema : createRecurringSchema, payload);
      if (!check.success) {
        setErrors(check.errors);
        return;
      }

      setBusy(true);
      try {
        if (state.mode === 'edit-recurring') {
          await updateRecurring(state.rule.id, payload);
          toast.success('Đã lưu thay đổi. Giao dịch đã ghi trước đó giữ nguyên.');
        } else {
          await createRecurring(payload);
          toast.success('Đã tạo giao dịch định kỳ.');
        }
        onSaved();
        onClose();
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Không lưu được định kỳ.';
        setErrors({ form: msg });
      } finally {
        setBusy(false);
      }
      return;
    }

    const payload = {
      type,
      amount,
      walletId: walletId ?? 0,
      toWalletId: type === 'transfer' ? toWalletId : null,
      categoryId: type === 'transfer' ? null : categoryId,
      date,
      note,
    };
    const check = fieldErrors(state.mode === 'edit-tx' ? updateTransactionSchema : createTransactionSchema, payload);
    if (!check.success) {
      setErrors(check.errors);
      return;
    }

    setBusy(true);
    try {
      if (state.mode === 'edit-tx') {
        await updateTransaction(state.tx.id, payload);
        toast.success('Đã lưu thay đổi.');
        onSaved();
        onClose();
      } else {
        await createTransaction(payload);
        toast.success('Đã thêm giao dịch.');
        onSaved();
        if (addMore) {
          setAmount(null);
          setRawAmount('');
          setCategoryId(null);
          setNote('');
        } else {
          onClose();
        }
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Không lưu được giao dịch.';
      setErrors({ form: msg });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      if (state.mode === 'edit-tx') {
        await deleteTransaction(state.tx.id);
        toast.success('Đã xoá giao dịch.');
      } else if (state.mode === 'edit-recurring') {
        await deleteRecurring(state.rule.id);
        toast.success('Đã xoá định kỳ.');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được.');
    } finally {
      setBusy(false);
      setConfirmOpen(false);
    }
  }

  const today = todayVn();
  const yesterday = yesterdayVn();

  return (
    <>
      <RightSheet
        open={state.open}
        onOpenChange={(open) => !open && onClose()}
        title={title}
        testId="tx-sheet"
        footer={
          <div className="flex w-full items-center gap-2">
            {isEdit && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                data-test="tx-delete"
                disabled={busy}
                onClick={() => setConfirmOpen(true)}
                className="mr-auto gap-1.5"
              >
                <Trash2 className="size-4" />
                Xoá
              </Button>
            )}
            <Button data-test="tx-huy" type="button" variant="outline" onClick={onClose} disabled={busy}>
              Huỷ
            </Button>
            {!isEdit && !isRecurringMode && frequency === 'none' && (
              <Button
                type="button"
                variant="outline"
                data-test="tx-save-more"
                disabled={busy}
                onClick={() => void handleSave(true)}
              >
                Lưu và thêm tiếp
              </Button>
            )}
            <Button
              type="button"
              data-test="tx-save"
              busy={busy}
              busyLabel="Đang lưu…"
              onClick={() => void handleSave(false)}
            >
              Lưu
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <Tabs
            value={type}
            onValueChange={(v) => {
              setType(v as 'income' | 'expense' | 'transfer');
              setCategoryId(null);
              setErrors({});
            }}
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="expense" data-test="tx-tab-expense">Chi</TabsTrigger>
              <TabsTrigger value="income" data-test="tx-tab-income">Thu</TabsTrigger>
              <TabsTrigger value="transfer" data-test="tx-tab-transfer">Chuyển ví</TabsTrigger>
            </TabsList>
          </Tabs>

          <MoneyInput
            testId="tx-amount"
            label="Số tiền"
            size="lg"
            tone={type}
            value={amount}
            error={errors.amount}
            focusOnMount
            onChange={(val, raw) => {
              setAmount(val);
              setRawAmount(raw);
              setErrors((e) => ({ ...e, amount: undefined, form: undefined }));
            }}
          />

          <div className="flex flex-col gap-1.5">
            <Label>{type === 'transfer' ? 'Từ ví' : 'Ví'}</Label>
            <Select
              value={walletId ? String(walletId) : ''}
              onValueChange={(v) => {
                setWalletId(Number(v));
                setErrors((e) => ({ ...e, walletId: undefined, form: undefined }));
              }}
            >
              <SelectTrigger data-test="tx-wallet">
                <SelectValue placeholder="Chọn ví" />
              </SelectTrigger>
              <SelectContent>
                {type === 'transfer' ? (
                  <>
                    <SelectGroup>
                      <SelectLabel>Ví</SelectLabel>
                      {normalWallets.map((w) => (
                        <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                      ))}
                    </SelectGroup>
                    {goalWallets.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>Mục tiêu</SelectLabel>
                        {goalWallets.map((w) => (
                          <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                  </>
                ) : (
                  normalWallets.map((w) => (
                    <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {errors.walletId && <ErrorText testId="tx-wallet-error">{errors.walletId}</ErrorText>}
          </div>

          {type === 'transfer' ? (
            <div className="flex flex-col gap-1.5">
              <Label>Đến ví</Label>
              <Select
                value={toWalletId ? String(toWalletId) : ''}
                onValueChange={(v) => {
                  setToWalletId(Number(v));
                  setErrors((e) => ({ ...e, toWalletId: undefined, form: undefined }));
                }}
              >
                <SelectTrigger data-test="tx-to-wallet">
                  <SelectValue placeholder="Chọn ví nhận" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Ví</SelectLabel>
                    {normalWallets.map((w) => (
                      <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                    ))}
                  </SelectGroup>
                  {goalWallets.length > 0 && (
                    <SelectGroup>
                      <SelectLabel>Mục tiêu</SelectLabel>
                      {goalWallets.map((w) => (
                        <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                </SelectContent>
              </Select>
              {errors.toWalletId && <ErrorText testId="tx-to-wallet-error">{errors.toWalletId}</ErrorText>}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Label>Hạng mục</Label>
              <CategoryGrid
                categories={visibleCategories}
                selectedId={categoryId}
                onSelect={(id) => {
                  setCategoryId(id);
                  setErrors((e) => ({ ...e, categoryId: undefined, form: undefined }));
                }}
              />
              {errors.categoryId && <ErrorText testId="tx-category-error">{errors.categoryId}</ErrorText>}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="tx-date">{isRecurringMode ? 'Bắt đầu từ' : 'Ngày'}</Label>
              <div className="flex gap-1.5">
                <Button data-test="tx-set-date-2"
                  type="button"
                  size="sm"
                  variant={date === today ? 'secondary' : 'ghost'}
                  className="h-7 rounded-pill px-2.5 text-xs"
                  onClick={() => setDate(today)}
                >
                  Hôm nay
                </Button>
                <Button data-test="tx-set-date"
                  type="button"
                  size="sm"
                  variant={date === yesterday ? 'secondary' : 'ghost'}
                  className="h-7 rounded-pill px-2.5 text-xs"
                  onClick={() => setDate(yesterday)}
                >
                  Hôm qua
                </Button>
              </div>
            </div>
            <Input
              id="tx-date"
              type="date"
              data-test="tx-date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setErrors((err) => ({ ...err, date: undefined, startDate: undefined }));
              }}
            />
            {(errors.date || errors.startDate) && <ErrorText>{errors.date ?? errors.startDate}</ErrorText>}
          </div>

          <TextField
            id="tx-note"
            testId="tx-note"
            label="Ghi chú"
            placeholder="Ví dụ: Phở bò, Lương tháng..."
            value={note}
            error={errors.note}
            onChange={(e) => {
              setNote(e.target.value);
              setErrors((err) => ({ ...err, note: undefined }));
            }}
          />

          {(!isEdit || isRecurringMode) && (
            <div className="flex flex-col gap-1.5">
              <Label>Lặp lại</Label>
              <Select
                value={frequency}
                onValueChange={(v) => setFrequency(v as RecurrenceFrequency | 'none')}
              >
                <SelectTrigger data-test="tx-frequency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {!isRecurringMode && <SelectItem value="none">Không lặp</SelectItem>}
                  <SelectItem value="daily">Hằng ngày</SelectItem>
                  <SelectItem value="weekly">Hằng tuần</SelectItem>
                  <SelectItem value="monthly">Hằng tháng</SelectItem>
                </SelectContent>
              </Select>
              {frequency !== 'none' && (
                <p className="text-xs text-muted-foreground">{recurrenceHint(frequency, date)}</p>
              )}
            </div>
          )}

          {isRecurringMode && (
            <div className="flex flex-col gap-2">
              <Label>Kết thúc</Label>
              <div className="flex gap-2">
                <Button data-test="tx-action"
                  type="button"
                  size="sm"
                  variant={!hasEndDate ? 'secondary' : 'outline'}
                  className="rounded-pill"
                  onClick={() => {
                    setHasEndDate(false);
                    setEndDate('');
                  }}
                >
                  Không kết thúc
                </Button>
                <Button data-test="tx-set-has-end-date"
                  type="button"
                  size="sm"
                  variant={hasEndDate ? 'secondary' : 'outline'}
                  className="rounded-pill"
                  onClick={() => setHasEndDate(true)}
                >
                  Đến ngày
                </Button>
              </div>
              {hasEndDate && (
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              )}
              {errors.endDate && <ErrorText>{errors.endDate}</ErrorText>}
            </div>
          )}

          {errors.form && <ErrorText testId="tx-form-error">{errors.form}</ErrorText>}
        </div>
      </RightSheet>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        title={state.mode === 'edit-recurring' ? 'Xoá định kỳ này?' : 'Xoá giao dịch này?'}
        message={
          state.mode === 'edit-recurring'
            ? 'Các giao dịch đã ghi vẫn được giữ.'
            : 'Số dư ví sẽ được tính lại.'
        }
        confirmLabel="Xoá"
        destructive
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
