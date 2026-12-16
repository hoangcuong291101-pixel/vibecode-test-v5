import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { getProduct, listProducts, listSuppliers } from '../product-catalog/index';
import type { ProductItem, SupplierItem } from '../product-catalog/index';
import { createStockDoc, getLowStock } from './stock-api';
import { ApiError } from '../../core/api/client';
import { formatQty, formatVnd } from '../../core/utils/format';
import { navigate, useRoute } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import MoneyInput from '../../core/components/MoneyInput';
import QtyStepper from '../../core/components/QtyStepper';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import { Label } from '../../core/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

type DraftLine = {
  product: ProductItem;
  qty: number;
  unitCost: number | null;
};

export default function StockDocFormScreen() {
  const { current } = useWorkspace();
  const { query } = useRoute();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';

  const type: 'in' | 'out' = query.get('type') === 'out' && isOwner ? 'out' : 'in';
  const [reason, setReason] = useState<'purchase' | 'adjust_up' | 'damaged' | 'internal' | 'adjust_down'>(
    type === 'in' ? 'purchase' : 'damaged',
  );
  const [supplierId, setSupplierId] = useState<string>('');
  const [note, setNote] = useState('');
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);

  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<ProductItem[]>([]);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setReason(type === 'in' ? 'purchase' : 'damaged');
  }, [type]);

  useEffect(() => {
    if (!wsId) return;
    void listSuppliers(wsId).then(setSuppliers);
  }, [wsId]);

  useEffect(() => {
    if (!wsId) return;
    const pParam = Number(query.get('p'));
    if (pParam > 0) {
      void getProduct(wsId, pParam).then((p) => {
        setLines([{ product: p, qty: 1, unitCost: isOwner ? (p.costPrice ?? 0) : null }]);
      });
    } else if (query.get('low') === '1') {
      void getLowStock(wsId).then(async (res) => {
        const loaded: DraftLine[] = [];
        for (const item of res.items.slice(0, 20)) {
          const p = await getProduct(wsId, item.id);
          loaded.push({
            product: p,
            qty: Math.max(1, p.lowStockThreshold - p.stockQty + 1),
            unitCost: isOwner ? (p.costPrice ?? 0) : null,
          });
        }
        setLines(loaded);
      });
    }
  }, [wsId, query, isOwner]);

  const searchProducts = useCallback(async () => {
    if (!wsId || !searchQ.trim()) {
      setSearchResults([]);
      return;
    }
    const res = await listProducts(wsId, { q: searchQ.trim(), status: 'active', limit: 8 });
    setSearchResults(res.items);
  }, [wsId, searchQ]);

  useEffect(() => {
    const t = setTimeout(() => void searchProducts(), 200);
    return () => clearTimeout(t);
  }, [searchProducts]);

  function addProduct(p: ProductItem) {
    setLines((prev) => {
      if (prev.some((l) => l.product.id === p.id)) return prev;
      return [...prev, { product: p, qty: 1, unitCost: isOwner ? (p.costPrice ?? 0) : null }];
    });
    setSearchQ('');
    setSearchResults([]);
  }

  const hasOverStock = type === 'out' && lines.some((l) => l.qty > l.product.stockQty);
  const totalCost = lines.reduce((s, l) => s + l.qty * (l.unitCost ?? 0), 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!wsId || lines.length === 0 || hasOverStock) return;
    setSaving(true);
    try {
      const doc = await createStockDoc(wsId, {
        type,
        reason,
        supplierId: reason === 'purchase' && supplierId ? Number(supplierId) : null,
        note,
        lines: lines.map((l) => ({
          productId: l.product.id,
          qty: l.qty,
          ...(type === 'in' && reason === 'purchase' && l.unitCost !== null ? { unitCost: l.unitCost } : {}),
        })),
      });
      toast.success(`Đã lưu phiếu ${doc.code}.`);
      navigate(`/stock/docs?tab=${type}&id=${doc.id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không lưu được phiếu.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-[1200px] space-y-6">
      <PageHeader
        title={type === 'in' ? 'Tạo phiếu nhập kho' : 'Tạo phiếu xuất kho'}
        subtitle={type === 'in' ? 'Nhập hàng từ nhà cung cấp hoặc điều chỉnh tăng tồn.' : 'Xuất hàng hỏng, dùng nội bộ hoặc điều chỉnh giảm.'}
        actions={
          <Button data-test="stock-doc-form-screen-action-1" type="button" variant="outline" onClick={() => navigate(`/stock/docs?tab=${type}`)}>
            Quay lại
          </Button>
        }
      />

      <div className="grid gap-4 rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)] md:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="doc-reason">Lý do</Label>
          <select data-test="stock-doc-form-screen-action-2"
            id="doc-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value as typeof reason)}
            className="h-10 w-full rounded-[var(--radius-ui)] border border-input bg-field px-3 text-sm"
          >
            {type === 'in' ? (
              <>
                <option value="purchase">Nhập từ nhà cung cấp</option>
                {isOwner && <option value="adjust_up">Điều chỉnh tăng</option>}
              </>
            ) : (
              <>
                <option value="damaged">Hàng hỏng</option>
                <option value="internal">Dùng nội bộ</option>
                <option value="adjust_down">Điều chỉnh giảm</option>
              </>
            )}
          </select>
        </div>

        {type === 'in' && reason === 'purchase' && (
          <div className="space-y-1.5">
            <Label htmlFor="doc-supplier">Nhà cung cấp</Label>
            <select data-test="stock-doc-form-screen-action-3"
              id="doc-supplier"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-ui)] border border-input bg-field px-3 text-sm"
            >
              <option value="">Chọn nhà cung cấp</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="doc-note">Ghi chú</Label>
          <Input id="doc-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú phiếu…" />
        </div>
      </div>

      <div className="space-y-4 rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="relative max-w-md">
          <Input
            data-test="stock-doc-product-search"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Tìm sản phẩm theo tên hoặc mã SKU để thêm dòng…"
          />
          {searchResults.length > 0 && (
            <div className="absolute z-20 mt-1 w-full rounded-[var(--radius-ui)] border border-border bg-surface p-1 shadow-lg">
              {searchResults.map((p) => (
                <button data-test="stock-doc-form-screen-action-4"
                  key={p.id}
                  type="button"
                  onClick={() => addProduct(p)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--color-hover)]"
                >
                  <span>
                    <span className="font-medium">{p.name}</span>{' '}
                    <span className="text-xs text-muted-foreground">({p.sku})</span>
                  </span>
                  <span className="text-xs text-muted-foreground">Tồn {formatQty(p.stockQty, p.unit)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
              <TableHead>Sản phẩm</TableHead>
              <TableHead className="text-right">Tồn hiện tại</TableHead>
              <TableHead className="text-center">Số lượng</TableHead>
              {type === 'in' && isOwner && <TableHead className="text-right">Giá nhập</TableHead>}
              {isOwner && <TableHead className="text-right">Thành tiền</TableHead>}
              <TableHead className="text-right">Xoá</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((l) => {
              const over = type === 'out' && l.qty > l.product.stockQty;
              return (
                <TableRow key={l.product.id} className={over ? 'bg-[var(--color-danger-soft)]' : ''}>
                  <TableCell>
                    <div className="font-medium">{l.product.name}</div>
                    <div className="text-xs text-muted-foreground">{l.product.sku}</div>
                    {over && (
                      <div className="text-xs font-medium text-danger">
                        Chỉ còn {l.product.stockQty} {l.product.unit}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatQty(l.product.stockQty, l.product.unit)}
                  </TableCell>
                  <TableCell className="text-center">
                    <QtyStepper
                      value={l.qty}
                      onChange={(qty) =>
                        setLines((prev) =>
                          prev.map((item) => (item.product.id === l.product.id ? { ...item, qty } : item)),
                        )
                      }
                    />
                  </TableCell>
                  {type === 'in' && isOwner && (
                    <TableCell className="text-right">
                      <MoneyInput
                        className="ml-auto w-32"
                        value={l.unitCost}
                        onChange={(unitCost) =>
                          setLines((prev) =>
                            prev.map((item) => (item.product.id === l.product.id ? { ...item, unitCost } : item)),
                          )
                        }
                      />
                    </TableCell>
                  )}
                  {isOwner && (
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatVnd(l.qty * (l.unitCost ?? 0))}
                    </TableCell>
                  )}
                  <TableCell className="text-right">
                    <Button data-test="stock-doc-form-screen-action-5"
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Xoá ${l.product.name}`}
                      onClick={() => setLines((prev) => prev.filter((item) => item.product.id !== l.product.id))}
                    >
                      <Trash2 className="size-4 text-danger" aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <div className="text-sm text-muted-foreground">
            {isOwner && (
              <span>
                Tổng tiền: <b className="text-base text-foreground tabular-nums">{formatVnd(totalCost)}</b>
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <Button data-test="stock-doc-form-screen-action-6" type="button" variant="outline" onClick={() => navigate(`/stock/docs?tab=${type}`)}>
              Huỷ
            </Button>
            <Button
              data-test="stock-doc-submit"
              type="submit"
              disabled={saving || lines.length === 0 || hasOverStock}
            >
              {saving ? 'Đang lưu…' : 'Lưu phiếu'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
