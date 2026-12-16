import { useEffect, useState } from 'react';
import { ArrowRight, Download, Plus, Repeat, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { listCategories } from './categories-api';
import { ApiError } from '../../core/api/client';
import { listRecurring, updateRecurring } from './recurring-api';
import { downloadTransactionsCsv, listTransactions } from './transactions-api';
import type { Category, RecurringRule, Transaction, Wallet } from '../../core/api/cashbook-types';
import { listWallets } from './wallets-api';
import AmountText from '../../core/components/AmountText';
import CategoryIcon from './CategoryIcon';
import EmptyState from '../../core/components/EmptyState';
import Pagination from '../../core/components/Pagination';
import PeriodPicker from '../../core/components/PeriodPicker';
import { Badge } from '../../core/components/ui/badge';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../core/components/ui/select';
import { Switch } from '../../core/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import ScreenHeader from '../../core/layouts/ScreenHeader';
import { useHashQuery } from '../../core/lib/hash-query';
import { useQuickAdd } from './QuickAddProvider';
import { navigate } from '../../core/router';
import { formatMoney } from './money';
import { currentMonthVn, formatDateVi, formatDayHeader } from './period';
import { recurrenceLabel } from './recurrence-text';

const TYPE_CHIPS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'expense', label: 'Chi' },
  { key: 'income', label: 'Thu' },
  { key: 'transfer', label: 'Chuyển ví' },
  { key: 'debt', label: 'Công nợ' },
] as const;

