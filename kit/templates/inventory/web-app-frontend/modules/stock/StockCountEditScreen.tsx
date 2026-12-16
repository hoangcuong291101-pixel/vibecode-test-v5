import { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { listProducts } from '../product-catalog/index';
import type { ProductItem } from '../product-catalog/index';
import {
  addStockCountLines,
  balanceStockCount,
  cancelStockCount,
  getStockCount,
  removeStockCountLine,
  saveStockCountLines,
} from './stock-counts-api';
import type { StockCountDetail } from './stock-counts-api';
import { ApiError } from '../../core/api/client';
import { formatVnd } from '../../core/utils/format';
import { navigate, useRoute } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import LetterAvatar from '../../core/components/LetterAvatar';
import { StatusPill } from '../product-catalog/index';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

export default function StockCountEditScreen() {
  const { current } = useWorkspace();
  const { query } = useRoute();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';
  const countId = Number(query.get('id'));

  const [detail, setDetail] = useState<StockCountDetail | null>(null);
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [dirty, setDirty] = useState(false);
  const [filter, setFilter] = useState<'all' | 'uncounted' | 'diff' | 'match'>('all');
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<ProductItem[]>([]);
  const [confirmBalance, setConfirmBalance] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const load = useCallback(async () => {
    if (!wsId || !countId) return;
    try {
      const d = await getStockCount(wsId, countId);
      setDetail(d);
      const map: Record<number, string> = {};
      for (const l of d.lines) {
        map[l.productId] = l.countedQty === null ? '' : String(l.countedQty);
      }
      setCounts(map);
      setDirty(false);
    } catch {
      toast.error('Không tải được phiếu kiểm.');
    }
  }, [wsId, countId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!wsId || !searchQ.trim()) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(() => {
      void listProducts(wsId, { q: searchQ.trim(), status: 'active', limit: 6 }).then((r) =>
        setSearchResults(r.items),
      );
    }, 200);
    return () => clearTimeout(t);
  }, [wsId, searchQ]);

  if (!detail) {
    return <p className="p-8 text-center text-sm text-muted-foreground">Đang tải…</p>;
  }

  const isDraft = detail.status === 'draft';

  const computedLines = detail.lines.map((l) => {
    const raw = counts[l.productId] ?? '';
    const counted = raw === '' ? null : Number.parseInt(raw, 10);
    const diff = counted === null || Number.isNaN(counted) ? null : counted - l.systemQty;
    const diffVal = diff === null || l.unitCost === undefined ? null : diff * l.unitCost;
    return { ...l, counted, diff, diffVal };
  });

  const countedTotal = computedLines.filter((l) => l.counted !== null).length;
  const plusQty = computedLines.reduce((s, l) => s + (l.diff && l.diff > 0 ? l.diff : 0), 0);
  const minusQty = computedLines.reduce((s, l) => s + (l.diff && l.diff < 0 ? -l.diff : 0), 0);
  const diffValue = computedLines.reduce((s, l) => s + (l.diffVal ?? 0), 0);

  const visibleLines = computedLines.filter((l) => {
    if (filter === 'uncounted') return l.counted === null;
    if (filter === 'diff') return l.diff !== null && l.diff !== 0;
    if (filter === 'match') return l.diff === 0;
    return true;
  });

  async function saveCountsToServer(): Promise<boolean> {
    if (!wsId || !detail) return false;
    setSaving(true);
    try {
      const items = detail.lines.map((l) => {
        const raw = counts[l.productId] ?? '';
        const parsed = raw === '' ? null : Number.parseInt(raw, 10);
        return { productId: l.productId, countedQty: parsed === null || Number.isNaN(parsed) ? null : parsed };
      });
      if (items.length > 0) {
        const updated = await saveStockCountLines(wsId, detail.id, { items });
        setDetail(updated);
      }
      setDirty(false);
      toast.success('Đã lưu số đếm.');
      return true;
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không lưu được số đếm.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleBalance() {
    if (!wsId || !detail) return;
    if (dirty) {
      const ok = await saveCountsToServer();
      if (!ok) return;
    }
    try {
      const balanced = await balanceStockCount(wsId, detail.id);
      setDetail(balanced);
      setConfirmBalance(false);
      if (balanced.inDoc || balanced.outDoc) {
        const codes = [balanced.inDoc?.code, balanced.outDoc?.code].filter(Boolean).join(', ');
        toast.success(`Đã cân bằng kho. Tạo ${codes}.`);
      } else {
        toast.success('Tồn kho khớp, không cần điều chỉnh.');
      }
    } catch (err) {
      setConfirmBalance(false);
      toast.error(err instanceof ApiError ? err.message : 'Không cân bằng được kho.');
    }
  }

  async function handleCancel() {
    if (!wsId || !detail) return;
    try {
      const cancelled = await cancelStockCount(wsId, detail.id);
      setDetail(cancelled);
      setConfirmCancel(false);
      toast.success('Đã huỷ phiếu kiểm.');
    } catch (err) {
      setConfirmCancel(false);
      toast.error(err instanceof ApiError ? err.message : 'Không huỷ được phiếu kiểm.');
    }
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 pb-24">
      <PageHeader
        title={`Phiếu kiểm ${detail.code}`}
        subtitle={detail.note || 'Nhập số lượng đếm thực tế cho từng sản phẩm.'}
        actions={
          <div className="flex items-center gap-2">
            <StatusPill
              tone={detail.status === 'balanced' ? 'success' : detail.status === 'draft' ? 'primary' : 'muted'}
            >
              {detail.status === 'balanced' ? 'Đã cân bằng' : detail.status === 'draft' ? 'Đang kiểm' : 'Đã huỷ'}
            </StatusPill>
            <Button data-test="stock-count-edit-screen-action-1" variant="outline" onClick={() => navigate('/stock/counts')}>
              Danh sách
            </Button>
          </div>
        }
      />

      {detail.status === 'balanced' && (detail.inDoc || detail.outDoc) && (
        <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4 text-sm">
          <span>Phiếu điều chỉnh đã tạo:</span>
          {detail.inDoc && (
            <button data-test="stock-count-edit-screen-action-2"
              type="button"
              onClick={() => navigate(`/stock/docs?tab=in&id=${detail.inDoc!.id}`)}
              className="font-medium text-primary hover:underline"
            >
              {detail.inDoc.code}
            </button>
          )}
          {detail.outDoc && (
            <button data-test="stock-count-edit-screen-action-3"
              type="button"
              onClick={() => navigate(`/stock/docs?tab=out&id=${detail.outDoc!.id}`)}
              className="font-medium text-primary hover:underline"
            >
              {detail.outDoc.code}
            </button>
          )}
        </div>
      )}

      {isDraft && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4">
          <div className="relative w-full max-w-sm">
            <Input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Thêm sản phẩm vào phiếu…"
            />
            {searchResults.length > 0 && (
              <div className="absolute z-20 mt-1 w-full rounded-[var(--radius-ui)] border border-border bg-surface p-1 shadow-lg">
                {searchResults.map((p) => (
                  <button data-test="stock-count-edit-screen-action-4"
                    key={p.id}
                    type="button"
                    onClick={async () => {
                      if (!wsId) return;
                      const updated = await addStockCountLines(wsId, detail.id, { productIds: [p.id] });
                      setDetail(updated);
                      setSearchQ('');
                      setSearchResults([]);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--color-hover)]"
                  >
                    <span>{p.name}</span>
                    <span className="text-xs text-muted-foreground">{p.sku}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button data-test="stock-count-edit-screen-action-5"
            type="button"
            variant="outline"
            size="sm"
            onClick={async () => {
              if (!wsId) return;
              const updated = await addStockCountLines(wsId, detail.id, { all: true });
              setDetail(updated);
              toast.success('Đã thêm tất cả sản phẩm đang bán.');
            }}
          >
            Thêm tất cả sản phẩm
          </Button>
        </div>
      )}

      <div className="rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex flex-wrap gap-2">
          {(['all', 'uncounted', 'diff', 'match'] as const).map((f) => (
            <button data-test="stock-count-edit-screen-action-6"
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                filter === f
                  ? 'bg-[var(--color-primary-soft)] text-primary'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              {f === 'all'
                ? `Tất cả (${detail.lines.length})`
                : f === 'uncounted'
                  ? 'Chưa đếm'
                  : f === 'diff'
                    ? 'Lệch'
                    : 'Khớp'}
            </button>
          ))}
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
              <TableHead>Sản phẩm</TableHead>
              <TableHead className="text-right">Tồn hệ thống</TableHead>
              <TableHead className="text-right">Thực tế</TableHead>
              <TableHead className="text-right">Chênh lệch</TableHead>
              {isOwner && <TableHead className="text-right">Giá trị lệch</TableHead>}
              {isDraft && <TableHead className="text-right">Xoá</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleLines.map((l, idx) => (
              <TableRow key={l.productId}>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <LetterAvatar name={l.name} seed={l.productId} size="sm" />
                    <div>
                      <div className="font-medium">{l.name}</div>
                      <div className="text-xs text-muted-foreground">{l.sku}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {l.systemQty} {l.unit}
                </TableCell>
                <TableCell className="text-right">
                  {isDraft ? (
                    <Input
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      data-test="count-qty-input"
                      type="number"
                      min={0}
                      className="ml-auto w-24 text-right tabular-nums"
                      value={counts[l.productId] ?? ''}
                      onChange={(e) => {
                        setCounts((prev) => ({ ...prev, [l.productId]: e.target.value }));
                        setDirty(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          inputRefs.current[idx + 1]?.focus();
                        }
                      }}
                    />
                  ) : (
                    <span className="tabular-nums">{l.counted === null ? '—' : l.counted}</span>
                  )}
                </TableCell>
                <TableCell
                  className={`text-right font-semibold tabular-nums ${
                    l.diff === null || l.diff === 0
                      ? 'text-muted-foreground'
                      : l.diff > 0
                        ? 'text-success'
                        : 'text-danger'
                  }`}
                >
                  {l.diff === null ? '—' : l.diff > 0 ? `+${l.diff}` : l.diff}
                </TableCell>
                {isOwner && (
                  <TableCell className="text-right tabular-nums">
                    {l.diffVal === null ? '—' : formatVnd(l.diffVal)}
                  </TableCell>
                )}
                {isDraft && (
                  <TableCell className="text-right">
                    <Button data-test="stock-count-edit-screen-action-7"
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Xoá ${l.name}`}
                      onClick={async () => {
                        if (!wsId) return;
                        setDetail(await removeStockCountLine(wsId, detail.id, l.productId));
                      }}
                    >
                      <Trash2 className="size-4 text-danger" aria-hidden="true" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {isDraft && (
        <div className="fixed right-0 bottom-0 left-0 z-20 border-t border-border bg-surface px-6 py-3 lg:left-[264px]">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
              <span>
                Đã đếm <b>{countedTotal}/{detail.lines.length}</b>
              </span>
              <span className="text-success">Tăng +{plusQty}</span>
              <span className="text-danger">Giảm -{minusQty}</span>
              {isOwner && <span>Giá trị chênh: <b>{formatVnd(diffValue)}</b></span>}
            </div>
            <div className="flex gap-2">
              {isOwner && (
                <Button data-test="stock-count-edit-screen-action-8" type="button" variant="outline" className="text-danger" onClick={() => setConfirmCancel(true)}>
                  Huỷ phiếu kiểm
                </Button>
              )}
              <Button data-test="count-save" type="button" variant="outline" disabled={saving} onClick={() => void saveCountsToServer()}>
                {saving ? 'Đang lưu…' : 'Lưu số đếm'}
              </Button>
              {isOwner && (
                <Button data-test="count-balance" type="button" onClick={() => setConfirmBalance(true)}>
                  Cân bằng kho
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmBalance}
        title="Cân bằng kho?"
        message={`Tăng ${plusQty}, giảm ${minusQty}${isOwner ? `, giá trị chênh ${formatVnd(diffValue)}` : ''}. Dòng chưa đếm được bỏ qua.`}
        confirmLabel="Cân bằng kho"
        testPrefix="confirm-dialog"
        onCancel={() => setConfirmBalance(false)}
        onConfirm={handleBalance}
      />

      <ConfirmDialog
        open={confirmCancel}
        title={`Huỷ phiếu kiểm ${detail.code}?`}
        message="Phiếu kiểm bị huỷ sẽ không thể nhập thêm số đếm hay cân bằng."
        confirmLabel="Huỷ phiếu kiểm"
        destructive
        onCancel={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
      />
    </div>
  );
}
