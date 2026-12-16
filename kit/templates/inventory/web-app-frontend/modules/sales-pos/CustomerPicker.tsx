import { useEffect, useState } from 'react';
import { Plus, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { createCustomer, listCustomers } from './customers-api';
import type { CustomerItem } from './customers-api';
import { ApiError } from '../../core/api/client';
import { createCustomerSchema } from 'backend/contract';
import { fieldErrors } from '../../core/helpers/form-errors';
import { formatPhone } from '../../core/utils/format';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import LetterAvatar from '../../core/components/LetterAvatar';
import { Popover, PopoverContent, PopoverTrigger } from '../../core/components/ui/popover';

export type SelectedCustomer = {
  id: number;
  name: string;
  phone: string;
};

export default function CustomerPicker({
  workspaceId,
  value,
  onChange,
}: {
  workspaceId: number;
  value: SelectedCustomer | null;
  onChange: (next: SelectedCustomer | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<CustomerItem[]>([]);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      void listCustomers(workspaceId, { q: q.trim(), limit: 6 }).then((r) => setResults(r.items));
    }, 200);
    return () => clearTimeout(t);
  }, [workspaceId, q, open]);

  function startQuickAdd() {
    const trimmed = q.trim();
    const isDigits = /^[0-9 .+\-]+$/.test(trimmed);
    setNewName(isDigits ? '' : trimmed);
    setNewPhone(isDigits ? trimmed : '');
    setErrors({});
    setAdding(true);
  }

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = fieldErrors(createCustomerSchema, { name: newName, phone: newPhone, note: '' });
    if (!res.success) {
      setErrors(res.errors as Record<string, string>);
      return;
    }
    try {
      const created = await createCustomer(workspaceId, { name: newName, phone: newPhone, note: '' });
      onChange({ id: created.id, name: created.name, phone: created.phone });
      setAdding(false);
      setOpen(false);
      setQ('');
      toast.success('Đã thêm khách hàng.');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Không thêm được khách hàng.';
      setErrors({ phone: msg });
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setAdding(false);
      }}
    >
      <div className="flex items-center gap-1.5">
        <PopoverTrigger asChild>
          <button data-test="customer-picker-action-1"
            type="button"
            className="flex h-10 flex-1 items-center gap-2 rounded-[var(--radius-ui)] border border-border bg-field px-3 text-left text-sm hover:bg-[var(--color-hover)]"
          >
            <UserRound className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            {value ? (
              <span className="truncate font-medium text-foreground">
                {value.name}
                {value.phone ? ` · ${formatPhone(value.phone)}` : ''}
              </span>
            ) : (
              <span className="text-muted-foreground">Khách lẻ</span>
            )}
          </button>
        </PopoverTrigger>
        {value && (
          <Button data-test="customer-picker-action-2"
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Bỏ chọn khách hàng"
            onClick={() => onChange(null)}
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      <PopoverContent align="start" className="w-80 p-3">
        {!adding ? (
          <div className="space-y-2">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm tên hoặc SĐT…"
            />
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {results.map((c) => (
                <button data-test="customer-picker-action-3"
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onChange({ id: c.id, name: c.name, phone: c.phone });
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[var(--color-hover)]"
                >
                  <LetterAvatar name={c.name} seed={c.id} size="sm" round />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {c.phone ? formatPhone(c.phone) : 'Chưa có SĐT'} · {c.orderCount} đơn
                    </div>
                  </div>
                </button>
              ))}
              <button data-test="customer-picker-action-4"
                type="button"
                onClick={startQuickAdd}
                className="flex w-full items-center gap-1.5 rounded-md px-2 py-2 text-left text-sm font-medium text-primary hover:bg-[var(--color-primary-soft)]"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>Thêm khách {q.trim() ? `"${q.trim()}"` : 'mới'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleQuickCreate} className="space-y-3">
            <div className="text-sm font-semibold">Thêm nhanh khách hàng</div>
            <div className="space-y-1">
              <Input
                placeholder="Tên khách hàng *"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setErrors((p) => ({ ...p, name: '' }));
                }}
              />
              {errors.name && <p className="text-xs text-danger">{errors.name}</p>}
            </div>
            <div className="space-y-1">
              <Input
                placeholder="Số điện thoại"
                value={newPhone}
                onChange={(e) => {
                  setNewPhone(e.target.value);
                  setErrors((p) => ({ ...p, phone: '' }));
                }}
              />
              {errors.phone && <p className="text-xs text-danger">{errors.phone}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <Button data-test="customer-picker-action-5" type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
                Quay lại
              </Button>
              <Button data-test="customer-picker-action-6" type="submit" size="sm">
                Thêm
              </Button>
            </div>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}
