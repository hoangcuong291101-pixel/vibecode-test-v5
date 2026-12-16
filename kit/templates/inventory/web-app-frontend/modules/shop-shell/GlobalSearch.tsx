import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { listProducts } from '../product-catalog/index';
import { listOrders } from '../sales-pos/index';
import { listCustomers } from '../sales-pos/index';
import { formatPhone, formatQty, formatVnd } from '../../core/utils/format';
import { navigate } from '../../core/router';
import { Input } from '../../core/components/ui/input';

type SearchGroup = {
  label: string;
  items: Array<{ id: number; title: string; subtitle: string; href: string }>;
};

export default function GlobalSearch() {
  const { current } = useWorkspace();
  const wsId = current?.id;
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<SearchGroup[]>([]);

  useEffect(() => {
    if (!wsId || !q.trim()) {
      setGroups([]);
      return;
    }
    const term = q.trim();
    const t = setTimeout(() => {
      void Promise.all([
        listProducts(wsId, { q: term, limit: 5 }),
        listOrders(wsId, { q: term }),
        listCustomers(wsId, { q: term, limit: 5 }),
      ]).then(([pRes, oRes, cRes]) => {
        const next: SearchGroup[] = [];
        if (pRes.items.length > 0) {
          next.push({
            label: 'Sản phẩm',
            items: pRes.items.slice(0, 5).map((p) => ({
              id: p.id,
              title: p.name,
              subtitle: `${p.sku} · Tồn ${formatQty(p.stockQty, p.unit)}`,
              href: `/products?p=${p.id}`,
            })),
          });
        }
        if (oRes.items.length > 0) {
          next.push({
            label: 'Đơn hàng',
            items: oRes.items.slice(0, 5).map((o) => ({
              id: o.id,
              title: o.code,
              subtitle: `${o.customerName || 'Khách lẻ'} · ${formatVnd(o.total)}`,
              href: `/sales?id=${o.id}`,
            })),
          });
        }
        if (cRes.items.length > 0) {
          next.push({
            label: 'Khách hàng',
            items: cRes.items.slice(0, 5).map((c) => ({
              id: c.id,
              title: c.name,
              subtitle: c.phone ? formatPhone(c.phone) : 'Chưa có SĐT',
              href: `/customers?id=${c.id}`,
            })),
          });
        }
        setGroups(next);
      });
    }, 220);
    return () => clearTimeout(t);
  }, [wsId, q]);

  return (
    <div className="relative w-full">
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        data-test="global-search-input"
        value={q}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setOpen(false);
            setQ('');
          }
        }}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        placeholder="Tìm sản phẩm, đơn hàng, khách hàng"
        aria-label="Tìm sản phẩm, đơn hàng, khách hàng"
        className="rounded-full pl-9"
      />
      {open && q.trim() && (
        <div className="absolute top-11 left-0 z-40 w-full rounded-[var(--radius-card)] border border-border bg-surface p-2 shadow-lg">
          {groups.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">Không tìm thấy "{q.trim()}".</p>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {groups.map((g) => (
                <div key={g.label}>
                  <div className="px-2 py-1 text-xs font-medium text-muted-foreground">{g.label}</div>
                  {g.items.map((item) => (
                    <button data-test="global-search-action-1"
                      key={`${g.label}-${item.id}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setOpen(false);
                        setQ('');
                        navigate(item.href);
                      }}
                      className="flex w-full items-center justify-between rounded-[var(--radius-ui)] px-2.5 py-2 text-left text-sm hover:bg-[var(--color-hover)]"
                    >
                      <span className="font-medium text-foreground">{item.title}</span>
                      <span className="text-xs text-muted-foreground">{item.subtitle}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
