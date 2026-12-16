import { useState } from 'react';
import { Check, ChevronsUpDown, Plus, Ticket } from 'lucide-react';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { roleLabel } from '../../core/workspace/roles';
import { createWorkspace } from '../../core/api/workspaces';
import { ApiError } from '../../core/api/client';
import { createWorkspaceSchema } from 'backend/contract';
import { fieldErrors } from '../../core/helpers/form-errors';
import { navigate } from '../../core/router';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../core/components/ui/dropdown-menu';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import LetterAvatar from '../../core/components/LetterAvatar';

export default function ShopSwitcher({ collapsed }: { collapsed: boolean }) {
  const { workspaces, current, selectWorkspace, reload } = useWorkspace();
  const [openCreate, setOpenCreate] = useState(false);
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (!current) return null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = fieldErrors(createWorkspaceSchema, { name });
    if (!res.success) {
      setErrors(res.errors as Record<string, string>);
      return;
    }
    setBusy(true);
    try {
      const ws = await createWorkspace({ name, color: 'orange' });
      await reload();
      selectWorkspace(ws.id);
      setOpenCreate(false);
      setName('');
      setErrors({});
      toast.success(`Đã tạo cửa hàng ${ws.name}.`);
    } catch (err) {
      setErrors({ name: err instanceof ApiError ? err.message : 'Không tạo được cửa hàng.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-test="app-shell-shop"
            aria-label="Chọn cửa hàng"
            className={`flex w-full items-center gap-2.5 rounded-[var(--radius-ui)] border border-border bg-surface px-2.5 py-2 text-left transition-colors hover:bg-[var(--color-hover)] ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LetterAvatar name={current.name} seed={current.id} size="sm" />
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{current.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{roleLabel(current.role)}</span>
                </span>
                <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          {workspaces.map((ws) => (
            <DropdownMenuItem
              key={ws.id}
              onClick={() => selectWorkspace(ws.id)}
              className="flex items-center justify-between gap-2"
            >
              <span className="truncate">{ws.name}</span>
              {ws.id === current.id && <Check className="size-4 text-primary" aria-hidden="true" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setOpenCreate(true)}>
            <Plus className="mr-2 size-4" aria-hidden="true" />
            Tạo cửa hàng mới
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate('/start')}>
            <Ticket className="mr-2 size-4" aria-hidden="true" />
            Tham gia bằng mã mời
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <RightSheet open={openCreate} onOpenChange={setOpenCreate} title="Tạo cửa hàng mới">
        <form onSubmit={handleCreate} className="space-y-4">
          <TextField
            id="new-shop-name"
            label="Tên cửa hàng"
            required
            placeholder="Ví dụ: Tạp hoá Minh An"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors({});
            }}
            error={errors.name}
            testId="create-shop-name"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button data-test="shop-switcher-action-1" type="button" variant="outline" onClick={() => setOpenCreate(false)}>
              Đóng
            </Button>
            <Button data-test="shop-switcher-action-2" type="submit" disabled={busy}>
              {busy ? 'Đang tạo…' : 'Tạo cửa hàng'}
            </Button>
          </div>
        </form>
      </RightSheet>
    </>
  );
}
