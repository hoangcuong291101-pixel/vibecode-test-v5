import type { WalletColor, WalletKind } from 'backend/contract';
import { cn } from '../../core/lib/utils';
import { WALLET_BG_CLASS, WALLET_KIND_ICON, WALLET_KIND_LABEL } from './wallet-style';
import { formatMoney } from './money';

type WalletCardProps = {
  id?: number;
  name: string;
  kind: WalletKind;
  color: WalletColor;
  balance: number;
  monthTransactionCount?: number;
  isTotal?: boolean;
  goalsBalance?: number;
  compact?: boolean;
  href?: string;
  className?: string;
};

export default function WalletCard({
  name,
  kind,
  color,
  balance,
  monthTransactionCount = 0,
  isTotal = false,
  goalsBalance = 0,
  compact = false,
  href,
  className,
}: WalletCardProps) {
  const Icon = WALLET_KIND_ICON[kind];
  const bgClass = isTotal ? 'bg-primary' : WALLET_BG_CLASS[color];

  const inner = (
    <div
      className={cn(
        'relative flex flex-col justify-between overflow-hidden rounded-card p-6 text-on-wallet select-none transition-[transform] ease-out hover:-translate-y-0.5',
        compact ? 'h-32 min-w-60 p-4' : isTotal ? 'h-56 min-w-80' : 'h-52 min-w-68',
        bgClass,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-wallet-shape"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -left-8 size-32 rounded-full bg-wallet-shape"
      />

      <div className="relative z-10 flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{name}</p>
          <p className={cn('mt-1 font-semibold tabular-nums', compact ? 'text-[22px] leading-7' : 'text-[30px] leading-9')}>
            {formatMoney(balance)}
          </p>
          {balance < 0 && <span className="mt-0.5 inline-block text-xs">Đang âm</span>}
        </div>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-wallet-shape-strong">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>

      {!compact && (
        <div className="relative z-10 grid grid-cols-2 gap-4 pt-2">
          <div>
            <p className="text-xs">{isTotal ? 'Bao gồm mục tiêu' : 'Loại'}</p>
            <p className="mt-0.5 text-sm font-medium">
              {isTotal ? formatMoney(goalsBalance) : WALLET_KIND_LABEL[kind]}
            </p>
          </div>
          <div>
            <p className="text-xs">Giao dịch tháng này</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">{monthTransactionCount}</p>
          </div>
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <a data-test="wallet-card-action"
        href={href}
        className="block shrink-0 rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {inner}
      </a>
    );
  }
  return inner;
}
