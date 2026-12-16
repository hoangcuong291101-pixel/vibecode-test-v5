import { useCallback, useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { cancelOrder, getOrder, listOrders } from './orders-api';
import type { OrderDetail, OrderItem } from './orders-api';
import { ApiError } from '../../core/api/client';
import { formatDateTimeVn, formatPhone, formatVnd } from '../../core/utils/format';
import { navigate, useRoute } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import DataCard from '../../core/components/DataCard';
import RightSheet from '../../core/components/RightSheet';
import PrintPreviewDialog from './PrintPreviewDialog';
import { StatusPill } from '../product-catalog/index';
import EmptyState from '../../core/components/EmptyState';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../core/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

export default function OrdersScreen() {
  const { current } = useWorkspace();
  const { query } = useRoute();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';

  const customerId = Number(query.get('customer')) || undefined;
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'done' | 'cancelled'>('all');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<OrderItem[]>([]);
  const [total, setTotal] = useState(0);
  const [sumTotal, setSumTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelErr, setCancelErr] = useState('');

  const load = useCallback(async () => {
    if (!wsId) return;
    setLoading(true);
    try {
      const res = await listOrders(wsId, {
        q,
        status: statusFilter === 'all' ? undefined : statusFilter,
        customerId,
        page,
      });
      setItems(res.items);
      setTotal(res.total);
      setSumTotal(res.sumTotal);
    } finally {
      setLoading(false);
    }
  }, [wsId, q, statusFilter, customerId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = useCallback(
    async (id: number) => {
      if (!wsId) return;
      try {
        setDetail(await getOrder(wsId, id));
      } catch {
        toast.error('Không tải được chi tiết đơn hàng.');
      }
    },
    [wsId],
  );

  useEffect(() => {
    const idParam = Number(query.get('id'));
    if (idParam > 0) void openDetail(idParam);
  }, [query, openDetail]);

  async function handleCancelOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!wsId || !detail) return;
    if (!cancelReason.trim()) {
      setCancelErr('Hãy nhập lý do huỷ đơn.');
      return;
    }
    try {
      const updated = await cancelOrder(wsId, detail.id, cancelReason.trim());
      setDetail(updated);
      setCancelOpen(false);
      setCancelReason('');
      setCancelErr('');
      toast.success('Đã huỷ đơn, hàng đã được trả về kho.');
      await load();
    } catch (err) {
      setCancelErr(err instanceof ApiError ? err.message : 'Không huỷ được đơn.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Đơn hàng"
        subtitle="Theo dõi đơn bán tại quầy, in lại phiếu hoặc huỷ đơn."
        actions={
          <Button data-test="orders-screen-action-1" onClick={() => navigate('/sales/new')}>Bán tại quầy</Button>
        }
      />

      <DataCard
        search={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Tìm mã đơn, tên hoặc SĐT khách…"
        page={page}
        total={total}
        onPageChange={setPage}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'done', 'cancelled'] as const).map((st) => (
              <button data-test="orders-screen-action-2"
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
                {st === 'all' ? 'Tất cả' : st === 'done' ? 'Hoàn thành' : 'Đã huỷ'}
              </button>
            ))}
            {customerId && (
              <button data-test="orders-screen-action-3"
                type="button"
                onClick={() => navigate('/sales')}
                className="rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-medium text-primary"
              >
                Đang lọc 1 khách ×
              </button>
            )}
          </div>
        }
        footer={
          <span className="text-sm font-medium">
            Tổng doanh thu: <span className="font-semibold tabular-nums">{formatVnd(sumTotal)}</span>
          </span>
        }
      >
        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Đang tải…</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="Chưa có đơn nào"
            hint='Vào "Bán tại quầy" để tạo đơn đầu tiên.'
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                <TableHead>Mã đơn</TableHead>
                <TableHead>Thời gian</TableHead>
                <TableHead>Khách hàng</TableHead>
                <TableHead className="text-right">Số SP</TableHead>
                <TableHead className="text-right">Khách trả</TableHead>
                {isOwner && <TableHead className="text-right">Lãi gộp</TableHead>}
                <TableHead>Thanh toán</TableHead>
                <TableHead>Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((o) => (
                <TableRow key={o.id} className="cursor-pointer" onClick={() => void openDetail(o.id)}>
                  <TableCell className="font-medium text-primary">{o.code}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTimeVn(o.createdAt)}</TableCell>
                  <TableCell>{o.customerName || <span className="text-muted-foreground">Khách lẻ</span>}</TableCell>
                  <TableCell className="text-right tabular-nums">{o.lineCount}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatVnd(o.total)}</TableCell>
                  {isOwner && (
                    <TableCell className="text-right tabular-nums">{formatVnd(o.grossProfit ?? 0)}</TableCell>
                  )}
                  <TableCell>{o.paymentMethod === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}</TableCell>
                  <TableCell>
                    <StatusPill tone={o.status === 'done' ? 'success' : 'muted'}>
                      {o.status === 'done' ? 'Hoàn thành' : 'Đã huỷ'}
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
        title={detail ? `Đơn ${detail.code}` : 'Chi tiết đơn'}
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 rounded-[var(--radius-ui)] border border-border p-4 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">Thời gian</div>
                <div>{formatDateTimeVn(detail.createdAt)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Trạng thái</div>
                <StatusPill tone={detail.status === 'done' ? 'success' : 'muted'}>
                  {detail.status === 'done' ? 'Hoàn thành' : 'Đã huỷ'}
                </StatusPill>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Khách hàng</div>
                {detail.customerId ? (
                  <button data-test="orders-screen-action-4"
                    type="button"
                    onClick={() => navigate(`/customers?id=${detail.customerId}`)}
                    className="font-medium text-primary hover:underline"
                  >
                    {detail.customerName}
                    {detail.customerPhone ? ` · ${formatPhone(detail.customerPhone)}` : ''}
                  </button>
                ) : (
                  <span>Khách lẻ</span>
                )}
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Thu ngân</div>
                <div>{detail.createdBy}</div>
              </div>
              {detail.cancelReason && (
                <div className="col-span-2 text-danger">
                  Lý do huỷ: {detail.cancelReason}
                </div>
              )}
            </div>

            <div className="divide-y divide-border rounded-[var(--radius-ui)] border border-border">
              {detail.lines.map((l) => (
                <div key={l.productId} className="flex items-center justify-between p-3 text-sm">
                  <div>
                    <div className="font-medium">{l.name}</div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {l.qty} {l.unit} × {formatVnd(l.unitPrice)}
                    </div>
                  </div>
                  <div className="font-medium tabular-nums">{formatVnd(l.lineTotal)}</div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 border-t border-border pt-3 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tạm tính</span>
                <span>{formatVnd(detail.subtotal)}</span>
              </div>
              {detail.discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Giảm giá</span>
                  <span>-{formatVnd(detail.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold">
                <span>Tổng cộng</span>
                <span>{formatVnd(detail.total)}</span>
              </div>
              {isOwner && detail.grossProfit !== undefined && (
                <div className="flex justify-between text-success">
                  <span>Lãi gộp</span>
                  <span>{formatVnd(detail.grossProfit)}</span>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button data-test="orders-screen-action-5" variant="outline" className="flex-1" onClick={() => setPrintOpen(true)}>
                <Printer className="mr-1.5 size-4" aria-hidden="true" />
                In phiếu
              </Button>
              {isOwner && detail.status === 'done' && (
                <Button
                  data-test="order-cancel-btn"
                  variant="destructive"
                  className="flex-1"
                  onClick={() => setCancelOpen(true)}
                >
                  Huỷ đơn
                </Button>
              )}
            </div>
          </div>
        )}
      </RightSheet>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Huỷ đơn {detail?.code}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCancelOrder} className="space-y-4">
            <TextField
              id="order-cancel-reason"
              label="Lý do huỷ đơn"
              required
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
                setCancelErr('');
              }}
              error={cancelErr}
              testId="order-cancel-reason"
            />
            <div className="flex justify-end gap-2">
              <Button data-test="orders-screen-action-6" type="button" variant="outline" onClick={() => setCancelOpen(false)}>
                Đóng
              </Button>
              <Button data-test="order-cancel-confirm" type="submit" variant="destructive">
                Huỷ đơn
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <PrintPreviewDialog
        open={printOpen}
        onOpenChange={setPrintOpen}
        orderId={detail?.id ?? null}
      />
    </div>
  );
}
