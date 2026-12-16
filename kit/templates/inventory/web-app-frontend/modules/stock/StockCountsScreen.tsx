import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { listCategories } from '../product-catalog/index';
import type { CategoryItem } from '../product-catalog/index';
import { createStockCount, listStockCounts } from './stock-counts-api';
import type { StockCountItem } from './stock-counts-api';
import { ApiError } from '../../core/api/client';
import { formatDateTimeVn } from '../../core/utils/format';
import { navigate } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import DataCard from '../../core/components/DataCard';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import { StatusPill } from '../product-catalog/index';
import EmptyState from '../../core/components/EmptyState';
import { Button } from '../../core/components/ui/button';
import { Label } from '../../core/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

export default function StockCountsScreen() {
  const { current } = useWorkspace();
  const wsId = current?.id;

  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'balanced' | 'cancelled'>('all');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<StockCountItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [note, setNote] = useState('');
  const [scope, setScope] = useState<'category' | 'all' | 'none'>('all');
  const [categoryId, setCategoryId] = useState<string>('');
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!wsId) return;
    setLoading(true);
    try {
      const [res, cats] = await Promise.all([
        listStockCounts(wsId, { status: statusFilter === 'all' ? undefined : statusFilter, page }),
        listCategories(wsId),
      ]);
      setItems(res.items);
      setTotal(res.total);
      setCategories(cats);
    } finally {
      setLoading(false);
    }
  }, [wsId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!wsId) return;
    setCreating(true);
    try {
      const created = await createStockCount(wsId, {
        note,
        scope,
        categoryId: scope === 'category' && categoryId ? Number(categoryId) : null,
      });
      setSheetOpen(false);
      navigate(`/stock/counts/edit?id=${created.id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không tạo được phiếu kiểm.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kiểm kho"
        subtitle="Kiểm đếm tồn thực tế trên kệ và cân bằng chênh lệch."
        actions={
          <Button data-test="stock-counts-add" onClick={() => setSheetOpen(true)}>
            <Plus className="mr-1.5 size-4" aria-hidden="true" />
            Tạo phiếu kiểm
          </Button>
        }
      />

      <DataCard
        page={page}
        total={total}
        onPageChange={setPage}
        toolbar={
          <div className="flex flex-wrap gap-2">
            {(['all', 'draft', 'balanced', 'cancelled'] as const).map((st) => (
              <button data-test="stock-counts-screen-action-1"
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-[var(--color-primary-soft)] text-primary'
                    : 'bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {st === 'all'
                  ? 'Tất cả'
                  : st === 'draft'
                    ? 'Đang kiểm'
                    : st === 'balanced'
                      ? 'Đã cân bằng'
                      : 'Đã huỷ'}
              </button>
            ))}
          </div>
        }
      >
        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Đang tải…</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="Chưa có phiếu kiểm nào"
            hint='Bấm "Tạo phiếu kiểm" để đếm hàng trên kệ.'
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                <TableHead>Mã phiếu</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead>Ghi chú</TableHead>
                <TableHead className="text-right">Đã đếm</TableHead>
                <TableHead className="text-right">Lệch tăng</TableHead>
                <TableHead className="text-right">Lệch giảm</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Người tạo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((c) => (
                <TableRow
                  key={c.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/stock/counts/edit?id=${c.id}`)}
                >
                  <TableCell className="font-medium text-primary">{c.code}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTimeVn(c.createdAt)}</TableCell>
                  <TableCell>{c.note || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {c.countedCount}/{c.lineCount}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums text-success">
                    {c.plusQty > 0 ? `+${c.plusQty}` : '0'}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums text-danger">
                    {c.minusQty > 0 ? `-${c.minusQty}` : '0'}
                  </TableCell>
                  <TableCell>
                    <StatusPill
                      tone={c.status === 'balanced' ? 'success' : c.status === 'draft' ? 'primary' : 'muted'}
                    >
                      {c.status === 'balanced' ? 'Đã cân bằng' : c.status === 'draft' ? 'Đang kiểm' : 'Đã huỷ'}
                    </StatusPill>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{c.createdBy}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>

      <RightSheet open={sheetOpen} onOpenChange={setSheetOpen} title="Tạo phiếu kiểm kho">
        <form onSubmit={handleCreate} className="space-y-4">
          <TextField
            id="count-note"
            label="Ghi chú"
            placeholder="Ví dụ: Kiểm kệ đồ uống cuối tháng"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="space-y-2">
            <Label>Phạm vi sản phẩm</Label>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input data-test="stock-counts-screen-action-2"
                  type="radio"
                  name="scope"
                  checked={scope === 'category'}
                  onChange={() => setScope('category')}
                />
                Theo danh mục
              </label>
              {scope === 'category' && (
                <select data-test="stock-counts-screen-action-3"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-10 w-full rounded-[var(--radius-ui)] border border-input bg-field px-3 text-sm"
                >
                  <option value="">Chọn danh mục</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              )}
              <label className="flex items-center gap-2 text-sm">
                <input
                  data-test="new-count-all"
                  type="radio"
                  name="scope"
                  checked={scope === 'all'}
                  onChange={() => setScope('all')}
                />
                Tất cả sản phẩm đang bán
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input data-test="stock-counts-screen-action-4"
                  type="radio"
                  name="scope"
                  checked={scope === 'none'}
                  onChange={() => setScope('none')}
                />
                Tự chọn sau
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button data-test="stock-counts-screen-action-5" type="button" variant="outline" onClick={() => setSheetOpen(false)}>
              Đóng
            </Button>
            <Button
              data-test="new-count-submit"
              type="submit"
              disabled={creating || (scope === 'category' && !categoryId)}
            >
              {creating ? 'Đang tạo…' : 'Tạo phiếu kiểm'}
            </Button>
          </div>
        </form>
      </RightSheet>
    </div>
  );
}
