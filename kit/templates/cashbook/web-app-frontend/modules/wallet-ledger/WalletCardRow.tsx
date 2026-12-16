import type { Wallet } from '../../core/api/cashbook-types';
import WalletCard from './WalletCard';

type WalletCardRowProps = {
  wallets: Wallet[];
  totalBalance?: number;
  goalsBalance?: number;
  showTotalCard?: boolean;
  compact?: boolean;
};

export default function WalletCardRow({
  wallets,
  totalBalance = 0,
  goalsBalance = 0,
  showTotalCard = true,
  compact = false,
}: WalletCardRowProps) {
  const activeWallets = wallets.filter((w) => !w.archived);
  const totalTxMonth = activeWallets.reduce((acc, w) => acc + w.monthTransactionCount, 0);

  return (
    <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
      {showTotalCard && (
        <div className="snap-start shrink-0">
          <WalletCard
            name="Tổng số dư"
            kind="other"
            color="w1"
            balance={totalBalance}
            goalsBalance={goalsBalance}
            monthTransactionCount={totalTxMonth}
            isTotal
            compact={compact}
            href="#/transactions"
          />
        </div>
      )}
      {activeWallets.map((w) => (
        <div key={w.id} className="snap-start shrink-0">
          <WalletCard
            id={w.id}
            name={w.name}
            kind={w.kind}
            color={w.color}
            balance={w.balance}
            monthTransactionCount={w.monthTransactionCount}
            compact={compact}
            href={`#/transactions?wallet=${w.id}`}
          />
        </div>
      ))}
    </div>
  );
}
