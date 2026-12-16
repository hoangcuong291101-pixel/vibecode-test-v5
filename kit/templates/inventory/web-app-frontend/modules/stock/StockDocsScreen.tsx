import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { cancelStockDoc, getStockDoc, listStockDocs } from './stock-api';
import type { StockDocDetail, StockDocItem } from './stock-api';
import { ApiError } from '../../core/api/client';
import { formatDateTimeVn, formatQty, formatVnd } from '../../core/utils/format';
import { navigate, useRoute } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import DataCard from '../../core/components/DataCard';
import RightSheet from '../../core/components/RightSheet';
import { StatusPill } from '../product-catalog/index';
import EmptyState from '../../core/components/EmptyState';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import { Button } from '../../core/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

const REASON_LABELS: Record<string, string> = {
  purchase: 'Nhập từ nhà cung cấp',
  adjust_up: 'Điều chỉnh tăng',
  damaged: 'Hàng hỏng',
  internal: 'Dùng nội bộ',
  adjust_down: 'Điều chỉnh giảm',
};

export default function StockDocsScreen() {
  const { current } = useWorkspace();
  const { query } = useRoute();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';

  const activeTab = query.get('tab') === 'out' ? 'out' : 'in';
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<StockDocItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<StockDocDetail | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const load = useCallback(async () => {
    if (!wsId) return;
    setLoading(true);
    try {
      const res = await listStockDocs(wsId, { type: activeTab, q, page });
      setItems(res.items);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [wsId, activeTab, q, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = useCallback(
    async (id: number) => {
      if (!wsId) return;
      try {
        setDetail(await getStockDoc(wsId, id));
      } catch {
        toast.error('Không tải được chi tiết phiếu.');
      }
    },
    [wsId],
  );

  useEffect(() => {
    const idParam = Number(query.get('id'));
    if (idParam > 0) void openDetail(idParam);
  }, [query, openDetail]);

  async function handleCancelDoc() {
    if (!wsId || !detail) return;
    try {
      const updated = await cancelStockDoc(wsId, detail.id);
      setDetail(updated);
      setConfirmCancel(false);
      toast.success('Đã huỷ phiếu.');
      await load();
    } catch (err) {
      setConfirmCancel(false);
      toast.error(err instanceof ApiError ? err.message : 'Không huỷ được phiếu.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Phiếu kho"
        subtitle="Quản lý phiếu nhập từ nhà cung cấp, phiếu xuất và điều chỉnh kho."
        actions={
          <div className="flex gap-2">
            <Button data-test="stock-docs-screen-action-1" onClick={() => navigate('/stock/new?type=in')}>
              <Plus className="mr-1.5 size-4" aria-hidden="true" />
              Tạo phiếu nhập
            </Button>
            {isOwner && (
              <Button data-test="stock-docs-screen-action-2" variant="outline" onClick={() => navigate('/stock/new?type=out')}>
                <Plus className="mr-1.5 size-4" aria-hidden="true" />
                Tạo phiếu xuất
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setPage(1);
          navigate(v === 'out' ? '/stock/docs?tab=out' : '/stock/docs');
        }}
      >
        <TabsList>
          <TabsTrigger value="in" aria-controls={undefined}>Phiếu nhập</TabsTrigger>
          <TabsTrigger value="out" aria-controls={undefined}>Phiếu xuất</TabsTrigger>
        </TabsList>
      </Tabs>

      <DataCard
        search={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Tìm mã phiếu, ghi chú…"
        page={page}
        total={total}
        onPageChange={setPage}
      >
        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Đang tải…</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="Chưa có phiếu nào"
            hint='Bấm "Tạo phiếu nhập" để nhập hàng lần đầu.'
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                <TableHead>Mã phiếu</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead>Lý do</TableHead>
                <TableHead>Nguồn</TableHead>
                <TableHead className="text-right">Số dòng</TableHead>
                {isOwner && <TableHead className="text-right">Tổng tiền</TableHead>}
                <TableHead>Người tạo</TableHead>
                <TableHead>Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((d) => (
                <TableRow key={d.id} className="cursor-pointer" onClick={() => void openDetail(d.id)}>
                  <TableCell className="font-medium text-primary">{d.code}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTimeVn(d.createdAt)}</TableCell>
                  <TableCell>{REASON_LABELS[d.reason] ?? d.reason}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {d.supplier?.name || (d.note.startsWith('Cân bằng kho theo ') ? d.note.replace('Cân bằng kho theo ', 'Kiểm kho ') : '—')}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{d.lineCount}</TableCell>
                  {isOwner && (
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatVnd(d.totalCost ?? 0)}
                    </TableCell>
                  )}
                  <TableCell className="text-muted-foreground">{d.createdBy}</TableCell>
                  <TableCell>
                    <StatusPill tone={d.status === 'done' ? 'success' : 'muted'}>
                      {d.status === 'done' ? 'Hoàn thành' : 'Đã huỷ'}
                    </StatusPill>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>

      <RightSheet
        open={!!detail}
        onOpenChange={(o) => {
          if (!o) setDetail(null);
        }}
        title={detail ? `Phiếu ${detail.code}` : 'Chi tiết phiếu'}
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 rounded-[var(--radius-ui)] border border-border p-4 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">Loại phiếu</div>
                <div className="font-medium">{REASON_LABELS[detail.reason] ?? detail.reason}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Trạng thái</div>
                <StatusPill tone={detail.status === 'done' ? 'success' : 'muted'}>
                  {detail.status === 'done' ? 'Hoàn thành' : 'Đã huỷ'}
                </StatusPill>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Ngày tạo</div>
                <div>{formatDateTimeVn(detail.createdAt)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Người tạo</div>
                <div>{detail.createdBy}</div>
              </div>
              {detail.supplier && (
                <div className="col-span-2">
                  <div className="text-xs text-muted-foreground">Nhà cung cấp</div>
                  <div className="font-medium">{detail.supplier.name}</div>
                </div>
              )}
              {detail.note && (
                <div className="col-span-2">
                  <div className="text-xs text-muted-foreground">Ghi chú</div>
                  <div>{detail.note}</div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Danh sách hàng hoá</h3>
              <div className="divide-y divide-border rounded-[var(--radius-ui)] border border-border">
                {detail.lines.map((l) => (
                  <div key={l.productId} className="flex items-center justify-between p-3 text-sm">
                    <div>
                      <div className="font-medium">{l.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {l.sku} · {formatQty(l.qty, l.unit)}
                      </div>
                    </div>
                    {isOwner && l.unitCost !== undefined && (
                      <div className="text-right tabular-nums">
                        <div className="font-medium">{formatVnd(l.qty * l.unitCost)}</div>
                        <div className="text-xs text-muted-foreground">{formatVnd(l.unitCost)}/{l.unit}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {isOwner && detail.totalCost !== undefined && (
                <div className="flex justify-between pt-2 text-base font-semibold">
                  <span>Tổng giá trị</span>
                  <span className="tabular-nums">{formatVnd(detail.totalCost)}</span>
                </div>
              )}
            </div>

            {isOwner && detail.status === 'done' && (
              <Button data-test="stock-docs-screen-action-3" variant="destructive" className="w-full" onClick={() => setConfirmCancel(true)}>
                Huỷ phiếu
              </Button>
            )}
          </div>
        )}
      </RightSheet>

      <ConfirmDialog
        open={confirmCancel}
        title={`Huỷ phiếu ${detail?.code ?? ''}?`}
        message="Tồn kho sẽ được trả lại như trước khi tạo phiếu. Không hoàn tác được."
        confirmLabel="Huỷ phiếu"
        destructive
        onCancel={() => setConfirmCancel(false)}
        onConfirm={handleCancelDoc}
      />
    </div>
  );
}
