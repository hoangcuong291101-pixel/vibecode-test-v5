import { useCallback, useEffect, useState } from 'react';
import { Search, ShoppingBag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { listCategories, listProducts } from '../product-catalog/index';
import type { CategoryItem, ProductItem } from '../product-catalog/index';
import { createOrder } from './orders-api';
import type { OrderDetail } from './orders-api';
import { ApiError } from '../../core/api/client';
import { formatQty, formatVnd } from '../../core/utils/format';
import { navigate } from '../../core/router';
import { computeCashChange, computeDiscountVnd, computeOrderTotal } from './pos-calc';
import CustomerPicker from './CustomerPicker';
import type { SelectedCustomer } from './CustomerPicker';
import PrintPreviewDialog from './PrintPreviewDialog';
import LetterAvatar from '../../core/components/LetterAvatar';
import { StockBadge } from '../product-catalog/index';
import MoneyInput from '../../core/components/MoneyInput';
import QtyStepper from '../../core/components/QtyStepper';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../core/components/ui/dialog';

type CartItem = {
  product: ProductItem;
  qty: number;
};

export default function PosScreen() {
  const { current } = useWorkspace();
  const wsId = current?.id;

  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customer, setCustomer] = useState<SelectedCustomer | null>(null);
  const [discountMode, setDiscountMode] = useState<'vnd' | 'pct'>('vnd');
  const [discountRaw, setDiscountRaw] = useState<number | null>(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer'>('cash');
  const [cashGiven, setCashGiven] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [doneOrder, setDoneOrder] = useState<{ order: OrderDetail; cashGiven?: number } | null>(null);
  const [printOpen, setPrintOpen] = useState(false);

  const loadProducts = useCallback(async () => {
    if (!wsId) return;
    const [prodRes, catRes] = await Promise.all([
      listProducts(wsId, { q, status: 'active', categoryId, limit: 60 }),
      listCategories(wsId),
    ]);
    setProducts(prodRes.items);
    setCategories(catRes);
  }, [wsId, q, categoryId]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  function addToCart(p: ProductItem) {
    if (p.stockQty <= 0) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === p.id);
      if (existing) {
        if (existing.qty >= p.stockQty) {
          toast.error(`Chỉ còn ${p.stockQty} ${p.unit}.`);
          return prev;
        }
        return prev.map((c) => (c.product.id === p.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { product: p, qty: 1 }];
    });
  }

  const subtotal = cart.reduce((s, c) => s + c.qty * c.product.salePrice, 0);
  const discountVnd = computeDiscountVnd(subtotal, discountMode, discountRaw);
  const total = computeOrderTotal(subtotal, discountVnd);
  const change = computeCashChange(paymentMethod, cashGiven, total);

  async function handleCheckout() {
    if (!wsId || cart.length === 0) return;
    setSaving(true);
    try {
      const order = await createOrder(wsId, {
        lines: cart.map((c) => ({ productId: c.product.id, qty: c.qty })),
        discount: discountVnd,
        paymentMethod,
        customerId: customer?.id ?? null,
        note,
      });
      toast.success(`Đã tạo đơn ${order.code}.`);
      setDoneOrder({
        order,
        cashGiven: paymentMethod === 'cash' && cashGiven !== null ? cashGiven : undefined,
      });
      setCart([]);
      setCustomer(null);
      setDiscountRaw(0);
      setCashGiven(null);
      setNote('');
      await loadProducts();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không tạo được đơn.');
      await loadProducts();
    } finally {
      setSaving(false);
    }
  }

  if (!wsId) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo tên hoặc mã SKU…"
              className="rounded-full pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button data-test="pos-screen-action-1"
              type="button"
              onClick={() => setCategoryId(undefined)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                categoryId === undefined
                  ? 'bg-[var(--primary-bg)] text-on-primary'
                  : 'bg-card text-foreground border border-border'
              }`}
            >
              Tất cả
            </button>
            {categories.map((c) => (
              <button data-test="pos-screen-action-2"
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  categoryId === c.id
                    ? 'bg-[var(--primary-bg)] text-on-primary'
                    : 'bg-card text-foreground border border-border'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => {
            const out = p.stockQty <= 0;
            return (
              <button
                key={p.id}
                type="button"
                data-test="pos-product-card"
                disabled={out}
                onClick={() => addToCart(p)}
                className={`flex flex-col justify-between rounded-[var(--radius-card)] border border-border p-4 text-left transition-colors ${
                  out
                    ? 'cursor-not-allowed bg-[var(--color-hover)] text-muted-foreground'
                    : 'bg-card shadow-[var(--shadow-card)] hover:border-[var(--primary-bg)]'
                }`}
              >
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <LetterAvatar name={p.name} seed={p.categoryId ?? p.id} size="md" />
                    <StockBadge stockQty={p.stockQty} threshold={p.lowStockThreshold} />
                  </div>
                  <div className="line-clamp-2 text-[15px] font-medium text-foreground">{p.name}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{p.sku}</div>
                </div>
                <div className="mt-3 pt-2 border-t border-border/60">
                  <div className="text-base font-semibold text-primary tabular-nums">{formatVnd(p.salePrice)}</div>
                  <div className="text-xs text-muted-foreground">Còn {formatQty(p.stockQty, p.unit)}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <aside className="flex flex-col rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)] lg:h-[calc(100dvh-8.5rem)]">
        <div className="space-y-3 border-b border-border pb-4">
          <h2 className="text-lg font-semibold">Đơn hàng</h2>
          <CustomerPicker workspaceId={wsId} value={customer} onChange={setCustomer} />
        </div>

        <div className="flex-1 overflow-y-auto py-3">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center text-muted-foreground">
              <ShoppingBag className="mb-2 size-8 opacity-40" aria-hidden="true" />
              <p className="text-sm">Chưa có sản phẩm nào. Chọn sản phẩm bên trái để thêm vào đơn.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map((c) => (
                <div key={c.product.id} className="rounded-[var(--radius-ui)] border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{c.product.name}</div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {formatVnd(c.product.salePrice)} / {c.product.unit}
                      </div>
                    </div>
                    <button data-test="pos-screen-action-3"
                      type="button"
                      aria-label={`Xoá ${c.product.name}`}
                      onClick={() => setCart((prev) => prev.filter((item) => item.product.id !== c.product.id))}
                      className="text-muted-foreground hover:text-danger"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <QtyStepper
                      value={c.qty}
                      max={c.product.stockQty}
                      onChange={(qty) =>
                        setCart((prev) =>
                          prev.map((item) => (item.product.id === c.product.id ? { ...item, qty } : item)),
                        )
                      }
                    />
                    <span className="font-semibold tabular-nums">{formatVnd(c.qty * c.product.salePrice)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Tạm tính</span>
            <span className="tabular-nums">{formatVnd(subtotal)}</span>
          </div>

          <div className="flex items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Giảm giá</span>
              <button data-test="pos-screen-action-4"
                type="button"
                onClick={() => {
                  setDiscountMode((m) => (m === 'vnd' ? 'pct' : 'vnd'));
                  setDiscountRaw(0);
                }}
                className="rounded border border-border px-1.5 py-0.5 text-xs font-medium"
              >
                {discountMode === 'vnd' ? 'đ' : '%'}
              </button>
            </div>
            <MoneyInput className="w-32 h-8 text-sm" value={discountRaw} onChange={setDiscountRaw} />
          </div>

          <div className="flex items-baseline justify-between">
            <span className="font-medium">Khách cần trả</span>
            <span data-test="pos-cart-total" className="text-2xl font-semibold text-primary tabular-nums">
              {formatVnd(total)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button data-test="pos-screen-action-5"
              type="button"
              onClick={() => setPaymentMethod('cash')}
              className={`h-9 rounded-[var(--radius-ui)] border text-sm font-medium transition-colors ${
                paymentMethod === 'cash'
                  ? 'border-[var(--primary-bg)] bg-[var(--color-primary-soft)] text-primary'
                  : 'border-border bg-field text-foreground'
              }`}
            >
              Tiền mặt
            </button>
            <button data-test="pos-screen-action-6"
              type="button"
              onClick={() => setPaymentMethod('transfer')}
              className={`h-9 rounded-[var(--radius-ui)] border text-sm font-medium transition-colors ${
                paymentMethod === 'transfer'
                  ? 'border-[var(--primary-bg)] bg-[var(--color-primary-soft)] text-primary'
                  : 'border-border bg-field text-foreground'
              }`}
            >
              Chuyển khoản
            </button>
          </div>

          {paymentMethod === 'cash' && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">Khách đưa</span>
              <MoneyInput className="w-32 h-8 text-sm" value={cashGiven} onChange={setCashGiven} />
            </div>
          )}
          {paymentMethod === 'cash' && cashGiven !== null && cashGiven > total && (
            <div className="flex justify-between text-sm font-medium text-success">
              <span>Tiền thừa</span>
              <span className="tabular-nums">{formatVnd(change)}</span>
            </div>
          )}

          <Button
            data-test="pos-checkout-submit"
            type="button"
            className="h-12 w-full text-base"
            disabled={saving || cart.length === 0}
            onClick={() => void handleCheckout()}
          >
            {saving ? 'Đang lưu…' : 'Thanh toán'}
          </Button>
        </div>
      </aside>

      <Dialog
        open={!!doneOrder}
        onOpenChange={(o) => {
          if (!o) setDoneOrder(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đã tạo đơn {doneOrder?.order.code}</DialogTitle>
          </DialogHeader>
          {doneOrder && (
            <div className="space-y-4">
              <div className="space-y-1 rounded-[var(--radius-ui)] border border-border p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tổng cộng</span>
                  <span className="text-lg font-semibold tabular-nums">{formatVnd(doneOrder.order.total)}</span>
                </div>
                {doneOrder.order.customerName && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Khách hàng</span>
                    <span>{doneOrder.order.customerName}</span>
                  </div>
                )}
                {doneOrder.cashGiven !== undefined && doneOrder.cashGiven >= doneOrder.order.total && (
                  <div className="flex justify-between text-success">
                    <span>Tiền thừa</span>
                    <span className="tabular-nums">{formatVnd(doneOrder.cashGiven - doneOrder.order.total)}</span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button data-test="pos-screen-action-7"
                  variant="outline"
                  onClick={() => {
                    const id = doneOrder.order.id;
                    setDoneOrder(null);
                    navigate(`/sales?id=${id}`);
                  }}
                >
                  Xem đơn
                </Button>
                <Button data-test="pos-screen-action-8" variant="outline" onClick={() => setDoneOrder(null)}>
                  Tạo đơn mới
                </Button>
                <Button
                  data-test="pos-done-print"
                  onClick={() => setPrintOpen(true)}
                >
                  In phiếu
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <PrintPreviewDialog
        open={printOpen}
        onOpenChange={setPrintOpen}
        orderId={doneOrder?.order.id ?? null}
        cashGiven={doneOrder?.cashGiven}
      />
    </div>
  );
}
