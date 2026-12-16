import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { getOrder } from './orders-api';
import type { OrderDetail } from './orders-api';
import { getShopSettings } from './shop-settings-api';
import type { ShopSettings } from './shop-settings-api';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import ReceiptView from './ReceiptView';
import { Button } from '../../core/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../core/components/ui/dialog';
import '../../core/styles/print.css';

export default function PrintPreviewDialog({
  open,
  onOpenChange,
  orderId,
  cashGiven,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderId: number | null;
  cashGiven?: number;
}) {
  const { current } = useWorkspace();
  const wsId = current?.id;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [size, setSize] = useState<'a5' | 'k80'>('k80');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function load() {
    if (!wsId || !orderId) return;
    setLoading(true);
    setError(false);
    try {
      const [o, s] = await Promise.all([getOrder(wsId, orderId), getShopSettings(wsId)]);
      setOrder(o);
      setSettings(s);
      setSize(s.receiptSize);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open && orderId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload receipt when dialog opens or orderId changes
  }, [open, orderId]);

  function handlePrint() {
    window.print();
  }

  const printPortalTarget =
    typeof document !== 'undefined'
      ? (document.getElementById('print-root') ??
        (() => {
          const el = document.createElement('div');
          el.id = 'print-root';
          document.body.appendChild(el);
          return el;
        })())
      : null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent data-test="print-preview-dialog" className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Xem trước phiếu in</DialogTitle>
          </DialogHeader>

          <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <div className="inline-flex rounded-[var(--radius-ui)] border border-border p-0.5">
              <button data-test="print-preview-dialog-action-1"
                type="button"
                onClick={() => setSize('k80')}
                className={`rounded-md px-3 py-1 text-sm font-medium ${
                  size === 'k80' ? 'bg-[var(--primary-bg)] text-on-primary' : 'text-foreground'
                }`}
              >
                K80 (80 mm)
              </button>
              <button data-test="print-preview-dialog-action-2"
                type="button"
                onClick={() => setSize('a5')}
                className={`rounded-md px-3 py-1 text-sm font-medium ${
                  size === 'a5' ? 'bg-[var(--primary-bg)] text-on-primary' : 'text-foreground'
                }`}
              >
                A5
              </button>
            </div>
            <div className="flex gap-2">
              <Button data-test="print-preview-dialog-action-3" variant="outline" onClick={() => onOpenChange(false)}>
                Đóng
              </Button>
              <Button data-test="print-preview-dialog-action-4" disabled={!order || !settings} onClick={handlePrint}>
                <Printer className="mr-1.5 size-4" aria-hidden="true" />
                In
              </Button>
            </div>
          </div>

          <div className="py-4">
            {loading ? (
              <p className="py-12 text-center text-sm text-muted-foreground">Đang tải phiếu…</p>
            ) : error ? (
              <div className="py-10 text-center">
                <p className="text-sm text-danger">Không tải được phiếu. Vui lòng thử lại.</p>
                <Button data-test="print-preview-dialog-action-5" className="mt-3" variant="outline" onClick={() => void load()}>
                  Thử lại
                </Button>
              </div>
            ) : (
              order &&
              settings && (
                <ReceiptView
                  order={order}
                  shopName={current?.name ?? ''}
                  settings={settings}
                  size={size}
                  cashGiven={cashGiven}
                />
              )
            )}
          </div>
        </DialogContent>
      </Dialog>

      {open &&
        order &&
        settings &&
        printPortalTarget &&
        createPortal(
          <ReceiptView
            order={order}
            shopName={current?.name ?? ''}
            settings={settings}
            size={size}
            cashGiven={cashGiven}
          />,
          printPortalTarget,
        )}
    </>
  );
}
