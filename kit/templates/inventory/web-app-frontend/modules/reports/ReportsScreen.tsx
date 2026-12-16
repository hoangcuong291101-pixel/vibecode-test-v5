import { useCallback, useEffect, useState } from 'react';
import { Banknote, Percent, Receipt, TrendingUp } from 'lucide-react';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { getSalesReport, getTopProductsReport } from './reports-api';
import type { KpiSummary, PaymentItem, PeriodInfo, SeriesPoint, TopProductItem } from './reports-api';
import { formatQty, formatVnd, shiftYmd, todayVnYmd } from '../../core/utils/format';
import PageHeader from '../../core/components/PageHeader';
import DateRangeButton from '../../core/components/DateRangeButton';
import KpiCard from '../../core/components/KpiCard';
import SalesLineChart from '../../core/components/SalesLineChart';
import PaymentDonut from '../../core/components/PaymentDonut';
import DataCard from '../../core/components/DataCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

export default function ReportsScreen() {
  const { current } = useWorkspace();
  const wsId = current?.id;

  const today = todayVnYmd();
  const [from, setFrom] = useState(() => shiftYmd(today, -29));
  const [to, setTo] = useState(today);
  const [by, setBy] = useState<'revenue' | 'qty'>('revenue');

  const [sales, setSales] = useState<{
    period: PeriodInfo;
    kpi: KpiSummary;
    previous: KpiSummary;
    series: SeriesPoint[];
    payments: PaymentItem[];
  } | null>(null);
  const [topItems, setTopItems] = useState<TopProductItem[]>([]);

  const load = useCallback(async () => {
    if (!wsId) return;
    const [sRes, tRes] = await Promise.all([
      getSalesReport(wsId, from, to),
      getTopProductsReport(wsId, { from, to, by, limit: 10 }),
    ]);
    setSales(sRes);
    setTopItems(tRes.items);
  }, [wsId, from, to, by]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Báo cáo"
        subtitle="Phân tích doanh thu, lãi gộp và hiệu quả bán hàng theo sản phẩm."
        actions={
          <DateRangeButton
            from={from}
            to={to}
            onChange={(f, t) => {
              setFrom(f);
              setTo(t);
            }}
          />
        }
      />

      <Tabs defaultValue="sales" className="space-y-4">
        <TabsList>
          <TabsTrigger value="sales">Doanh thu</TabsTrigger>
          <TabsTrigger value="products">Sản phẩm</TabsTrigger>
        </TabsList>

        <TabsContent value="sales" className="space-y-5">
          {sales && (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  label="Doanh thu"
                  value={formatVnd(sales.kpi.revenue)}
                  currentNum={sales.kpi.revenue}
                  prevNum={sales.previous.revenue}
                  previousLabel={sales.period.previousLabel}
                  icon={Banknote}
                  tone="orange"
                />
                <KpiCard
                  label="Lãi gộp"
                  value={formatVnd(sales.kpi.grossProfit ?? 0)}
                  currentNum={sales.kpi.grossProfit ?? 0}
                  prevNum={sales.previous.grossProfit ?? 0}
                  previousLabel={sales.period.previousLabel}
                  icon={TrendingUp}
                  tone="green"
                />
                <KpiCard
                  label="Số đơn"
                  value={String(sales.kpi.orderCount)}
                  currentNum={sales.kpi.orderCount}
                  prevNum={sales.previous.orderCount}
                  previousLabel={sales.period.previousLabel}
                  icon={Receipt}
                  tone="violet"
                />
                <KpiCard
                  label="Giảm giá"
                  value={formatVnd(sales.kpi.discount)}
                  currentNum={sales.kpi.discount}
                  prevNum={sales.previous.discount}
                  previousLabel={sales.period.previousLabel}
                  icon={Percent}
                  tone="blue"
                  goodWhen="down"
                />
              </div>

              <div className="grid gap-5 lg:grid-cols-3">
                <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)] lg:col-span-2">
                  <h2 className="mb-4 text-lg font-semibold">Doanh thu & Lãi gộp</h2>
                  <SalesLineChart data={sales.series} showProfit />
                </div>
                <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]">
                  <h2 className="mb-4 text-lg font-semibold">Thanh toán</h2>
                  <PaymentDonut items={sales.payments} />
                </div>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="products">
          <DataCard
            title="Top sản phẩm"
            toolbar={
              <div className="flex gap-2">
                {(['revenue', 'qty'] as const).map((mode) => (
                  <button data-test="reports-screen-action-1"
                    key={mode}
                    type="button"
                    onClick={() => setBy(mode)}
                    className={`rounded-full px-3 py-1 text-sm font-medium ${
                      by === mode
                        ? 'bg-[var(--color-primary-soft)] text-primary'
                        : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    {mode === 'revenue' ? 'Theo doanh thu' : 'Theo số lượng'}
                  </button>
                ))}
              </div>
            }
          >
            {topItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Chưa có dữ liệu bán hàng trong kỳ.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                    <TableHead>Sản phẩm</TableHead>
                    <TableHead className="text-right">SL bán</TableHead>
                    <TableHead className="text-right">Giảm giá</TableHead>
                    <TableHead className="text-right">Doanh thu</TableHead>
                    <TableHead className="text-right">Lãi gộp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topItems.map((p) => (
                    <TableRow key={p.productId}>
                      <TableCell>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.sku}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatQty(p.qtySold, p.unit)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatVnd(p.discount)}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatVnd(p.revenue)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatVnd(p.grossProfit ?? 0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
