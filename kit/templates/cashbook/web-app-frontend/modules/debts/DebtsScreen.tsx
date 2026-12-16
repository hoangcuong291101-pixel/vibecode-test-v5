import { useEffect, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { createDebtSchema, createPaymentSchema } from 'backend/contract';
import type { DebtKind } from 'backend/contract';
import { ApiError } from '../../core/api/client';
import { addDebtPayment, createDebt, deleteDebt, getDebt, listDebts, removeDebtPayment } from './debts-api';
import type { Debt, DebtDetail, Wallet } from '../../core/api/cashbook-types';
import { listWallets } from '../wallet-ledger/index';
import AmountText from '../../core/components/AmountText';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import EmptyState from '../../core/components/EmptyState';
import ErrorText from '../../core/components/ErrorText';
import MoneyInput from '../../core/components/MoneyInput';
import ProgressBar from '../../core/components/ProgressBar';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import { Badge } from '../../core/components/ui/badge';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import { Label } from '../../core/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../core/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import { fieldErrors } from '../../core/helpers/form-errors';
import type { FormErrors } from '../../core/helpers/form-errors';
import { useHashQuery } from '../../core/lib/hash-query';
import ScreenHeader from '../../core/layouts/ScreenHeader';
import { useQuickAdd } from '../wallet-ledger/index';
import { formatMoney } from '../wallet-ledger/index';
import { addMonthsToDate, formatDateVi, todayVn } from '../wallet-ledger/index';

export default function DebtsScreen() {
  const { query, setQuery } = useHashQuery();
  const { dataVersion, bumpVersion } = useQuickAdd();

  const activeKind = (query.get('tab') === 'borrow' ? 'borrow' : 'lend') as DebtKind;
  const statusFilter = query.get('status') || 'open';
  const openParam = query.get('open');

  const [debts, setDebts] = useState<Debt[]>([]);
  const [totals, setTotals] = useState({ lendRemaining: 0, borrowRemaining: 0, overdueCount: 0 });
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [search, setSearch] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [formKind, setFormKind] = useState<DebtKind>('lend');
  const [counterparty, setCounterparty] = useState('');
  const [principal, setPrincipal] = useState<number | null>(null);
  const [rawPrincipal, setRawPrincipal] = useState('');
  const [startDate, setStartDate] = useState(todayVn());
  const [dueDate, setDueDate] = useState('');
  const [walletId, setWalletId] = useState<string>('none');
  const [note, setNote] = useState('');

  const [detail, setDetail] = useState<DebtDetail | null>(null);
  const [payAmount, setPayAmount] = useState<number | null>(null);
  const [rawPay, setRawPay] = useState('');
  const [payDate, setPayDate] = useState(todayVn());
  const [payWalletId, setPayWalletId] = useState<number | null>(null);
  const [payNote, setPayNote] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<DebtDetail | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listDebts({ kind: activeKind, status: statusFilter }), listWallets(false)]).then(
      ([dRes, wRes]) => {
        if (!active) return;
        setDebts(dRes.items);
        setTotals(dRes.totals);
        const activeW = wRes.items.filter((w) => !w.archived);
        setWallets(activeW);
        if (payWalletId === null && activeW[0]) setPayWalletId(activeW[0].id);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [activeKind, statusFilter, dataVersion, payWalletId]);

  useEffect(() => {
    if (!openParam) return;
    const id = Number(openParam);
    if (!id) return;
    getDebt(id).then((d) => setDetail(d), () => {});
  }, [openParam]);

  function openAdd() {
    setFormKind(activeKind);
    setCounterparty('');
    setPrincipal(null);
    setRawPrincipal('');
    setStartDate(todayVn());
    setDueDate('');
    setWalletId('none');
    setNote('');
    setErrors({});
    setAddOpen(true);
  }

  async function openDetail(id: number) {
    try {
      const d = await getDebt(id);
      setDetail(d);
      setPayAmount(null);
      setRawPay('');
      setPayDate(todayVn());
      setPayNote('');
      setErrors({});
    } catch {
      // ignore
    }
  }

  async function handleCreateDebt() {
    setErrors({});
    const amt = rawPrincipal.trim() ? (principal ?? Number.NaN) : 0;
    const payload = {
      kind: formKind,
      counterparty,
      principal: amt,
      startDate,
      dueDate: dueDate || null,
      note,
      walletId: walletId === 'none' ? null : Number(walletId),
    };
    const check = fieldErrors(createDebtSchema, payload);
    if (!check.success) {
      setErrors(check.errors);
      return;
    }
    setBusy(true);
    try {
      await createDebt(check.data);
      toast.success('Đã thêm khoản nợ.');
      bumpVersion();
      setAddOpen(false);
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Không lưu được.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddPayment() {
    if (!detail) return;
    setErrors({});
    const amt = rawPay.trim() ? (payAmount ?? Number.NaN) : 0;
    const payload = {
      amount: amt,
      date: payDate,
      walletId: payWalletId ?? 0,
      note: payNote,
    };
    const check = fieldErrors(createPaymentSchema, payload);
    if (!check.success) {
      setErrors(check.errors);
      return;
    }
    setBusy(true);
    try {
      const updated = await addDebtPayment(detail.id, check.data);
      setDetail(updated);
      setPayAmount(null);
      setRawPay('');
      setPayNote('');
      toast.success(updated.status === 'settled' ? 'Khoản nợ đã trả xong.' : 'Đã ghi lần trả.');
      bumpVersion();
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Không ghi được lần trả.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemovePayment(txId: number) {
    if (!detail) return;
    try {
      const updated = await removeDebtPayment(detail.id, txId);
      setDetail(updated);
      toast.success('Đã xoá lần trả.');
      bumpVersion();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được.');
    }
  }

  async function handleDeleteDebt() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteDebt(deleteTarget.id);
      toast.success('Đã xoá khoản nợ.');
      bumpVersion();
      setDeleteTarget(null);
      setDetail(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được.');
    } finally {
      setBusy(false);
    }
  }

  const filtered = debts.filter((d) =>
    !search.trim() || d.counterparty.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Công nợ"
        actions={
          <Button type="button" data-test="debt-add" onClick={openAdd} className="gap-1.5 rounded-pill">
            <Plus className="size-4" />
            Thêm khoản nợ
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-card bg-card p-5 shadow-card">
          <p className="text-[13px] text-muted-foreground">Người khác nợ bạn</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-success">{formatMoney(totals.lendRemaining)}</p>
        </div>
        <div className="rounded-card bg-card p-5 shadow-card">
          <p className="text-[13px] text-muted-foreground">Bạn đang nợ</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-destructive">{formatMoney(totals.borrowRemaining)}</p>
        </div>
        <div className="rounded-card bg-card p-5 shadow-card">
          <p className="text-[13px] text-muted-foreground">Quá hạn</p>
          <p className={`mt-1 text-[22px] font-semibold tabular-nums ${totals.overdueCount > 0 ? 'text-destructive' : 'text-foreground'}`}>
            {totals.overdueCount} khoản
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={activeKind} onValueChange={(v) => setQuery({ tab: v })}>
          <TabsList>
            <TabsTrigger value="lend" aria-controls={undefined} data-test="debt-tab-lend">Cho vay</TabsTrigger>
            <TabsTrigger value="borrow" aria-controls={undefined} data-test="debt-tab-borrow">Đi vay</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { k: 'open', l: 'Đang nợ' },
            { k: 'overdue', l: 'Quá hạn' },
            { k: 'settled', l: 'Đã xong' },
            { k: 'all', l: 'Tất cả' },
          ].map((c) => (
            <Button data-test="debts-set-query"
              key={c.k}
              type="button"
              size="sm"
              variant={statusFilter === c.k ? 'default' : 'outline'}
              onClick={() => setQuery({ status: c.k })}
              className="rounded-pill h-8"
            >
              {c.l}
            </Button>
          ))}
          <div className="relative w-48">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Tìm tên..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          testId="debts-empty"
          title={activeKind === 'lend' ? 'Chưa có khoản cho vay nào' : 'Chưa có khoản đi vay nào'}
          hint="Ghi lại khoản cho vay hoặc đi vay để theo dõi tiến độ trả."
          action={<Button data-test="debts-them-khoan-no" type="button" onClick={openAdd}>Thêm khoản nợ</Button>}
        />
      ) : (
        <div className="rounded-card bg-card p-6 shadow-card divide-y divide-border">
          {filtered.map((d) => {
            const pct = Math.round((d.paid * 100) / d.principal);
            return (
              <button
                key={d.id}
                type="button"
                data-test="debt-row"
                data-id={d.id}
                onClick={() => void openDetail(d.id)}
                className="flex w-full flex-col gap-2 py-4 text-left first:pt-0 last:pb-0 hover:bg-hover/50 rounded-ui px-2 -mx-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{d.counterparty}</span>
                      {d.status === 'settled' ? (
                        <Badge className="bg-success text-on-primary">Đã xong</Badge>
                      ) : d.status === 'overdue' && d.daysToDue !== null ? (
                        <Badge variant="destructive">Quá hạn {Math.abs(d.daysToDue)} ngày</Badge>
                      ) : d.dueDate ? (
                        <Badge variant="secondary">
                          {d.daysToDue !== null && d.daysToDue <= 7 ? `Còn ${d.daysToDue} ngày` : `Hạn ${formatDateVi(d.dueDate)}`}
                        </Badge>
                      ) : (
                        <Badge variant="outline">Không hạn</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Đã trả {formatMoney(d.paid)} / {formatMoney(d.principal)}
                      {d.note ? ` · ${d.note}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Còn lại</p>
                    <AmountText value={d.remaining} className="text-sm font-semibold" />
                  </div>
                </div>
                <ProgressBar percent={pct} tone={d.status === 'overdue' ? 'over' : 'ok'} ariaLabel={`${d.counterparty}: ${pct}%`} />
              </button>
            );
          })}
        </div>
      )}

      <RightSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Thêm khoản nợ"
        testId="debt-sheet"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button data-test="debts-huy" type="button" variant="outline" onClick={() => setAddOpen(false)}>Huỷ</Button>
            <Button type="button" data-test="debt-save" busy={busy} busyLabel="Đang lưu…" onClick={() => void handleCreateDebt()}>
              Lưu
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <Tabs value={formKind} onValueChange={(v) => setFormKind(v as DebtKind)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="lend" aria-controls={undefined}>Cho vay</TabsTrigger>
              <TabsTrigger value="borrow" aria-controls={undefined}>Đi vay</TabsTrigger>
            </TabsList>
          </Tabs>

          <TextField
            id="debt-counterparty"
            testId="debt-counterparty"
            label="Tên người"
            placeholder="Ví dụ: Chị Lan"
            value={counterparty}
            error={errors.counterparty}
            onChange={(e) => {
              setCounterparty(e.target.value);
              setErrors((err) => ({ ...err, counterparty: undefined }));
            }}
          />

          <MoneyInput
            testId="debt-principal"
            label="Số tiền"
            value={principal}
            error={errors.principal}
            onChange={(val, raw) => {
              setPrincipal(val);
              setRawPrincipal(raw);
              setErrors((err) => ({ ...err, principal: undefined }));
            }}
          />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="debt-start">Ngày</Label>
            <Input id="debt-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="debt-due">Hạn trả</Label>
              <div className="flex gap-1">
                <Button data-test="debts-1-thang" type="button" size="sm" variant="ghost" className="h-7 rounded-pill px-2 text-xs" onClick={() => setDueDate(addMonthsToDate(startDate, 1))}>+1 tháng</Button>
                <Button data-test="debts-3-thang" type="button" size="sm" variant="ghost" className="h-7 rounded-pill px-2 text-xs" onClick={() => setDueDate(addMonthsToDate(startDate, 3))}>+3 tháng</Button>
              </div>
            </div>
            <Input id="debt-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            {errors.dueDate && <ErrorText>{errors.dueDate}</ErrorText>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Ghi vào ví</Label>
            <Select value={walletId} onValueChange={setWalletId}>
              <SelectTrigger aria-label="Ví"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Không ghi vào ví</SelectItem>
                {wallets.map((w) => (
                  <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Chọn ví nếu tiền đã thực sự chuyển.</p>
          </div>

          <TextField id="debt-note" label="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} />
          {errors.form && <ErrorText>{errors.form}</ErrorText>}
        </div>
      </RightSheet>

      <RightSheet
        open={Boolean(detail)}
        onOpenChange={(o) => {
          if (!o) {
            setDetail(null);
            if (openParam) setQuery({ open: null });
          }
        }}
        title={detail ? `${detail.kind === 'lend' ? 'Cho vay' : 'Đi vay'}: ${detail.counterparty}` : ''}
        testId="debt-detail-sheet"
        footer={
          detail && (
            <div className="flex w-full justify-between">
              <Button data-test="debts-xoa-khoan-no" type="button" variant="destructive" size="sm" onClick={() => setDeleteTarget(detail)}>
                Xoá khoản nợ
              </Button>
              <Button data-test="debts-dong" type="button" variant="outline" onClick={() => setDetail(null)}>Đóng</Button>
            </div>
          )
        }
      >
        {detail && (
          <div className="flex flex-col gap-5">
            <div className="rounded-ui bg-hover p-4">
              <p className="text-sm font-medium">
                Đã trả {formatMoney(detail.paid)} / {formatMoney(detail.principal)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Còn lại: {formatMoney(detail.remaining)}</p>
            </div>

            {detail.remaining > 0 && (
              <div className="flex flex-col gap-3 border-b border-border pb-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Ghi lần trả</h3>
                  <Button data-test="debts-action"
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 rounded-pill text-xs"
                    onClick={() => {
                      setPayAmount(detail.remaining);
                      setRawPay(String(detail.remaining));
                    }}
                  >
                    Trả hết
                  </Button>
                </div>
                <MoneyInput
                  testId="debt-pay-amount"
                  label="Số tiền trả"
                  value={payAmount}
                  error={errors.amount}
                  onChange={(val, raw) => {
                    setPayAmount(val);
                    setRawPay(raw);
                    setErrors((err) => ({ ...err, amount: undefined }));
                  }}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
                  <Select value={payWalletId ? String(payWalletId) : ''} onValueChange={(v) => setPayWalletId(Number(v))}>
                    <SelectTrigger aria-label="Ví"><SelectValue placeholder="Ví" /></SelectTrigger>
                    <SelectContent>
                      {wallets.map((w) => (
                        <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {errors.form && <ErrorText>{errors.form}</ErrorText>}
                <Button type="button" data-test="debt-pay-save" busy={busy} busyLabel="Đang lưu…" onClick={() => void handleAddPayment()}>
                  Lưu lần trả
                </Button>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold">Lịch sử trả</h3>
              {detail.payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có lần trả nào.</p>
              ) : (
                <div className="divide-y divide-border">
                  {detail.payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium tabular-nums">{formatMoney(p.amount)}</p>
                        <p className="text-xs text-muted-foreground">{formatDateVi(p.date)} · {p.wallet.name}</p>
                      </div>
                      <Button data-test="debts-xoa-lan-tra"
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Xoá lần trả"
                        onClick={() => void handleRemovePayment(p.id)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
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
        title="Xoá khoản nợ này?"
        message="Các lần trả và giao dịch liên quan cũng bị xoá, số dư ví sẽ được tính lại."
        confirmLabel="Xoá"
        destructive
        busy={busy}
        onConfirm={() => void handleDeleteDebt()}
      />
    </div>
  );
}
