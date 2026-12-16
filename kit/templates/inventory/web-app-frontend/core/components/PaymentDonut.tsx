import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { formatPercent, formatVnd } from '../utils/format';

export type PaymentChartItem = { method: string; label: string; amount: number };

const COLORS = ['var(--chart-cash)', 'var(--chart-transfer)'];

export default function PaymentDonut({ items }: { items: PaymentChartItem[] }) {
  const total = items.reduce((s, i) => s + i.amount, 0);
  const chartData = total > 0 ? items : [{ method: 'cash', label: 'Chưa có dữ liệu', amount: 1 }];

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="amount"
              nameKey="label"
              innerRadius="68%"
              outerRadius="90%"
              paddingAngle={total > 0 ? 2 : 0}
              stroke="none"
              isAnimationActive={false}
            >
              {chartData.map((entry, idx) => (
                <Cell
                  key={entry.method}
                  fill={total > 0 ? COLORS[idx % COLORS.length] : 'var(--color-hover)'}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <div className="text-lg font-semibold text-foreground tabular-nums">{formatVnd(total)}</div>
          <div className="text-xs text-muted-foreground">Tổng thu</div>
        </div>
      </div>

      <div className="mt-3 w-full space-y-2">
        {items.map((item, idx) => {
          const pct = total > 0 ? (item.amount / total) * 100 : 0;
          return (
            <div key={item.method} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`legend-swatch inline-block size-3 rounded-[4px] ${
                    idx === 0 ? 'bg-[var(--chart-cash)]' : 'bg-[var(--chart-transfer)]'
                  }`}
                />
                <span>{item.label}</span>
                <span className="text-muted-foreground tabular-nums">{formatPercent(pct)}</span>
              </div>
              <span className="font-medium tabular-nums">{formatVnd(item.amount)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
