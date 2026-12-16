import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoneyShort } from '../../helpers/money';
import ChartTooltip from './ChartTooltip';

type BarChartCardProps = {
  title: string;
  subtitle?: string;
  data: { label: string; income: number; expense: number }[];
};

export default function BarChartCard({ title, subtitle, data }: BarChartCardProps) {
  return (
    <div className="rounded-card bg-card p-6 shadow-card">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        {subtitle && <p className="text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={6}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'var(--color-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis
              tickFormatter={(v) => formatMoneyShort(Number(v))}
              tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={62}
            />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="income" name="Thu" fill="var(--income)" radius={[6, 6, 0, 0]} />
            <Bar dataKey="expense" name="Chi" fill="var(--expense)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