export default function TransactionsScreen() {
  const { query, setQuery } = useHashQuery();
  const { openNew, openEdit, openNewRecurring, openEditRecurring, dataVersion, bumpVersion } = useQuickAdd();

  const activeTab = query.get('tab') === 'recurring' ? 'recurring' : 'transactions';
  const month = query.get('month') || currentMonthVn();
  const from = query.get('from') || '';
  const to = query.get('to') || '';
  const type = query.get('type') || 'all';
  const walletId = query.get('wallet') || '';
  const categoryId = query.get('category') || '';
  const qParam = query.get('q') || '';
  const page = Number(query.get('page') || '1') || 1;

  const [searchInput, setSearchInput] = useState(qParam);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [totals, setTotals] = useState({ income: 0, expense: 0, net: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [rules, setRules] = useState<RecurringRule[]>([]);
  const [showEnded, setShowEnded] = useState(false);

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  useEffect(() => {
    let active = true;
    Promise.all([listWallets(true), listCategories()]).then(
      ([wRes, cRes]) => {
        if (!active) return;
        setWallets(wRes.items);
        setCategories(cRes.items);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [dataVersion]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (activeTab === 'recurring') {
      listRecurring().then(
        (res) => {
          if (!active) return;
          setRules(res.items);
          setLoading(false);
        },
        () => {
          if (active) setLoading(false);
        },
      );
    } else {
      const params: Record<string, string | number | undefined> = {
        type: type !== 'all' ? type : undefined,
        walletId: walletId || undefined,
        categoryId: categoryId || undefined,
        q: qParam || undefined,
        page,
      };
      if (from && to) {
        params.from = from;
        params.to = to;
      } else {
        params.month = month;
      }
      listTransactions(params).then(
        (res) => {
          if (!active) return;
          setItems(res.items);
          setTotal(res.total);
          setTotals(res.totals);
          setLoading(false);
        },
        () => {
          if (active) setLoading(false);
        },
      );
    }
    return () => {
      active = false;
    };
  }, [activeTab, month, from, to, type, walletId, categoryId, qParam, page, dataVersion]);

  async function handleExport() {
    setExporting(true);
    try {
      const params: Record<string, string | number | undefined> = {
        type: type !== 'all' ? type : undefined,
        walletId: walletId || undefined,
        categoryId: categoryId || undefined,
        q: qParam || undefined,
      };
      if (from && to) {
        params.from = from;
        params.to = to;
      } else {
        params.month = month;
      }
      const count = await downloadTransactionsCsv(params);
      toast.success(`Đã xuất ${count} giao dịch.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không xuất được CSV.');
    } finally {
      setExporting(false);
    }
  }

  async function handleTogglePause(rule: RecurringRule) {
    try {
      await updateRecurring(rule.id, { paused: !rule.paused });
      toast.success(rule.paused ? 'Đã bật lại định kỳ.' : 'Đã tạm dừng.');
      bumpVersion();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không cập nhật được.');
    }
  }

  const grouped = new Map<string, { date: string; items: Transaction[]; dayNet: number }>();
  for (const tx of items) {
    const g = grouped.get(tx.date) ?? { date: tx.date, items: [], dayNet: 0 };
    g.items.push(tx);
    if (tx.type === 'income') g.dayNet += tx.amount;
    else if (tx.type === 'expense') g.dayNet -= tx.amount;
    grouped.set(tx.date, g);
  }

  const hasFilters = Boolean(from || to || type !== 'all' || walletId || categoryId || qParam);
  const activeRules = rules.filter((r) => !r.ended);
  const endedRules = rules.filter((r) => r.ended);

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Giao dịch"
        actions={
          activeTab === 'transactions' ? (
            <div className="flex items-center gap-2">
              <PeriodPicker
                month={month}
                from={from}
                to={to}
                mode={from && to ? 'range' : 'month'}
                onMonthChange={(m) => setQuery({ month: m, from: null, to: null, page: null })}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-test="tx-export-csv"
                disabled={items.length === 0 || exporting}
                onClick={() => void handleExport()}
                className="gap-1.5"
              >
                <Download className="size-4" />
                Xuất CSV
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              data-test="recurring-add"
              onClick={() => openNewRecurring()}
              className="gap-1.5 rounded-pill"
            >
              <Plus className="size-4" />
              Thêm định kỳ
            </Button>
          )
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setQuery({ tab: v === 'recurring' ? 'recurring' : null, page: null })}
      >
        <TabsList>
          <TabsTrigger value="transactions" data-test="tab-transactions">Giao dịch</TabsTrigger>
          <TabsTrigger value="recurring" data-test="tab-recurring">Định kỳ</TabsTrigger>
        </TabsList>
      </Tabs>

      {activeTab === 'transactions' ? (
        <>
          <div className="rounded-card bg-card p-4 shadow-card flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {TYPE_CHIPS.map((c) => (
                  <Button
                    key={c.key}
                    type="button"
                    size="sm"
                    variant={type === c.key ? 'default' : 'outline'}
                    data-test={`tx-type-${c.key}`}
                    onClick={() => setQuery({ type: c.key === 'all' ? null : c.key, page: null })}
                    className="rounded-pill h-8"
                  >
                    {c.label}
                  </Button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={walletId || 'all'}
                  onValueChange={(v) => setQuery({ wallet: v === 'all' ? null : v, page: null })}
                >
                  <SelectTrigger className="w-40" data-test="tx-filter-wallet" aria-label="Lọc theo ví">
                    <SelectValue placeholder="Tất cả ví" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả ví</SelectItem>
                    {wallets.map((w) => (
                      <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={categoryId || 'all'}
                  onValueChange={(v) => setQuery({ category: v === 'all' ? null : v, page: null })}
                >
                  <SelectTrigger className="w-44" data-test="tx-filter-category" aria-label="Lọc theo hạng mục">
                    <SelectValue placeholder="Tất cả hạng mục" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả hạng mục</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="relative w-52">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    data-test="tx-search"
                    placeholder="Tìm ghi chú, hạng mục..."
                    value={searchInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchInput(val);
                      setQuery({ q: val.trim() || null, page: null });
                    }}
                    className="pl-9"
                  />
                </div>

                {hasFilters && (
                  <Button data-test="tx-list-set-query"
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setQuery({ month: currentMonthVn(), from: null, to: null, type: null, wallet: null, category: null, q: null, page: null })}
                    className="gap-1 text-muted-foreground"
                  >
                    <X className="size-4" />
                    Xoá lọc
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-border pt-3 text-sm">
              <div>
                <span className="text-muted-foreground">Thu: </span>
                <AmountText value={totals.income} signed tone="income" className="font-semibold" />
              </div>
              <div>
                <span className="text-muted-foreground">Chi: </span>
                <AmountText value={totals.expense} signed tone="expense" className="font-semibold" />
              </div>
              <div>
                <span className="text-muted-foreground">Chênh lệch: </span>
                <AmountText value={totals.net} className="font-semibold" />
              </div>
            </div>
          </div>

          {loading ? (
            <div data-test="tx-loading" className="rounded-card bg-card p-8 text-center text-sm text-muted-foreground shadow-card">
              Đang tải giao dịch…
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              testId="tx-empty"
              title="Chưa có giao dịch nào"
              hint={hasFilters ? 'Không có giao dịch khớp bộ lọc hiện tại.' : 'Ghi khoản thu chi đầu tiên để bắt đầu theo dõi.'}
              action={
                <Button data-test="tx-list-them-giao-dich" type="button" onClick={() => openNew()}>
                  Thêm giao dịch
                </Button>
              }
            />
          ) : (
            <div className="flex flex-col gap-4">
              {Array.from(grouped.values()).map((group) => (
                <div key={group.date} className="rounded-card bg-card shadow-card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border bg-hover/50 px-5 py-3 text-xs font-medium text-muted-foreground">
                    <span>{formatDayHeader(group.date)}</span>
                    <span className="tabular-nums">{formatMoney(group.dayNet)}</span>
                  </div>
                  <div className="divide-y divide-border">
                    {group.items.map((tx) => {
                      const isDebt = tx.debtId !== null;
                      const isTransfer = tx.type === 'transfer';
                      const tone =
                        tx.type === 'income' || tx.type === 'debt_in'
                          ? 'income'
                          : tx.type === 'expense' || tx.type === 'debt_out'
                            ? 'expense'
                            : 'transfer';
                      return (
                        <button
                          key={tx.id}
                          type="button"
                          data-test="tx-row"
                          data-id={tx.id}
                          onClick={() => {
                            if (isDebt && tx.debtId) {
                              navigate('/debts', { open: String(tx.debtId) });
                            } else {
                              openEdit(tx);
                            }
                          }}
                          className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-hover"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {tx.category ? (
                              <CategoryIcon icon={tx.category.icon} color={tx.category.color} size="sm" />
                            ) : (
                              <span className="grid size-8 shrink-0 place-items-center rounded-ui bg-hover text-muted-foreground">
                                <ArrowRight className="size-4" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-medium text-foreground">
                                  {tx.note || tx.category?.name || (isTransfer ? `${tx.wallet.name} → ${tx.toWallet?.name}` : 'Công nợ')}
                                </span>
                                {tx.recurringId !== null && (
                                  <span title="Ghi tự động từ định kỳ" className="text-muted-foreground">
                                    <Repeat className="size-3.5" aria-hidden="true" />
                                  </span>
                                )}
                                {isDebt && <Badge variant="secondary">Công nợ</Badge>}
                              </div>
                              <p className="truncate text-xs text-muted-foreground">
                                {isTransfer
                                  ? `${tx.wallet.name} → ${tx.toWallet?.name ?? ''}`
                                  : `${tx.category?.name ?? 'Công nợ'} · ${tx.wallet.name}`}
                              </p>
                            </div>
                          </div>
                          <AmountText
                            value={tx.amount}
                            signed={!isTransfer}
                            tone={tone}
                            className="shrink-0 text-sm font-semibold"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <Pagination
                page={page}
                pageCount={Math.ceil(total / 50)}
                onPageChange={(p) => setQuery({ page: p === 1 ? null : String(p) })}
              />
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col gap-4">
          {loading ? (
            <div className="rounded-card bg-card p-8 text-center text-sm text-muted-foreground shadow-card">
              Đang tải…
            </div>
          ) : rules.length === 0 ? (
            <EmptyState
              testId="recurring-empty"
              title="Chưa có khoản định kỳ nào"
              hint="Thêm lương, tiền nhà hay gói cước để app tự ghi mỗi kỳ."
              action={
                <Button data-test="tx-list-them-dinh-ky" type="button" onClick={() => openNewRecurring()}>
                  Thêm định kỳ
                </Button>
              }
            />
          ) : (
            <>
              <div className="rounded-card bg-card shadow-card divide-y divide-border overflow-hidden">
                {activeRules.map((rule) => (
                  <div
                    key={rule.id}
                    data-test="recurring-row"
                    data-id={rule.id}
                    className={`flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-hover ${rule.paused ? 'opacity-60' : ''}`}
                  >
                    <button data-test="tx-list-open-edit-recurring-2"
                      type="button"
                      onClick={() => openEditRecurring(rule)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {rule.category ? (
                        <CategoryIcon icon={rule.category.icon} color={rule.category.color} size="sm" />
                      ) : (
                        <span className="grid size-8 shrink-0 place-items-center rounded-ui bg-hover text-muted-foreground">
                          <ArrowRight className="size-4" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {rule.note || rule.category?.name || `${rule.wallet.name} → ${rule.toWallet?.name}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {recurrenceLabel(rule.frequency, rule.startDate)} · {rule.wallet.name} ·{' '}
                          {rule.paused ? 'Tạm dừng' : `Lần tới ${formatDateVi(rule.nextDate)}`}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-4">
                      <AmountText
                        value={rule.amount}
                        signed={rule.type !== 'transfer'}
                        tone={rule.type}
                        className="text-sm font-semibold"
                      />
                      <Switch
                        checked={!rule.paused}
                        aria-label="Đang chạy"
                        onCheckedChange={() => void handleTogglePause(rule)}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {endedRules.length > 0 && (
                <div>
                  <Button data-test="tx-list-set-show-ended" variant="ghost" size="sm" onClick={() => setShowEnded((v) => !v)}>
                    {showEnded ? 'Ẩn' : 'Hiện'} đã kết thúc ({endedRules.length})
                  </Button>
                  {showEnded && (
                    <div className="mt-2 rounded-card bg-card shadow-card divide-y divide-border overflow-hidden opacity-70">
                      {endedRules.map((rule) => (
                        <button data-test="tx-list-open-edit-recurring"
                          key={rule.id}
                          type="button"
                          onClick={() => openEditRecurring(rule)}
                          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-hover"
                        >
                          <div>
                            <p className="text-sm font-medium">{rule.note || rule.category?.name}</p>
                            <p className="text-xs text-muted-foreground">Đã kết thúc {rule.endDate ? formatDateVi(rule.endDate) : ''}</p>
                          </div>
                          <AmountText value={rule.amount} signed={rule.type !== 'transfer'} tone={rule.type} className="text-sm font-semibold" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
