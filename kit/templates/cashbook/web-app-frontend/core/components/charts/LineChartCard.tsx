import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoneyShort } from '../../helpers/money';
import ChartTooltip from './ChartTooltip';

type LineChartCardProps = {
  title: string;
  subtitle?: string;
  data: { label: string; expense: number }[];
};

export default function LineChartCard({ title, subtitle, data }: LineChartCardProps) {
  return (
    <div className="rounded-card bg-card p-6 shadow-card">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        {subtitle && <p className="text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'var(--color-muted)', fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={16} />
            <YAxis
              tickFormatter={(v) => formatMoneyShort(Number(v))}
              tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={62}
            />
            <Tooltip content={<ChartTooltip />} />
            <Line type="monotone" dataKey="expense" name="Chi" stroke="var(--expense)" strokeWidth={2.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
