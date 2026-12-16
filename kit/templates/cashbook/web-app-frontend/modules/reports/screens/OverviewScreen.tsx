import { useEffect, useState } from 'react';
import { getOverviewReport } from '../reports-api';
import type { OverviewReport } from '../../../core/api/cashbook-types';
import AmountText from '../../../core/components/AmountText';
import { CategoryIcon } from '../../wallet-ledger/index';
import EmptyState from '../../../core/components/EmptyState';
import KpiCard from '../../../core/components/KpiCard';
import ProgressBar from '../../../core/components/ProgressBar';
import { ProgressRing } from '../../budgets-goals/index';
import BarChartCard from '../../../core/components/charts/BarChartCard';
import { Badge } from '../../../core/components/ui/badge';
import { Button } from '../../../core/components/ui/button';
import { WalletCardRow } from '../../wallet-ledger/index';
import ScreenHeader from '../../../core/layouts/ScreenHeader';
import { useQuickAdd } from '../../wallet-ledger/index';
import { navigate } from '../../../core/router';
import { formatMoney } from '../../../core/helpers/money';
import { formatDateVi } from '../../wallet-ledger/index';

export default function OverviewScreen() {
  const { openNew, dataVersion } = useQuickAdd();
  const [data, setData] = useState<OverviewReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getOverviewReport().then(
      (res) => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      },
      () => {
        if (active) setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [dataVersion]);

  if (loading && !data) {
    return (
      <div>
        <ScreenHeader title="Tổng quan" testId="overview-title" />
        <div data-test="overview-loading" className="rounded-card bg-card p-8 text-center text-sm text-muted-foreground shadow-card">
          Đang tải tổng quan…
        </div>
      </div>
    );
  }

  if (data && !data.hasData) {
    return (
      <div>
        <ScreenHeader title="Tổng quan" testId="overview-title" />
        <EmptyState
          testId="overview-empty"
          title="Chưa có giao dịch nào"
          hint="Ghi khoản thu chi đầu tiên để xem tổng quan."
          action={
            <div className="flex gap-2">
              <Button data-test="overview-them-giao-dich" type="button" onClick={() => openNew()}>Thêm giao dịch</Button>
              <Button data-test="overview-them-vi" type="button" variant="outline" onClick={() => navigate('/wallets')}>Thêm ví</Button>
            </div>
          }
        />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="Tổng quan" testId="overview-title" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          testId="kpi-balance"
          label="Tổng số dư"
          value={data.kpis.balance.value}
          subtitle={data.kpis.balance.goalsBalance > 0 ? `Trong đó ${formatMoney(data.kpis.balance.goalsBalance)} ở mục tiêu` : undefined}
          onClick={() => navigate('/wallets')}
        />
        <KpiCard
          testId="kpi-income"
          label="Thu tháng này"
          value={data.kpis.income.value}
          previous={data.kpis.income.previous}
          onClick={() => navigate('/transactions', { month: data.month, type: 'income' })}
        />
        <KpiCard
          testId="kpi-expense"
          label="Chi tháng này"
          value={data.kpis.expense.value}
          previous={data.kpis.expense.previous}
          invertDelta
          onClick={() => navigate('/transactions', { month: data.month, type: 'expense' })}
        />
        <KpiCard
          testId="kpi-budget"
          label="Ngân sách còn lại"
          value={data.kpis.budgetRemaining ?? 0}
          subtitle={data.kpis.budgetRemaining === null ? 'Chưa đặt ngân sách' : undefined}
          onClick={() => navigate('/budgets')}
        />
      </div>

      <div className="rounded-card bg-card p-6 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Ví của bạn</h2>
          <a data-test="overview-xem-tat-ca-4" href="#/wallets" className="text-sm font-medium text-link hover:underline">
            Xem tất cả
          </a>
        </div>
        <WalletCardRow wallets={data.wallets.slice(0, 4)} showTotalCard={false} compact />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <BarChartCard title="Thu chi 6 tháng" subtitle="So sánh thu và chi theo tháng" data={data.series} />
        </div>

        <div className="rounded-card bg-card p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Ngân sách tháng này</h2>
            <a data-test="overview-chi-tiet" href="#/budgets" className="text-sm font-medium text-link hover:underline">Chi tiết</a>
          </div>
          {data.budgets.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Chưa đặt ngân sách tháng này.</p>
          ) : (
            <div className="flex flex-col gap-4">
              {data.budgets.map((b) => (
                <button data-test="overview-navigate-4"
                  key={b.id}
                  type="button"
                  onClick={() => navigate('/budgets')}
                  className="flex flex-col gap-1.5 text-left"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{b.category.name}</span>
                    <span className="tabular-nums text-xs text-muted-foreground">
                      {formatMoney(b.spent)} / {formatMoney(b.amount)}
                    </span>
                  </div>
                  <ProgressBar percent={b.percent} tone={b.status} ariaLabel={b.category.name} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-card bg-card p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Giao dịch gần đây</h2>
            <a data-test="overview-xem-tat-ca-3" href="#/transactions" className="text-sm font-medium text-link hover:underline">Xem tất cả</a>
          </div>
          {data.recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Chưa có giao dịch nào.</p>
          ) : (
            <div className="divide-y divide-border">
              {data.recent.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-3">
                    {tx.category && <CategoryIcon icon={tx.category.icon} color={tx.category.color} size="sm" />}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{tx.note || tx.category?.name || `${tx.wallet.name} → ${tx.toWallet?.name}`}</p>
                      <p className="text-xs text-muted-foreground">{formatDateVi(tx.date)} · {tx.wallet.name}</p>
                    </div>
                  </div>
                  <AmountText
                    value={tx.amount}
                    signed={tx.type !== 'transfer'}
                    tone={tx.type === 'income' || tx.type === 'debt_in' ? 'income' : tx.type === 'expense' || tx.type === 'debt_out' ? 'expense' : 'transfer'}
                    className="text-sm font-semibold"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {data.goals.length > 0 && (
            <div className="rounded-card bg-card p-6 shadow-card">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Mục tiêu</h2>
                <a data-test="overview-xem-tat-ca-2" href="#/goals" className="text-sm font-medium text-link hover:underline">Xem tất cả</a>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {data.goals.map((g) => (
                  <button data-test="overview-navigate-3"
                    key={g.id}
                    type="button"
                    onClick={() => navigate('/goals')}
                    className="flex items-center gap-3 rounded-ui bg-hover/50 p-3 text-left"
                  >
                    <ProgressRing percent={g.percent} color={g.color} size={56} ariaLabel={g.name} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{g.name}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">{formatMoney(g.saved)} / {formatMoney(g.targetAmount)}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {data.upcoming.length > 0 && (
            <div className="rounded-card bg-card p-6 shadow-card">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Sắp ghi tự động</h2>
                <a data-test="overview-dinh-ky" href="#/transactions?tab=recurring" className="text-sm font-medium text-link hover:underline">Định kỳ</a>
              </div>
              <div className="divide-y divide-border">
                {data.upcoming.map((r) => (
                  <button data-test="overview-navigate-2"
                    key={r.id}
                    type="button"
                    onClick={() => navigate('/transactions', { tab: 'recurring' })}
                    className="flex w-full items-center justify-between py-2.5 text-left text-sm"
                  >
                    <span>{r.note || r.category?.name} · {formatDateVi(r.nextDate)}</span>
                    <AmountText value={r.amount} signed={r.type !== 'transfer'} tone={r.type} className="font-semibold" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {data.debtsDue.length > 0 && (
            <div className="rounded-card bg-card p-6 shadow-card">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Công nợ sắp đến hạn</h2>
                <a data-test="overview-xem-tat-ca" href="#/debts" className="text-sm font-medium text-link hover:underline">Xem tất cả</a>
              </div>
              <div className="divide-y divide-border">
                {data.debtsDue.map((d) => (
                  <button data-test="overview-navigate"
                    key={d.id}
                    type="button"
                    onClick={() => navigate('/debts', { open: String(d.id) })}
                    className="flex w-full items-center justify-between py-2.5 text-left text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{d.counterparty}</span>
                      {d.status === 'overdue' && <Badge variant="destructive">Quá hạn</Badge>}
                    </div>
                    <AmountText value={d.remaining} className="font-semibold" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
