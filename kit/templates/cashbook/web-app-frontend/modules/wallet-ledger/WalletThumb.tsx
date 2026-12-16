import type { WalletColor } from 'backend/contract';
import { cn } from '../../core/lib/utils';
import { WALLET_BG_CLASS } from './wallet-style';

export default function WalletThumb({ color, className }: { color: WalletColor; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('relative inline-block h-10 w-16 shrink-0 overflow-hidden rounded-[12px]', WALLET_BG_CLASS[color], className)}
    >
      <span className="absolute -top-3 -right-3 size-8 rounded-full bg-wallet-shape" />
    </span>
  );
}
