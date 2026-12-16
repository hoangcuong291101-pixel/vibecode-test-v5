import { useCallback, useEffect, useState } from 'react';
import { MoreHorizontal, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import {
  createCategory,
  createProduct,
  listCategories,
  listProducts,
  updateProduct,
} from './catalog-api';
import type { CategoryItem, ProductItem } from './catalog-api';
import { ApiError } from '../../core/api/client';
import { createProductSchema } from 'backend/contract';
import { fieldErrors } from '../../core/helpers/form-errors';
import { formatQty, formatVnd } from '../../core/utils/format';
import { navigate, useRoute } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import DataCard from '../../core/components/DataCard';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import MoneyInput from '../../core/components/MoneyInput';
import LetterAvatar from '../../core/components/LetterAvatar';
import { StatusPill, StockBadge } from './StockBadge';
import EmptyState from '../../core/components/EmptyState';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import { Button } from '../../core/components/ui/button';
import { Label } from '../../core/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../core/components/ui/dropdown-menu';

export default function ProductsScreen() {
  const { current } = useWorkspace();
  const { query } = useRoute();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active');
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('');
  const [formCatId, setFormCatId] = useState<string>('');
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const [salePrice, setSalePrice] = useState<number | null>(null);
  const [costPrice, setCostPrice] = useState<number | null>(0);
  const [threshold, setThreshold] = useState('5');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [toggleTarget, setToggleTarget] = useState<ProductItem | null>(null);

  const load = useCallback(async () => {
    if (!wsId) return;
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        listProducts(wsId, { q, status: statusFilter, categoryId, page }),
        listCategories(wsId),
      ]);
      setItems(prodRes.items);
      setTotal(prodRes.total);
      setCategories(catRes);
    } finally {
      setLoading(false);
    }
  }, [wsId, q, statusFilter, categoryId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const pParam = Number(query.get('p'));
    if (pParam && items.length > 0) {
      const found = items.find((i) => i.id === pParam);
      if (found) openEdit(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only open edit sheet when query param changes
  }, [query.get('p')]);

  function openCreate() {
    setEditing(null);
    setName('');
    setSku('');
    setUnit('');
    setFormCatId('');
    setSalePrice(null);
    setCostPrice(0);
    setThreshold('5');
    setNote('');
    setErrors({});
    setAddingCat(false);
    setSheetOpen(true);
  }

  function openEdit(p: ProductItem) {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setUnit(p.unit);
    setFormCatId(p.categoryId ? String(p.categoryId) : '');
    setSalePrice(p.salePrice);
    setCostPrice(p.costPrice ?? 0);
    setThreshold(String(p.lowStockThreshold));
    setNote(p.note);
    setErrors({});
    setAddingCat(false);
    setSheetOpen(true);
  }

  async function handleQuickAddCategory() {
    if (!wsId || !newCatName.trim()) return;
    try {
      const cat = await createCategory(wsId, { name: newCatName.trim() });
      setCategories((prev) => [...prev, cat]);
      setFormCatId(String(cat.id));
      setNewCatName('');
      setAddingCat(false);
      toast.success('Đã thêm danh mục.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không thêm được danh mục.');
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!wsId || !isOwner) return;
    const payload = {
      name,
      sku: sku.trim(),
      unit,
      categoryId: formCatId ? Number(formCatId) : null,
      salePrice: salePrice ?? -1,
      costPrice: costPrice ?? 0,
      lowStockThreshold: Number.parseInt(threshold, 10) || 0,
      note,
    };
    const res = fieldErrors(createProductSchema, payload);
    if (!res.success) {
      setErrors(res.errors as Record<string, string>);
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateProduct(wsId, editing.id, payload);
        toast.success('Đã lưu thay đổi.');
      } else {
        await createProduct(wsId, payload);
        toast.success('Đã thêm sản phẩm.');
      }
      setSheetOpen(false);
      await load();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Không lưu được sản phẩm.';
      if (msg.includes('SKU')) setErrors({ sku: msg });
      else toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive() {
    if (!wsId || !toggleTarget) return;
    try {
      await updateProduct(wsId, toggleTarget.id, { active: !toggleTarget.active });
      toast.success(toggleTarget.active ? 'Đã ngừng bán sản phẩm.' : 'Đã mở bán lại sản phẩm.');
      setToggleTarget(null);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không cập nhật được.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sản phẩm"
        subtitle="Danh sách hàng hoá, giá bán, giá nhập và ngưỡng cảnh báo tồn kho."
        actions={
          isOwner && (
            <Button data-test="products-add" onClick={openCreate}>
              <Plus className="mr-1.5 size-4" aria-hidden="true" />
              Thêm sản phẩm
            </Button>
          )
        }
      />

      <DataCard
        search={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Tìm tên hoặc mã SKU…"
        searchTestId="products-search"
        page={page}
        total={total}
        onPageChange={setPage}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            {(['active', 'inactive', 'all'] as const).map((st) => (
              <button data-test="products-screen-action-1"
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
                {st === 'active' ? 'Đang bán' : st === 'inactive' ? 'Ngừng bán' : 'Tất cả'}
              </button>
            ))}
            <select data-test="products-screen-action-2"
              aria-label="Lọc theo danh mục"
              value={categoryId ?? ''}
              onChange={(e) => {
                setCategoryId(e.target.value ? Number(e.target.value) : undefined);
                setPage(1);
              }}
              className="h-9 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-sm"
            >
              <option value="">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Đang tải…</p>
        ) : items.length === 0 ? (
          <div data-test="products-empty">
            <EmptyState
              title="Chưa có sản phẩm nào"
              hint={q ? `Không tìm thấy sản phẩm khớp "${q}".` : 'Bấm "Thêm sản phẩm" để thêm mặt hàng đầu tiên.'}
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                <TableHead>Sản phẩm</TableHead>
                <TableHead>Danh mục</TableHead>
                <TableHead>Đơn vị</TableHead>
                <TableHead className="text-right">Giá bán</TableHead>
                {isOwner && <TableHead className="text-right">Giá nhập</TableHead>}
                <TableHead className="text-right">Tồn kho</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((p) => (
                <TableRow
                  key={p.id}
                  data-test="product-row"
                  data-id={p.id}
                  className={!p.active ? 'opacity-65' : ''}
                >
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <LetterAvatar name={p.name} seed={p.categoryId ?? p.id} size="sm" />
                      <div>
                        <div className="font-medium text-foreground">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.sku}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.categoryName ?? '—'}</TableCell>
                  <TableCell>{p.unit}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatVnd(p.salePrice)}</TableCell>
                  {isOwner && (
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatVnd(p.costPrice ?? 0)}
                    </TableCell>
                  )}
                  <TableCell className="text-right tabular-nums">
                    <div className="inline-flex items-center gap-2">
                      <span>{formatQty(p.stockQty, p.unit)}</span>
                      <StockBadge stockQty={p.stockQty} threshold={p.lowStockThreshold} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusPill tone={p.active ? 'success' : 'muted'}>
                      {p.active ? 'Đang bán' : 'Ngừng bán'}
                    </StatusPill>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button data-test="products-screen-action-3" variant="ghost" size="icon" aria-label={`Thao tác ${p.name}`}>
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {isOwner && <DropdownMenuItem onClick={() => openEdit(p)}>Sửa</DropdownMenuItem>}
                        <DropdownMenuItem onClick={() => navigate(`/stock?tab=ledger&p=${p.id}`)}>
                          Xem sổ kho
                        </DropdownMenuItem>
                        {isOwner && (
                          <DropdownMenuItem onClick={() => setToggleTarget(p)}>
                            {p.active ? 'Ngừng bán' : 'Bán lại'}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>

      <RightSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editing ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}
      >
        <form noValidate onSubmit={handleSave} className="space-y-4">
          <TextField
            id="prod-name"
            label="Tên sản phẩm"
            required
            placeholder="Ví dụ: Cà phê hạt 500g"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((p) => ({ ...p, name: '' }));
            }}
            error={errors.name}
            testId="product-name"
          />
          <TextField
            id="prod-sku"
            label="Mã SKU (để trống sẽ tự sinh)"
            placeholder="SP-000001"
            value={sku}
            onChange={(e) => {
              setSku(e.target.value);
              setErrors((p) => ({ ...p, sku: '' }));
            }}
            error={errors.sku}
            testId="product-sku"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="prod-cat">Danh mục</Label>
              <button data-test="products-screen-action-4"
                type="button"
                onClick={() => setAddingCat((v) => !v)}
                className="text-xs font-medium text-primary hover:underline"
              >
                + Danh mục mới
              </button>
            </div>
            {addingCat && (
              <div className="flex gap-2 pb-1">
                <input data-test="products-screen-action-5"
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Tên danh mục mới"
                  className="h-9 flex-1 rounded-[var(--radius-ui)] border border-input bg-field px-3 text-sm"
                />
                <Button data-test="products-screen-action-6" type="button" size="sm" onClick={() => void handleQuickAddCategory()}>
                  Thêm
                </Button>
              </div>
            )}
            <select data-test="products-screen-action-7"
              id="prod-cat"
              value={formCatId}
              onChange={(e) => setFormCatId(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-ui)] border border-input bg-field px-3 text-sm"
            >
              <option value="">Chưa phân loại</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <TextField
            id="prod-unit"
            label="Đơn vị tính"
            required
            placeholder="cái, gói, hộp, chai, kg"
            value={unit}
            onChange={(e) => {
              setUnit(e.target.value);
              setErrors((p) => ({ ...p, unit: '' }));
            }}
            error={errors.unit}
            testId="product-unit"
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="prod-sale">Giá bán (₫)</Label>
              <MoneyInput
                id="prod-sale"
                data-test="product-sale-price"
                value={salePrice}
                onChange={(v) => {
                  setSalePrice(v);
                  setErrors((p) => ({ ...p, salePrice: '' }));
                }}
              />
              {errors.salePrice && <p className="text-sm text-danger">{errors.salePrice}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-cost">Giá nhập (₫)</Label>
              <MoneyInput
                id="prod-cost"
                data-test="product-cost-price"
                value={costPrice}
                onChange={(v) => setCostPrice(v)}
              />
            </div>
          </div>

          <TextField
            id="prod-threshold"
            label="Ngưỡng sắp hết"
            type="number"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            testId="product-threshold"
          />
          <TextField
            id="prod-note"
            label="Ghi chú"
            multiline
            value={note}
            onChange={(e) => setNote(e.target.value)}
            testId="product-note"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button data-test="products-screen-action-8" type="button" variant="outline" onClick={() => setSheetOpen(false)}>
              Đóng
            </Button>
            <Button data-test="product-submit" type="submit" disabled={saving}>
              {saving ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Thêm sản phẩm'}
            </Button>
          </div>
        </form>
      </RightSheet>

      <ConfirmDialog
        open={!!toggleTarget}
        title={toggleTarget?.active ? 'Ngừng bán sản phẩm?' : 'Mở bán lại sản phẩm?'}
        message={
          toggleTarget?.active
            ? 'Sản phẩm ngừng bán sẽ không xuất hiện trên màn Bán tại quầy.'
            : 'Sản phẩm sẽ xuất hiện trở lại trên màn Bán tại quầy.'
        }
        confirmLabel={toggleTarget?.active ? 'Ngừng bán' : 'Bán lại'}
        onCancel={() => setToggleTarget(null)}
        onConfirm={handleToggleActive}
      />
    </div>
  );
}
