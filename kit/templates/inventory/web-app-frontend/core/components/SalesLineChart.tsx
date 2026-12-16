import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDateVn, formatVnd } from '../utils/format';

export type SalesSeriesPoint = { label: string; revenue: number; profit?: number };

function formatShortVnd(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.', ',')} tr`;
  if (v >= 1_000) return `${Math.round(v / 1_000)} k`;
  return String(v);
}

function formatAxisLabel(label: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(label)) {
    return `${label.slice(8, 10)}/${label.slice(5, 7)}`;
  }
  if (/^\d{4}-\d{2}$/.test(label)) {
    return `${label.slice(5, 7)}/${label.slice(0, 4)}`;
  }
  return label;
}

export default function SalesLineChart({
  data,
  showProfit = false,
}: {
  data: SalesSeriesPoint[];
  showProfit?: boolean;
}) {
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="var(--color-line)" />
          <XAxis
            dataKey="label"
            tickFormatter={formatAxisLabel}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
          />
          <YAxis
            tickFormatter={formatShortVnd}
            axisLine={false}
            tickLine={false}
            width={52}
            tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const rev = Number(payload.find((p) => p.dataKey === 'revenue')?.value ?? 0);
              const prof = payload.find((p) => p.dataKey === 'grossProfit')?.value;
              return (
                <div className="rounded-[var(--radius-ui)] bg-[var(--color-tooltip-bg)] px-3 py-2 text-[var(--color-tooltip-ink)] shadow-md">
                  <div className="text-xs opacity-80">{formatDateVn(String(label ?? ''))}</div>
                  <div className="mt-0.5 text-sm font-semibold tabular-nums">Doanh thu: {formatVnd(rev)}</div>
                  {showProfit && prof !== undefined && (
                    <div className="text-xs tabular-nums">Lãi gộp: {formatVnd(Number(prof))}</div>
                  )}
                </div>
              );
            }}
          />
          <Area
            type="linear"
            dataKey="revenue"
            stroke="var(--color-accent)"
            strokeWidth={2}
            fill="var(--color-accent)"
            fillOpacity={0.08}
            isAnimationActive={false}
          />
          {showProfit && (
            <Area
              type="linear"
              dataKey="grossProfit"
              stroke="var(--chart-profit)"
              strokeWidth={2}
              fill="none"
              isAnimationActive={false}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
