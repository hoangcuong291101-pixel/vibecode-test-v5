import { useCallback, useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Circle, Receipt, ShoppingBag, TrendingUp } from 'lucide-react';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { getDashboard } from './reports-api';
import type { DashboardResponse } from './reports-api';
import { formatDateTimeVn, formatQty, formatVnd, shiftYmd, todayVnYmd } from '../../core/utils/format';
import { navigate } from '../../core/router';
import DateRangeButton from '../../core/components/DateRangeButton';
import KpiCard from '../../core/components/KpiCard';
import SalesLineChart from '../../core/components/SalesLineChart';
import PaymentDonut from '../../core/components/PaymentDonut';
import DataCard from '../../core/components/DataCard';
import LetterAvatar from '../../core/components/LetterAvatar';
import { StatusPill, StockBadge } from '../product-catalog/index';
import { Button } from '../../core/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

export default function DashboardScreen() {
  const { current } = useWorkspace();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';

  const today = todayVnYmd();
  const [from, setFrom] = useState(() => shiftYmd(today, -6));
  const [to, setTo] = useState(today);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [topSearch, setTopSearch] = useState('');

  const load = useCallback(async () => {
    if (!wsId) return;
    setData(await getDashboard(wsId, from, to));
  }, [wsId, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return (
      <div className="space-y-4">
        <h1 data-test="dashboard-title" className="text-2xl font-semibold">
          Tổng quan
        </h1>
        <p className="text-sm text-muted-foreground">Đang tải…</p>
      </div>
    );
  }

  const showOnboarding =
    !data.onboarding.hasProduct || !data.onboarding.hasStockIn || !data.onboarding.hasOrder;
  const filteredTop = data.topProducts.filter((p) =>
    p.name.toLowerCase().includes(topSearch.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 data-test="dashboard-title" className="text-2xl font-semibold text-foreground">
            Tổng quan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi doanh thu, phương thức thanh toán và hàng sắp hết.
          </p>
        </div>
        <DateRangeButton
          from={from}
          to={to}
          onChange={(f, t) => {
            setFrom(f);
            setTo(t);
          }}
        />
      </div>

      {showOnboarding && (
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-base font-semibold">Bắt đầu bán hàng trong 3 bước</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {[
              { done: data.onboarding.hasProduct, label: 'Thêm sản phẩm', to: '/products' },
              { done: data.onboarding.hasStockIn, label: 'Nhập hàng vào kho', to: '/stock/new?type=in' },
              { done: data.onboarding.hasOrder, label: 'Bán đơn đầu tiên', to: '/sales/new' },
            ].map((step) => (
              <button data-test="dashboard-screen-action-1"
                key={step.label}
                type="button"
                onClick={() => navigate(step.to)}
                className="flex items-center gap-2.5 rounded-[var(--radius-ui)] border border-border p-3 text-left text-sm font-medium hover:bg-[var(--color-hover)]"
              >
                {step.done ? (
                  <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
                ) : (
                  <Circle className="size-5 text-muted-foreground" aria-hidden="true" />
                )}
                <span>{step.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Doanh thu"
          value={formatVnd(data.kpi.revenue)}
          currentNum={data.kpi.revenue}
          prevNum={data.previous.revenue}
          previousLabel={data.period.previousLabel}
          icon={Banknote}
          tone="orange"
        />
        <KpiCard
          label="Số đơn"
          value={String(data.kpi.orderCount)}
          currentNum={data.kpi.orderCount}
          prevNum={data.previous.orderCount}
          previousLabel={data.period.previousLabel}
          icon={Receipt}
          tone="violet"
        />
        <KpiCard
          label="Trung bình mỗi đơn"
          value={formatVnd(data.kpi.avgOrder)}
          currentNum={data.kpi.avgOrder}
          prevNum={data.previous.avgOrder}
          previousLabel={data.period.previousLabel}
          icon={ShoppingBag}
          tone="blue"
        />
        {isOwner ? (
          <KpiCard
            label="Lãi gộp"
            value={formatVnd(data.kpi.grossProfit ?? 0)}
            currentNum={data.kpi.grossProfit ?? 0}
            prevNum={data.previous.grossProfit ?? 0}
            previousLabel={data.period.previousLabel}
            icon={TrendingUp}
            tone="green"
          />
        ) : (
          <KpiCard
            label="Giảm giá"
            value={formatVnd(data.kpi.discount)}
            currentNum={data.kpi.discount}
            prevNum={data.previous.discount}
            previousLabel={data.period.previousLabel}
            icon={TrendingUp}
            tone="green"
            goodWhen="down"
          />
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)] lg:col-span-2">
          <h2 className="mb-4 text-lg font-semibold">Doanh thu theo ngày</h2>
          <SalesLineChart data={data.series} />
        </div>
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <h2 className="mb-4 text-lg font-semibold">Thanh toán</h2>
          <PaymentDonut items={data.payments} />
        </div>
      </div>

      <DataCard
        title="Bán chạy"
        search={topSearch}
        onSearchChange={setTopSearch}
        searchPlaceholder="Tìm sản phẩm…"
      >
        {filteredTop.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Chưa có dữ liệu bán hàng trong kỳ.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                <TableHead>Sản phẩm</TableHead>
                <TableHead className="text-right">SL bán</TableHead>
                <TableHead className="text-right">Doanh thu</TableHead>
                {isOwner && <TableHead className="text-right">Lãi gộp</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTop.map((p) => (
                <TableRow key={p.productId}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <LetterAvatar name={p.name} seed={p.productId} size="sm" />
                      <div>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.sku}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatQty(p.qtySold, p.unit)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatVnd(p.revenue)}</TableCell>
                  {isOwner && (
                    <TableCell className="text-right tabular-nums">{formatVnd(p.grossProfit ?? 0)}</TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Sắp hết hàng</h2>
            <Button data-test="dashboard-screen-action-2" variant="ghost" size="sm" onClick={() => navigate('/stock?f=low')}>
              Xem tồn kho
            </Button>
          </div>
          {data.lowStock.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Tất cả mặt hàng đều đủ tồn.</p>
          ) : (
            <div className="divide-y divide-border">
              {data.lowStock.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">Còn {formatQty(p.stockQty, p.unit)}</div>
                  </div>
                  <StockBadge stockQty={p.stockQty} threshold={p.lowStockThreshold} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Đơn gần đây</h2>
            <Button data-test="dashboard-screen-action-3" variant="ghost" size="sm" onClick={() => navigate('/sales')}>
              Xem đơn hàng
            </Button>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Chưa có đơn hàng nào.</p>
          ) : (
            <div className="divide-y divide-border">
              {data.recentOrders.map((o) => (
                <button data-test="dashboard-screen-action-4"
                  key={o.id}
                  type="button"
                  onClick={() => navigate(`/sales?id=${o.id}`)}
                  className="flex w-full items-center justify-between py-2.5 text-left text-sm hover:bg-[var(--color-hover)]"
                >
                  <div>
                    <div className="font-medium text-primary">{o.code}</div>
                    <div className="text-xs text-muted-foreground">
                      {o.customerName || 'Khách lẻ'} · {formatDateTimeVn(o.createdAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium tabular-nums">{formatVnd(o.total)}</div>
                    <StatusPill tone={o.status === 'done' ? 'success' : 'muted'}>
                      {o.status === 'done' ? 'Hoàn thành' : 'Đã huỷ'}
                    </StatusPill>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
