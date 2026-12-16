import type { CategoryColor, CategoryIcon as CategoryIconKey } from 'backend/contract';
import CategoryIcon from '../../modules/wallet-ledger/CategoryIcon';
import { formatMoney } from '../helpers/money';
import { formatDateVi } from '../../modules/wallet-ledger/period';

type TopItem = {
  id: number;
  amount: number;
  date: string;
  note: string;
  walletName: string;
  categoryName: string;
  categoryColor: CategoryColor;
  categoryIcon: CategoryIconKey;
};

export default function TopList({ title, items }: { title: string; items: TopItem[] }) {
  return (
    <div className="rounded-card bg-card p-6 shadow-card">
      <h2 className="mb-4 text-lg font-semibold text-foreground">{title}</h2>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Chưa có khoản chi nào.</p>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-center gap-3">
                <CategoryIcon icon={item.categoryIcon} color={item.categoryColor} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{item.note || item.categoryName}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateVi(item.date)} · {item.walletName}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-expense">
                −{formatMoney(item.amount)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
