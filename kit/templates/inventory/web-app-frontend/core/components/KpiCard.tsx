import type { LucideIcon } from 'lucide-react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { formatPercent } from '../utils/format';

type Tone = 'orange' | 'violet' | 'blue' | 'green';

const TONE_CLS: Record<Tone, string> = {
  orange: 'bg-[var(--tint-orange-bg)] text-[var(--tint-orange-fg)]',
  violet: 'bg-[var(--tint-violet-bg)] text-[var(--tint-violet-fg)]',
  blue: 'bg-[var(--tint-blue-bg)] text-[var(--tint-blue-fg)]',
  green: 'bg-[var(--tint-green-bg)] text-[var(--tint-green-fg)]',
};

export default function KpiCard({
  label,
  value,
  currentNum,
  prevNum,
  previousLabel,
  icon: Icon,
  tone,
  goodWhen = 'up',
  testId = 'dashboard-kpi',
}: {
  label: string;
  value: string;
  currentNum: number;
  prevNum: number;
  previousLabel: string;
  icon: LucideIcon;
  tone: Tone;
  goodWhen?: 'up' | 'down';
  testId?: string;
}) {
  const hasPrev = prevNum > 0;
  const pct = hasPrev ? ((currentNum - prevNum) / prevNum) * 100 : null;
  const isUp = pct !== null && pct >= 0;
  const isGood = pct === null ? true : goodWhen === 'up' ? isUp : !isUp;

  return (
    <div
      data-test={testId}
      className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-[var(--radius-ui)] ${TONE_CLS[tone]}`}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <span className="text-[15px] font-medium text-foreground">{label}</span>
      </div>

      <div className="mt-4 text-[28px] leading-9 font-semibold text-foreground tabular-nums">{value}</div>

      <div className="mt-2 flex items-center gap-1.5 text-[13px]">
        {pct === null ? (
          <span className="text-muted-foreground">Chưa có dữ liệu kỳ trước</span>
        ) : (
          <>
            {isUp ? (
              <TrendingUp className={`size-4 ${isGood ? 'text-success' : 'text-danger'}`} aria-hidden="true" />
            ) : (
              <TrendingDown className={`size-4 ${isGood ? 'text-success' : 'text-danger'}`} aria-hidden="true" />
            )}
            <span className={`font-medium tabular-nums ${isGood ? 'text-success' : 'text-danger'}`}>
              {formatPercent(Math.abs(pct))}
            </span>
            <span className="text-muted-foreground">{previousLabel}</span>
          </>
        )}
      </div>
    </div>
  );
}
