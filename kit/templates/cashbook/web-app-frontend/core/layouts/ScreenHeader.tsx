import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import ModeToggle from '../components/ModeToggle';
import { Button } from '../components/ui/button';
import { useQuickAdd } from '../../modules/wallet-ledger/QuickAddProvider';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  secondaryQuickAdd?: boolean;
  testId?: string;
};

export default function ScreenHeader({
  title,
  subtitle,
  actions,
  secondaryQuickAdd = false,
  testId = 'page-title',
}: ScreenHeaderProps) {
  const { openNew } = useQuickAdd();

  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 data-test={testId} className="text-[28px] leading-9 font-semibold text-foreground">
          {title}
        </h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {actions}
        <div className="hidden items-center gap-2 lg:flex">
          <ModeToggle />
          <Button
            type="button"
            data-test="header-add-tx"
            variant={secondaryQuickAdd ? 'outline' : 'default'}
            onClick={() => openNew()}
            className="h-12 gap-2.5 rounded-pill pr-5 pl-2"
          >
            <span
              className={
                secondaryQuickAdd
                  ? 'grid size-8 place-items-center rounded-full bg-hover text-foreground'
                  : 'grid size-8 place-items-center rounded-full bg-on-primary text-primary'
              }
            >
              <Plus className="size-4" />
            </span>
            <span>Giao dịch</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
