import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import {
  createCategory,
  createSupplier,
  deleteCategory,
  deleteSupplier,
  listCategories,
  listSuppliers,
  updateCategory,
  updateSupplier,
} from './catalog-api';
import type { CategoryItem, SupplierItem } from './catalog-api';
import { ApiError } from '../../core/api/client';
import { categorySchema, supplierSchema } from 'backend/contract';
import { fieldErrors } from '../../core/helpers/form-errors';
import { formatPhone } from '../../core/utils/format';
import { navigate, useRoute } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import DataCard from '../../core/components/DataCard';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import EmptyState from '../../core/components/EmptyState';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import { Button } from '../../core/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

export default function CatalogScreen() {
  const { current } = useWorkspace();
  const { query } = useRoute();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';
  const activeTab = query.get('tab') === 'sup' ? 'sup' : 'cat';

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [catError, setCatError] = useState('');
  const [editingCat, setEditingCat] = useState<{ id: number; name: string } | null>(null);
  const [delCatTarget, setDelCatTarget] = useState<CategoryItem | null>(null);

  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [supSearch, setSupSearch] = useState('');
  const [supSheetOpen, setSupSheetOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<SupplierItem | null>(null);
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supNote, setSupNote] = useState('');
  const [supErrors, setSupErrors] = useState<Record<string, string>>({});
  const [delSupTarget, setDelSupTarget] = useState<SupplierItem | null>(null);

  const load = useCallback(async () => {
    if (!wsId) return;
    const [cats, sups] = await Promise.all([listCategories(wsId), listSuppliers(wsId, supSearch)]);
    setCategories(cats);
    setSuppliers(sups);
  }, [wsId, supSearch]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!wsId || !isOwner) return;
    const res = fieldErrors(categorySchema, { name: newCatName });
    if (!res.success) {
      setCatError(res.errors.name ?? '');
      return;
    }
    try {
      await createCategory(wsId, { name: newCatName });
      setNewCatName('');
      setCatError('');
      toast.success('Đã thêm danh mục.');
      await load();
    } catch (err) {
      setCatError(err instanceof ApiError ? err.message : 'Không thêm được danh mục.');
    }
  }

  async function handleSaveRenameCategory() {
    if (!wsId || !editingCat) return;
    try {
      await updateCategory(wsId, editingCat.id, { name: editingCat.name });
      setEditingCat(null);
      toast.success('Đã cập nhật danh mục.');
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không đổi tên được.');
    }
  }

  async function handleDeleteCategory() {
    if (!wsId || !delCatTarget) return;
    try {
      await deleteCategory(wsId, delCatTarget.id);
      setDelCatTarget(null);
      toast.success('Đã xoá danh mục.');
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được danh mục.');
      setDelCatTarget(null);
    }
  }

  function openNewSupplier() {
    setEditingSup(null);
    setSupName('');
    setSupPhone('');
    setSupAddress('');
    setSupNote('');
    setSupErrors({});
    setSupSheetOpen(true);
  }

  function openEditSupplier(s: SupplierItem) {
    setEditingSup(s);
    setSupName(s.name);
    setSupPhone(s.phone);
    setSupAddress(s.address);
    setSupNote(s.note);
    setSupErrors({});
    setSupSheetOpen(true);
  }

  async function handleSaveSupplier(e: React.FormEvent) {
    e.preventDefault();
    if (!wsId || !isOwner) return;
    const payload = { name: supName, phone: supPhone, address: supAddress, note: supNote };
    const res = fieldErrors(supplierSchema, payload);
    if (!res.success) {
      setSupErrors(res.errors as Record<string, string>);
      return;
    }
    try {
      if (editingSup) {
        await updateSupplier(wsId, editingSup.id, payload);
        toast.success('Đã lưu thay đổi.');
      } else {
        await createSupplier(wsId, payload);
        toast.success('Đã thêm nhà cung cấp.');
      }
      setSupSheetOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không lưu được nhà cung cấp.');
    }
  }

  async function handleDeleteSupplier() {
    if (!wsId || !delSupTarget) return;
    try {
      await deleteSupplier(wsId, delSupTarget.id);
      setDelSupTarget(null);
      toast.success('Đã xoá nhà cung cấp.');
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được nhà cung cấp.');
      setDelSupTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Danh mục & Nhà cung cấp" subtitle="Phân nhóm sản phẩm và quản lý nguồn nhập hàng." />

      <Tabs value={activeTab} onValueChange={(v) => navigate(v === 'sup' ? '/catalog?tab=sup' : '/catalog')}>
        <TabsList>
          <TabsTrigger value="cat">Danh mục</TabsTrigger>
          <TabsTrigger value="sup">Nhà cung cấp</TabsTrigger>
        </TabsList>

        <TabsContent value="cat" className="mt-4">
          <DataCard
            title="Danh mục sản phẩm"
            toolbar={
              isOwner && (
                <form onSubmit={handleAddCategory} className="flex items-start gap-2">
                  <div>
                    <input
                      data-test="category-new-name"
                      type="text"
                      value={newCatName}
                      onChange={(e) => {
                        setNewCatName(e.target.value);
                        setCatError('');
                      }}
                      placeholder="Tên danh mục mới"
                      className="h-9 rounded-[var(--radius-ui)] border border-input bg-field px-3 text-sm"
                    />
                    {catError && <p className="mt-1 text-xs text-danger">{catError}</p>}
                  </div>
                  <Button data-test="category-add-submit" type="submit" size="sm">
                    <Plus className="mr-1 size-4" aria-hidden="true" />
                    Thêm danh mục
                  </Button>
                </form>
              )
            }
          >
            {categories.length === 0 ? (
              <EmptyState title="Chưa có danh mục nào" hint="Thêm danh mục để phân loại sản phẩm dễ dàng." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                    <TableHead>Tên danh mục</TableHead>
                    <TableHead className="text-right">Số sản phẩm</TableHead>
                    {isOwner && <TableHead className="text-right">Thao tác</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">
                        {editingCat?.id === c.id ? (
                          <div className="flex items-center gap-2">
                            <input data-test="catalog-screen-action-1"
                              type="text"
                              value={editingCat.name}
                              onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                              className="h-8 rounded border border-input bg-field px-2 text-sm"
                            />
                            <Button data-test="catalog-screen-action-2" size="sm" onClick={() => void handleSaveRenameCategory()}>
                              Lưu
                            </Button>
                            <Button data-test="catalog-screen-action-3" size="sm" variant="ghost" onClick={() => setEditingCat(null)}>
                              Huỷ
                            </Button>
                          </div>
                        ) : (
                          c.name
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{c.productCount}</TableCell>
                      {isOwner && (
                        <TableCell className="text-right">
                          <div className="inline-flex gap-1">
                            <Button data-test="catalog-screen-action-4" size="sm" variant="ghost" onClick={() => setEditingCat({ id: c.id, name: c.name })}>
                              Sửa
                            </Button>
                            <Button data-test="catalog-screen-action-5"
                              size="sm"
                              variant="ghost"
                              className="text-danger"
                              aria-label={`Xoá ${c.name}`}
                              onClick={() => setDelCatTarget(c)}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataCard>
        </TabsContent>

        <TabsContent value="sup" className="mt-4">
          <DataCard
            title="Nhà cung cấp"
            search={supSearch}
            onSearchChange={setSupSearch}
            searchPlaceholder="Tìm tên hoặc SĐT…"
            toolbar={
              isOwner && (
                <Button data-test="supplier-add" size="sm" onClick={openNewSupplier}>
                  <Plus className="mr-1 size-4" aria-hidden="true" />
                  Thêm nhà cung cấp
                </Button>
              )
            }
          >
            {suppliers.length === 0 ? (
              <EmptyState title="Chưa có nhà cung cấp nào" hint="Thêm nhà cung cấp để chọn nhanh khi nhập hàng." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                    <TableHead>Nhà cung cấp</TableHead>
                    <TableHead>Điện thoại</TableHead>
                    <TableHead>Địa chỉ</TableHead>
                    {isOwner && <TableHead className="text-right">Thao tác</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suppliers.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="tabular-nums">{formatPhone(s.phone) || '—'}</TableCell>
                      <TableCell className="text-muted-foreground">{s.address || '—'}</TableCell>
                      {isOwner && (
                        <TableCell className="text-right">
                          <div className="inline-flex gap-1">
                            <Button data-test="catalog-screen-action-6" size="sm" variant="ghost" onClick={() => openEditSupplier(s)}>
                              Sửa
                            </Button>
                            <Button data-test="catalog-screen-action-7"
                              size="sm"
                              variant="ghost"
                              className="text-danger"
                              aria-label={`Xoá ${s.name}`}
                              onClick={() => setDelSupTarget(s)}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataCard>
        </TabsContent>
      </Tabs>

      <RightSheet
        open={supSheetOpen}
        onOpenChange={setSupSheetOpen}
        title={editingSup ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp'}
      >
        <form onSubmit={handleSaveSupplier} className="space-y-4">
          <TextField
            id="sup-name"
            label="Tên nhà cung cấp"
            required
            value={supName}
            onChange={(e) => {
              setSupName(e.target.value);
              setSupErrors((p) => ({ ...p, name: '' }));
            }}
            error={supErrors.name}
          />
          <TextField
            id="sup-phone"
            label="Điện thoại"
            value={supPhone}
            onChange={(e) => {
              setSupPhone(e.target.value);
              setSupErrors((p) => ({ ...p, phone: '' }));
            }}
            error={supErrors.phone}
          />
          <TextField id="sup-addr" label="Địa chỉ" value={supAddress} onChange={(e) => setSupAddress(e.target.value)} />
          <TextField id="sup-note" label="Ghi chú" multiline value={supNote} onChange={(e) => setSupNote(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button data-test="catalog-screen-action-8" type="button" variant="outline" onClick={() => setSupSheetOpen(false)}>
              Đóng
            </Button>
            <Button data-test="catalog-screen-action-9" type="submit">Lưu thay đổi</Button>
          </div>
        </form>
      </RightSheet>

      <ConfirmDialog
        open={!!delCatTarget}
        title="Xoá danh mục?"
        message={`Xoá danh mục "${delCatTarget?.name ?? ''}"?`}
        confirmLabel="Xoá"
        destructive
        onCancel={() => setDelCatTarget(null)}
        onConfirm={handleDeleteCategory}
      />

      <ConfirmDialog
        open={!!delSupTarget}
        title="Xoá nhà cung cấp?"
        message={`Xoá nhà cung cấp "${delSupTarget?.name ?? ''}"?`}
        confirmLabel="Xoá"
        destructive
        onCancel={() => setDelSupTarget(null)}
        onConfirm={handleDeleteSupplier}
      />
    </div>
  );
}
