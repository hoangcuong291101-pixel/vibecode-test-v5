import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { getLowStock } from '../stock/index';
import type { LowStockItem } from '../stock/index';
import { formatQty } from '../../core/utils/format';
import { navigate } from '../../core/router';
import { StockBadge } from '../product-catalog/index';
import { Button } from '../../core/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../../core/components/ui/popover';

export default function StockAlertBell() {
  const { current } = useWorkspace();
  const wsId = current?.id;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<LowStockItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    if (!wsId) return;
    void getLowStock(wsId).then((res) => {
      setItems(res.items);
      setTotalCount(res.outCount + res.lowCount);
    });
  }, [wsId, open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-test="stock-alert-bell"
          className="relative grid size-10 place-items-center rounded-full border border-border bg-surface text-foreground transition-colors hover:bg-[var(--color-hover)]"
        >
          <Bell className="size-4" aria-hidden="true" />
          <span className="sr-only">Cảnh báo kho</span>
          {totalCount > 0 && (
            <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-[var(--primary-bg)] px-1 text-[11px] font-semibold text-on-primary tabular-nums">
              {totalCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Cảnh báo kho ({totalCount})</h3>
        </div>
        {items.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Tất cả sản phẩm đều đủ hàng.</p>
        ) : (
          <>
            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {items.slice(0, 8).map((p) => (
                <button data-test="stock-alert-bell-action-1"
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(`/stock?tab=ledger&p=${p.id}`);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-ui)] px-2 py-1.5 text-left text-sm hover:bg-[var(--color-hover)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {p.stockQty <= 0 ? 'Hết hàng' : `Còn ${formatQty(p.stockQty, p.unit)}`}
                    </div>
                  </div>
                  <StockBadge stockQty={p.stockQty} threshold={p.lowStockThreshold} />
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
              <Button data-test="stock-alert-bell-action-2"
                size="sm"
                onClick={() => {
                  setOpen(false);
                  navigate('/stock/new?type=in&low=1');
                }}
              >
                Tạo phiếu nhập cho các mặt hàng này
              </Button>
              <Button data-test="stock-alert-bell-action-3"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setOpen(false);
                  navigate('/stock?f=low');
                }}
              >
                Xem tồn kho
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
