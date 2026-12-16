import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} from './customers-api';
import type { CustomerDetail, CustomerItem } from './customers-api';
import { ApiError } from '../../core/api/client';
import { createCustomerSchema } from 'backend/contract';
import { fieldErrors } from '../../core/helpers/form-errors';
import { formatDateTimeVn, formatDateVn, formatPhone, formatVnd } from '../../core/utils/format';
import { navigate, useRoute } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import DataCard from '../../core/components/DataCard';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import LetterAvatar from '../../core/components/LetterAvatar';
import { StatusPill } from '../product-catalog/index';
import EmptyState from '../../core/components/EmptyState';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import { Button } from '../../core/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

export default function CustomersScreen() {
  const { current } = useWorkspace();
  const { query } = useRoute();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';

  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'spent' | 'recent' | 'name'>('spent');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<CustomerItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [delTarget, setDelTarget] = useState<CustomerItem | null>(null);

  const load = useCallback(async () => {
    if (!wsId) return;
    setLoading(true);
    try {
      const res = await listCustomers(wsId, { q, sort, page });
      setItems(res.items);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [wsId, q, sort, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = useCallback(
    async (id: number) => {
      if (!wsId) return;
      try {
        const d = await getCustomer(wsId, id);
        setDetail(d);
        setName(d.name);
        setPhone(d.phone);
        setNote(d.note);
        setErrors({});
        setSheetOpen(true);
      } catch {
        toast.error('Không tải được thông tin khách hàng.');
      }
    },
    [wsId],
  );

  useEffect(() => {
    const idParam = Number(query.get('id'));
    if (idParam > 0) void openDetail(idParam);
  }, [query, openDetail]);

  function openCreate() {
    setDetail(null);
    setName('');
    setPhone('');
    setNote('');
    setErrors({});
    setSheetOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!wsId) return;
    const payload = { name, phone, note };
    const res = fieldErrors(createCustomerSchema, payload);
    if (!res.success) {
      setErrors(res.errors as Record<string, string>);
      return;
    }
    setSaving(true);
    try {
      if (detail) {
        await updateCustomer(wsId, detail.id, payload);
        toast.success('Đã lưu thay đổi.');
      } else {
        await createCustomer(wsId, payload);
        toast.success('Đã thêm khách hàng.');
      }
      setSheetOpen(false);
      await load();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Không lưu được khách hàng.';
      if (msg.includes('Số điện thoại')) setErrors({ phone: msg });
      else toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!wsId || !delTarget) return;
    try {
      await deleteCustomer(wsId, delTarget.id);
      setDelTarget(null);
      if (detail?.id === delTarget.id) setSheetOpen(false);
      toast.success('Đã xoá khách hàng.');
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được khách hàng.');
      setDelTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Khách hàng"
        subtitle="Danh sách khách quen, tổng chi tiêu và lịch sử mua hàng."
        actions={
          <Button data-test="customers-add" onClick={openCreate}>
            <Plus className="mr-1.5 size-4" aria-hidden="true" />
            Thêm khách hàng
          </Button>
        }
      />

      <DataCard
        search={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Tìm tên hoặc số điện thoại…"
        searchTestId="customers-search"
        page={page}
        total={total}
        onPageChange={setPage}
        toolbar={
          <select data-test="customers-screen-action-1"
            aria-label="Sắp xếp"
            value={sort}
            onChange={(e) => setSort(e.target.value as 'spent' | 'recent' | 'name')}
            className="h-9 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
          >
            <option value="spent">Chi tiêu nhiều nhất</option>
            <option value="recent">Mua gần đây</option>
            <option value="name">Tên A đến Z</option>
          </select>
        }
      >
        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Đang tải…</p>
        ) : items.length === 0 ? (
          <div data-test="customers-empty">
            <EmptyState
              title="Chưa có khách hàng nào"
              hint={
                q
                  ? `Không có khách nào khớp "${q}".`
                  : 'Thêm khách khi bán hàng hoặc bấm "Thêm khách hàng".'
              }
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                <TableHead>Khách hàng</TableHead>
                <TableHead>Điện thoại</TableHead>
                <TableHead className="text-right">Số đơn</TableHead>
                <TableHead className="text-right">Tổng chi tiêu</TableHead>
                <TableHead>Lần mua gần nhất</TableHead>
                {isOwner && <TableHead className="text-right">Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((c) => (
                <TableRow
                  key={c.id}
                  data-test="customer-row"
                  data-id={c.id}
                  className="cursor-pointer"
                  onClick={() => void openDetail(c.id)}
                >
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <LetterAvatar name={c.name} seed={c.id} size="sm" round />
                      <span className="font-medium text-foreground">{c.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {formatPhone(c.phone) || '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{c.orderCount}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatVnd(c.totalSpent)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {c.lastOrderAt ? formatDateVn(c.lastOrderAt) : 'Chưa mua'}
                  </TableCell>
                  {isOwner && (
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button data-test="customers-screen-action-2"
                        size="sm"
                        variant="ghost"
                        className="text-danger"
                        aria-label={`Xoá ${c.name}`}
                        onClick={() => setDelTarget(c)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>

      <RightSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={detail ? detail.name : 'Thêm khách hàng'}
      >
        <div className="space-y-6">
          <form noValidate onSubmit={handleSave} className="space-y-4">
            <TextField
              id="cust-name"
              label="Tên khách hàng"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((p) => ({ ...p, name: '' }));
              }}
              error={errors.name}
              testId="customer-name"
            />
            <TextField
              id="cust-phone"
              label="Điện thoại"
              placeholder="0912 345 678"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setErrors((p) => ({ ...p, phone: '' }));
              }}
              error={errors.phone}
              testId="customer-phone"
            />
            <TextField
              id="cust-note"
              label="Ghi chú"
              multiline
              value={note}
              onChange={(e) => setNote(e.target.value)}
              testId="customer-note"
            />
            <div className="flex justify-end gap-2">
              <Button data-test="customers-screen-action-3" type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                Đóng
              </Button>
              <Button data-test="customer-submit" type="submit" disabled={saving}>
                {saving ? 'Đang lưu…' : detail ? 'Lưu thay đổi' : 'Thêm khách hàng'}
              </Button>
            </div>
          </form>

          {detail && (
            <div className="space-y-4 border-t border-border pt-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-[var(--radius-ui)] border border-border p-3">
                  <div className="text-xs text-muted-foreground">Số đơn</div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">{detail.orderCount}</div>
                </div>
                <div className="rounded-[var(--radius-ui)] border border-border p-3">
                  <div className="text-xs text-muted-foreground">Tổng chi tiêu</div>
                  <div className="mt-1 text-base font-semibold tabular-nums">{formatVnd(detail.totalSpent)}</div>
                </div>
                <div className="rounded-[var(--radius-ui)] border border-border p-3">
                  <div className="text-xs text-muted-foreground">Gần nhất</div>
                  <div className="mt-1 text-sm font-medium">
                    {detail.lastOrderAt ? formatDateVn(detail.lastOrderAt) : 'Chưa mua'}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Lịch sử mua</h3>
                  <button data-test="customers-screen-action-4"
                    type="button"
                    onClick={() => {
                      setSheetOpen(false);
                      navigate(`/sales?customer=${detail.id}`);
                    }}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Xem tất cả đơn
                  </button>
                </div>
                {detail.recentOrders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Chưa có đơn hàng nào.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.recentOrders.map((o) => (
                      <button data-test="customers-screen-action-5"
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setSheetOpen(false);
                          navigate(`/sales?id=${o.id}`);
                        }}
                        className="flex w-full items-center justify-between rounded-[var(--radius-ui)] border border-border p-3 text-left text-sm hover:bg-[var(--color-hover)]"
                      >
                        <div>
                          <div className="font-medium text-primary">{o.code}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatDateTimeVn(o.createdAt)} · {o.itemCount} sản phẩm
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold tabular-nums">{formatVnd(o.total)}</div>
                          <StatusPill tone={o.status === 'done' ? 'success' : 'muted'}>
                            {o.status === 'done' ? 'Hoàn thành' : 'Đã huỷ'}
                          </StatusPill>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </RightSheet>

      <ConfirmDialog
        open={!!delTarget}
        title="Xoá khách hàng?"
        message={`Xoá khách hàng "${delTarget?.name ?? ''}"?`}
        confirmLabel="Xoá"
        destructive
        onCancel={() => setDelTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
