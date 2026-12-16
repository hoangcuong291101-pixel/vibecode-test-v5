import type { WalletColor } from 'backend/contract';
import { WALLET_HEX_VAR } from '../wallet-ledger/index';

type ProgressRingProps = {
  percent: number;
  color: WalletColor;
  ariaLabel: string;
  size?: number;
};

export default function ProgressRing({ percent, color, ariaLabel, size = 76 }: ProgressRingProps) {
  const capped = Math.max(0, Math.min(100, percent));
  const stroke = 7;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (capped / 100) * circumference;

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={capped}
      className="relative inline-flex shrink-0 items-center justify-center"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={WALLET_HEX_VAR[color]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-sm font-semibold tabular-nums text-foreground">
        {percent}%
      </span>
    </div>
  );
}
