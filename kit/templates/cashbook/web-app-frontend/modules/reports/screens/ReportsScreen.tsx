import { useEffect, useState } from 'react';
import { getSummaryReport } from '../reports-api';
import type { SummaryReport } from '../../../core/api/cashbook-types';
import { CategoryIcon } from '../../wallet-ledger/index';
import KpiCard from '../../../core/components/KpiCard';
import PeriodPicker from '../../../core/components/PeriodPicker';
import TopList from '../../../core/components/TopList';
import BarChartCard from '../../../core/components/charts/BarChartCard';
import DonutChartCard from '../../../core/components/charts/DonutChartCard';
import LineChartCard from '../../../core/components/charts/LineChartCard';
import { Button } from '../../../core/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '../../../core/components/ui/tabs';
import ScreenHeader from '../../../core/layouts/ScreenHeader';
import { CAT_HEX_VAR } from '../../wallet-ledger/index';
import { useHashQuery } from '../../../core/lib/hash-query';
import { useQuickAdd } from '../../wallet-ledger/index';
import { navigate } from '../../../core/router';
import { formatMoney } from '../../../core/helpers/money';
import { currentMonthVn } from '../../wallet-ledger/index';

export default function ReportsScreen() {
  const { query, setQuery } = useHashQuery();
  const { dataVersion } = useQuickAdd();

  const tab = query.get('tab') === 'category' ? 'category' : 'summary';
  const month = query.get('month') || currentMonthVn();
  const from = query.get('from') || '';
  const to = query.get('to') || '';
  const kind = (query.get('kind') === 'income' ? 'income' : 'expense') as 'income' | 'expense';

  const [data, setData] = useState<SummaryReport | null>(null);

  useEffect(() => {
    let active = true;
    getSummaryReport(from && to ? { from, to, kind } : { month, kind }).then(
      (res) => {
        if (active) setData(res);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [month, from, to, kind, dataVersion]);

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Báo cáo"
        actions={
          <PeriodPicker
            mode={from && to ? 'range' : 'month'}
            month={month}
            from={from}
            to={to}
            monthOnly={false}
            onMonthChange={(m) => setQuery({ month: m, from: null, to: null })}
            onRangeChange={(f, t) => setQuery({ from: f, to: t, month: null })}
          />
        }
      />

      <Tabs value={tab} onValueChange={(v) => setQuery({ tab: v === 'category' ? 'category' : null })}>
        <TabsList>
          <TabsTrigger value="summary">Tổng hợp</TabsTrigger>
          <TabsTrigger value="category">Theo hạng mục</TabsTrigger>
        </TabsList>
      </Tabs>

      {data && tab === 'summary' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Thu" value={data.kpis.income.value} previous={data.kpis.income.previous} />
            <KpiCard label="Chi" value={data.kpis.expense.value} previous={data.kpis.expense.previous} invertDelta />
            <KpiCard label="Chênh lệch" value={data.kpis.net.value} />
            <KpiCard label="Chi trung bình/ngày" value={data.kpis.avgDailyExpense.value} previous={data.kpis.avgDailyExpense.previous} invertDelta />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <BarChartCard title="Thu chi 6 tháng" data={data.series} />
            <LineChartCard title="Chi theo ngày" subtitle={data.period.label} data={data.daily} />
          </div>

          <TopList title="5 khoản chi lớn nhất" items={data.top} />
        </>
      )}

      {data && tab === 'category' && (
        <div className="flex flex-col gap-6">
          <div className="flex gap-2">
            <Button data-test="reports-set-query-2"
              type="button"
              size="sm"
              variant={kind === 'expense' ? 'default' : 'outline'}
              onClick={() => setQuery({ kind: 'expense' })}
              className="rounded-pill"
            >
              Chi
            </Button>
            <Button data-test="reports-set-query"
              type="button"
              size="sm"
              variant={kind === 'income' ? 'default' : 'outline'}
              onClick={() => setQuery({ kind: 'income' })}
              className="rounded-pill"
            >
              Thu
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <DonutChartCard
              title={kind === 'expense' ? 'Chi theo hạng mục' : 'Thu theo hạng mục'}
              subtitle={data.period.label}
              slices={data.breakdown.map((b) => ({
                key: b.category.id,
                name: b.category.name,
                value: b.amount,
                color: CAT_HEX_VAR[b.category.color],
              }))}
              centerPrimary={formatMoney(data.totalBreakdown)}
              centerSecondary="Tổng"
            />

            <div className="rounded-card bg-card p-6 shadow-card lg:col-span-2 divide-y divide-border">
              {data.breakdown.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted-foreground">Chưa có dữ liệu trong kỳ này.</p>
              ) : (
                data.breakdown.map((b) => (
                  <button data-test="reports-navigate"
                    key={b.category.id}
                    type="button"
                    onClick={() =>
                      navigate(
                        '/transactions',
                        from && to
                          ? { from, to, type: kind, category: String(b.category.id) }
                          : { month, type: kind, category: String(b.category.id) },
                      )
                    }
                    className="flex w-full items-center justify-between gap-4 py-3.5 text-left first:pt-0 last:pb-0 hover:bg-hover/50 rounded-ui px-2 -mx-2 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <CategoryIcon icon={b.category.icon} color={b.category.color} size="sm" />
                      <div>
                        <p className="text-sm font-semibold">{b.category.name}</p>
                        <p className="text-xs text-muted-foreground">{b.count} giao dịch · {b.percent}%</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{formatMoney(b.amount)}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
