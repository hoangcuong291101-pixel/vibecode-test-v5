import { useEffect, useState } from 'react';
import { MoreVertical, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORY_COLORS, CATEGORY_ICONS, createCategorySchema, updateCategorySchema } from 'backend/contract';
import type { CategoryColor, CategoryIcon as CategoryIconKey, CategoryKind } from 'backend/contract';
import { createCategory, deleteCategory, listCategories, updateCategory } from './categories-api';
import { ApiError } from '../../core/api/client';
import type { Category } from '../../core/api/cashbook-types';
import CategoryIcon from './CategoryIcon';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import ErrorText from '../../core/components/ErrorText';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../core/components/ui/dropdown-menu';
import { Label } from '../../core/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import { fieldErrors } from '../../core/helpers/form-errors';
import type { FormErrors } from '../../core/helpers/form-errors';
import ScreenHeader from '../../core/layouts/ScreenHeader';
import { CATEGORY_ICON_MAP, CAT_SWATCH_CLASS } from './category-icons';
import { cn } from '../../core/lib/utils';
import { useQuickAdd } from './QuickAddProvider';

export default function CategoriesScreen() {
  const { dataVersion, bumpVersion } = useQuickAdd();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [categories, setCategories] = useState<Category[]>([]);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState<CategoryColor>('c1');
  const [icon, setIcon] = useState<CategoryIconKey>('utensils');
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  useEffect(() => {
    let active = true;
    listCategories(kind).then(
      (res) => {
        if (active) setCategories(res.items);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [kind, dataVersion]);

  function openAdd() {
    setEditing(null);
    setName('');
    setColor('c1');
    setIcon(kind === 'expense' ? 'utensils' : 'wallet');
    setErrors({});
    setSheetOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setName(cat.name);
    setColor(cat.color);
    setIcon(cat.icon);
    setErrors({});
    setSheetOpen(true);
  }

  async function handleSave() {
    setErrors({});
    const payload = editing ? { name, color, icon } : { kind, name, color, icon };
    const check = fieldErrors(editing ? updateCategorySchema : createCategorySchema, payload);
    if (!check.success) {
      setErrors(check.errors);
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateCategory(editing.id, check.data);
        toast.success('Đã lưu thay đổi.');
      } else {
        await createCategory(check.data as { kind: CategoryKind; name: string; color: CategoryColor; icon: CategoryIconKey });
        toast.success('Đã thêm hạng mục.');
      }
      bumpVersion();
      setSheetOpen(false);
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Không lưu được hạng mục.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleArchive(cat: Category) {
    try {
      await updateCategory(cat.id, { archived: !cat.archived });
      toast.success(cat.archived ? 'Đã hiện lại hạng mục.' : 'Đã ẩn hạng mục.');
      bumpVersion();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không cập nhật được.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteCategory(deleteTarget.id);
      toast.success('Đã xoá hạng mục.');
      bumpVersion();
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không xoá được.');
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Hạng mục"
        actions={
          <Button type="button" data-test="category-add" onClick={openAdd} className="gap-1.5 rounded-pill">
            <Plus className="size-4" />
            Thêm hạng mục
          </Button>
        }
      />

      <Tabs value={kind} onValueChange={(v) => setKind(v as CategoryKind)}>
        <TabsList>
          <TabsTrigger value="expense" data-test="cat-tab-expense">Chi</TabsTrigger>
          <TabsTrigger value="income" data-test="cat-tab-income">Thu</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <div
            key={cat.id}
            data-test="category-row"
            data-id={cat.id}
            className={`flex items-center justify-between gap-3 rounded-card bg-card p-4 shadow-card ${cat.archived ? 'opacity-60' : ''}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <CategoryIcon icon={cat.icon} color={cat.color} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{cat.name}</p>
                <p className="text-xs text-muted-foreground">{cat.transactionCount} giao dịch</p>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button data-test="categories-thao-tac" type="button" variant="ghost" size="icon" aria-label="Thao tác" className="size-8">
                  <MoreVertical className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEdit(cat)}>Sửa</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleToggleArchive(cat)}>
                  {cat.archived ? 'Hiện lại' : 'Ẩn'}
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(cat)}>
                  Xoá
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
      </div>

      <RightSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editing ? 'Sửa hạng mục' : 'Thêm hạng mục'}
        testId="category-sheet"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button data-test="categories-huy" type="button" variant="outline" onClick={() => setSheetOpen(false)}>Huỷ</Button>
            <Button type="button" data-test="category-save" busy={busy} busyLabel="Đang lưu…" onClick={() => void handleSave()}>
              Lưu
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <TextField
            id="cat-name"
            testId="cat-name"
            label="Tên hạng mục"
            placeholder="Ví dụ: Cà phê"
            value={name}
            error={errors.name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((err) => ({ ...err, name: undefined }));
            }}
          />

          <div className="flex flex-col gap-2">
            <Label>Màu sắc</Label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((c) => (
                <button data-test="categories-color-option"
                  key={c}
                  type="button"
                  aria-label={`Màu ${c}`}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={cn(
                    'size-8 rounded-full transition-transform',
                    CAT_SWATCH_CLASS[c],
                    color === c && 'ring-2 ring-ring ring-offset-2 ring-offset-surface scale-110',
                  )}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>Biểu tượng</Label>
            <div className="grid grid-cols-6 gap-2">
              {CATEGORY_ICONS.map((ic) => {
                const IconComp = CATEGORY_ICON_MAP[ic];
                return (
                  <button data-test="categories-icon-option"
                    key={ic}
                    type="button"
                    aria-label={ic}
                    aria-pressed={icon === ic}
                    onClick={() => setIcon(ic)}
                    className={cn(
                      'grid size-10 place-items-center rounded-ui border transition-colors',
                      icon === ic ? 'border-ring bg-hover text-foreground' : 'border-transparent hover:bg-hover text-muted-foreground',
                    )}
                  >
                    <IconComp className="size-5" />
                  </button>
                );
              })}
            </div>
          </div>

          {errors.form && <ErrorText>{errors.form}</ErrorText>}
        </div>
      </RightSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        title="Xoá hạng mục này?"
        message={`Bạn chắc chắn muốn xoá hạng mục "${deleteTarget?.name ?? ''}"?`}
        confirmLabel="Xoá"
        destructive
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
