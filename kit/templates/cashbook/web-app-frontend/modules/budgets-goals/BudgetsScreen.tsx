import { useEffect, useState } from 'react';
import { Copy, MoreVertical, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { upsertBudgetSchema } from 'backend/contract';
import { copyBudgets, deleteBudget, getBudgets, upsertBudget } from './budgets-api';
import { listCategories } from '../wallet-ledger/index';
import { ApiError } from '../../core/api/client';
import type { BudgetItem, BudgetsMonthResponse, Category } from '../../core/api/cashbook-types';
import { CategoryIcon } from '../wallet-ledger/index';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import EmptyState from '../../core/components/EmptyState';
import ErrorText from '../../core/components/ErrorText';
import MoneyInput from '../../core/components/MoneyInput';
import PeriodPicker from '../../core/components/PeriodPicker';
import ProgressBar from '../../core/components/ProgressBar';
import RightSheet from '../../core/components/RightSheet';
import { Button } from '../../core/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../core/components/ui/dropdown-menu';
import { Label } from '../../core/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../core/components/ui/select';
import { fieldErrors } from '../../core/helpers/form-errors';
import type { FormErrors } from '../../core/helpers/form-errors';
import { useHashQuery } from '../../core/lib/hash-query';
import ScreenHeader from '../../core/layouts/ScreenHeader';
import { useQuickAdd } from '../wallet-ledger/index';
import { formatMoney } from '../wallet-ledger/index';
import { currentMonthVn } from '../wallet-ledger/index';

export default function BudgetsScreen() {
  const { query, setQuery } = useHashQuery();
  const { dataVersion, bumpVersion } = useQuickAdd();
  const month = query.get('month') || currentMonthVn();

  const [data, setData] = useState<BudgetsMonthResponse | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetItem | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [rawAmount, setRawAmount] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BudgetItem | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getBudgets(month), listCategories('expense')]).then(
      ([bRes, cRes]) => {
        if (!active) return;
        setData(bRes);
        setCategories(cRes.items.filter((c) => !c.archived));
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [month, dataVersion]);

  function openAdd(presetCatId?: number, presetAmount?: number) {
    setEditing(null);
    setCategoryId(presetCatId ?? null);
    setAmount(presetAmount ?? null);
    setRawAmount(presetAmount ? String(presetAmount) : '');
    setErrors({});
    setSheetOpen(true);
  }

  function openEdit(item: BudgetItem) {
    setEditing(item);
    setCategoryId(item.category.id);
    setAmount(item.amount);
    setRawAmount(String(item.amount));
    setErrors({});
    setSheetOpen(true);
  }

  async function handleSave() {
    setErrors({});
    const amt = rawAmount.trim() ? (amount ?? Number.NaN) : 0;
    const check = fieldErrors(upsertBudgetSchema, { month, categoryId: categoryId ?? 0, amount: amt });
    if (!check.success) {
      setErrors(check.errors);
      return;
    }
    setBusy(true);
    try {
      await upsertBudget(check.data);
      toast.success('Đã lưu ngân sách.');
      bumpVersion();
      setSheetOpen(false);
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Không lưu được ngân sách.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    try {
      const res = await copyBudgets(month);
      toast.success(`Đã chép ${res.copied} hạng mục từ tháng trước.`);
      bumpVersion();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không chép được ngân sách.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteBudget(deleteTarget.id);
      toast.success('Đã xoá ngân sách.');
      bumpVersion();
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được.');
    } finally {
      setBusy(false);
    }
  }

  const budgetedIds = new Set(data?.items.map((i) => i.category.id) ?? []);
  const availableCategories = editing ? categories : categories.filter((c) => !budgetedIds.has(c.id));
  const totalPct = data && data.totals.budget > 0 ? Math.round((data.totals.spent * 100) / data.totals.budget) : 0;
  const totalTone = totalPct > 100 ? 'over' : totalPct >= 80 ? 'near' : 'ok';

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Ngân sách"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <PeriodPicker month={month} onMonthChange={(m) => setQuery({ month: m })} />
            {data?.previousMonthHasBudgets && (
              <Button data-test="budgets-handle-copy" type="button" variant="outline" size="sm" onClick={() => void handleCopy()} className="gap-1.5">
                <Copy className="size-4" />
                Chép từ tháng trước
              </Button>
            )}
            <Button type="button" data-test="budget-add" onClick={() => openAdd()} className="gap-1.5 rounded-pill">
              <Plus className="size-4" />
              Đặt ngân sách
            </Button>
          </div>
        }
      />

      {data && data.items.length === 0 ? (
        <EmptyState
          testId="budgets-empty"
          title="Chưa đặt ngân sách cho tháng này"
          hint="Đặt giới hạn chi tiêu cho từng hạng mục để theo dõi kịp thời."
          action={
            <div className="flex gap-2">
              <Button data-test="budgets-dat-ngan-sach-2" type="button" onClick={() => openAdd()}>Đặt ngân sách</Button>
              {data.previousMonthHasBudgets && (
                <Button data-test="budgets-chep-tu-thang-truoc" type="button" variant="outline" onClick={() => void handleCopy()}>Chép từ tháng trước</Button>
              )}
            </div>
          }
        />
      ) : data && (
        <>
          <div className="rounded-card bg-card p-6 shadow-card flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-lg font-semibold tabular-nums">
                Đã chi {formatMoney(data.totals.spent)} / {formatMoney(data.totals.budget)}
              </p>
              <p className="text-sm font-medium tabular-nums text-muted-foreground">
                {data.totals.remaining >= 0
                  ? `Còn lại ${formatMoney(data.totals.remaining)}`
                  : `Vượt ${formatMoney(Math.abs(data.totals.remaining))}`}
              </p>
            </div>
            <ProgressBar percent={totalPct} tone={totalTone} ariaLabel={`Tổng ngân sách: ${totalPct}%`} />
            {data.isCurrent && data.daysLeft !== null && data.totals.dailyAllowance !== null && (
              <p className="text-xs text-muted-foreground">
                Còn {data.daysLeft} ngày · mỗi ngày nên chi tối đa {formatMoney(data.totals.dailyAllowance)}
              </p>
            )}
          </div>

          <div className="rounded-card bg-card p-6 shadow-card divide-y divide-border">
            {data.items.map((item) => (
              <div key={item.id} data-test="budget-row" data-id={item.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CategoryIcon icon={item.category.icon} color={item.category.color} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{item.category.name}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">
                        {formatMoney(item.spent)} / {formatMoney(item.amount)} ({item.percent}%)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium tabular-nums ${item.status === 'over' ? 'text-destructive' : item.status === 'near' ? 'text-highlight' : 'text-muted-foreground'}`}>
                      {item.remaining >= 0 ? `Còn ${formatMoney(item.remaining)}` : `Vượt ${formatMoney(Math.abs(item.remaining))}`}
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button data-test="budgets-thao-tac" type="button" variant="ghost" size="icon" aria-label="Thao tác" className="size-8">
                          <MoreVertical className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(item)}>Sửa</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(item)}>Xoá</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                <ProgressBar percent={item.percent} tone={item.status} ariaLabel={`${item.category.name}: đã dùng ${item.percent}%`} />
              </div>
            ))}
          </div>
        </>
      )}

      {data && data.unbudgeted.length > 0 && (
        <div className="rounded-card bg-card p-6 shadow-card">
          <h2 className="mb-3 text-lg font-semibold">Chi ngoài ngân sách</h2>
          <div className="divide-y divide-border">
            {data.unbudgeted.map((u) => {
              const suggested = Math.ceil(u.spent / 100_000) * 100_000;
              return (
                <div key={u.category.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <CategoryIcon icon={u.category.icon} color={u.category.color} size="sm" />
                    <div>
                      <p className="text-sm font-medium">{u.category.name}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">Đã chi {formatMoney(u.spent)}</p>
                    </div>
                  </div>
                  <Button data-test="budgets-dat-ngan-sach" type="button" variant="outline" size="sm" onClick={() => openAdd(u.category.id, suggested)}>
                    Đặt ngân sách
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <RightSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editing ? 'Sửa ngân sách' : 'Đặt ngân sách'}
        testId="budget-sheet"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button data-test="budgets-huy" type="button" variant="outline" onClick={() => setSheetOpen(false)}>Huỷ</Button>
            <Button type="button" data-test="budget-save" busy={busy} busyLabel="Đang lưu…" onClick={() => void handleSave()}>
              Lưu
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label>Hạng mục</Label>
            <Select
              disabled={Boolean(editing)}
              value={categoryId ? String(categoryId) : ''}
              onValueChange={(v) => setCategoryId(Number(v))}
            >
              <SelectTrigger aria-label="Hạng mục chi"><SelectValue placeholder="Chọn hạng mục chi" /></SelectTrigger>
              <SelectContent>
                {availableCategories.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.categoryId && <ErrorText>{errors.categoryId}</ErrorText>}
          </div>

          <MoneyInput
            testId="budget-amount"
            label="Số tiền mỗi tháng"
            value={amount}
            error={errors.amount}
            onChange={(val, raw) => {
              setAmount(val);
              setRawAmount(raw);
              setErrors((err) => ({ ...err, amount: undefined }));
            }}
          />

          {errors.form && <ErrorText>{errors.form}</ErrorText>}
        </div>
      </RightSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        title="Xoá ngân sách của hạng mục này?"
        message="Các giao dịch đã ghi vẫn được giữ."
        confirmLabel="Xoá"
        destructive
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
