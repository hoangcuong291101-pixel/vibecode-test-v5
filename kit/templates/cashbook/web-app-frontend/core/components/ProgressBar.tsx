import { useEffect, useRef } from 'react';
import { cn } from '../lib/utils';

type ProgressBarProps = {
  percent: number;
  tone?: 'ok' | 'near' | 'over';
  ariaLabel: string;
  testId?: string;
  className?: string;
};

export default function ProgressBar({ percent, tone = 'ok', ariaLabel, testId, className }: ProgressBarProps) {
  const fillRef = useRef<HTMLDivElement>(null);
  const capped = Math.max(0, Math.min(100, percent));

  useEffect(() => {
    if (fillRef.current) {
      fillRef.current.style.transform = `scaleX(${capped / 100})`;
    }
  }, [capped]);

  const fillClass =
    tone === 'over' ? 'bg-destructive' : tone === 'near' ? 'bg-highlight' : 'bg-success';

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={capped}
      data-test={testId}
      className={cn('h-2.5 w-full overflow-hidden rounded-full bg-border', className)}
    >
      <div
        ref={fillRef}
        className={cn('h-full w-full origin-left rounded-full transition-transform ease-out', fillClass)}
      />
    </div>
  );
}
