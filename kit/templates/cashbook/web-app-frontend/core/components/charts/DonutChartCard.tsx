import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney } from '../../helpers/money';
import ChartTooltip from './ChartTooltip';

export type DonutSlice = {
  key: string | number;
  name: string;
  value: number;
  color: string;
};

type DonutChartCardProps = {
  title: string;
  subtitle?: string;
  slices: DonutSlice[];
  centerPrimary: string;
  centerSecondary: string;
  emptyText?: string;
};

export default function DonutChartCard({
  title,
  subtitle,
  slices,
  centerPrimary,
  centerSecondary,
  emptyText = 'Chưa có dữ liệu.',
}: DonutChartCardProps) {
  const nonZero = slices.filter((s) => s.value > 0);

  return (
    <div className="rounded-card bg-card p-6 shadow-card">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        {subtitle && <p className="text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>

      {nonZero.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <>
          <div className="relative mx-auto h-52 w-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZero}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="68%"
                  outerRadius="92%"
                  paddingAngle={2}
                  stroke="var(--color-surface)"
                  strokeWidth={2}
                >
                  {nonZero.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-semibold tabular-nums text-foreground">{centerPrimary}</span>
              <span className="max-w-28 truncate text-xs text-muted-foreground">{centerSecondary}</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {nonZero.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-2 text-[13px]">
                <div className="flex min-w-0 items-center gap-2">
                  <svg className="size-3 shrink-0" viewBox="0 0 12 12" aria-hidden="true">
                    <circle cx="6" cy="6" r="6" fill={s.color} />
                  </svg>
                  <span className="truncate text-foreground">{s.name}</span>
                </div>
                <span className="shrink-0 tabular-nums text-muted-foreground">{formatMoney(s.value)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
