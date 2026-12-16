import { cn } from '../lib/utils';
import { formatMoney } from '../helpers/money';

type KpiCardProps = {
  label: string;
  value: number;
  previous?: number;
  invertDelta?: boolean;
  subtitle?: string;
  onClick?: () => void;
  testId?: string;
};

export default function KpiCard({ label, value, previous, invertDelta = false, subtitle, onClick, testId }: KpiCardProps) {
  let deltaEl: React.ReactNode = null;
  if (previous !== undefined && previous > 0) {
    const pct = Math.round(((value - previous) * 100) / previous);
    const sign = pct > 0 ? '+' : '';
    const isGood = invertDelta ? pct <= 0 : pct >= 0;
    deltaEl = (
      <span className={cn('text-xs font-medium', isGood ? 'text-success' : 'text-destructive')}>
        {sign}{pct}% so với kỳ trước
      </span>
    );
  } else if (subtitle) {
    deltaEl = <span className="text-xs text-muted-foreground">{subtitle}</span>;
  }

  const content = (
    <>
      <span className="text-[13px] text-muted-foreground">{label}</span>
      <span className="mt-1 text-[22px] leading-7 font-semibold tabular-nums text-foreground">
        {formatMoney(value)}
      </span>
      {deltaEl && <div className="mt-1">{deltaEl}</div>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        data-test={testId}
        onClick={onClick}
        className="flex flex-col items-start rounded-card bg-card p-5 text-left shadow-card transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-ring"
      >
        {content}
      </button>
    );
  }

  return (
    <div data-test={testId} className="flex flex-col rounded-card bg-card p-5 shadow-card">
      {content}
    </div>
  );
}
