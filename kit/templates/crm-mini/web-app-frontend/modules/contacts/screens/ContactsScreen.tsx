import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Search, User } from 'lucide-react';
import type { ContactType } from 'backend/contract';
import type { Member, Role } from '../../../core/api/types';
import Avatar from '../../../core/components/Avatar';
import EmptyState from '../../../core/components/EmptyState';
import LabelChip from '../../../core/components/LabelChip';
import PageHeader from '../../../core/components/PageHeader';
import Pagination from '../../../core/components/Pagination';
import { Button } from '../../../core/components/ui/button';
import { Input } from '../../../core/components/ui/input';
import { navigate } from '../../../core/router';
import { listContacts, listLabels, type ContactDto, type LabelDto } from '../contacts.api';
import ContactSheet from '../components/ContactSheet';

type ContactsScreenProps = {
  workspaceId: number;
  currentUserId: number;
  role: Role;
  members: Member[];
};

const PAGE_SIZE = 20;

export default function ContactsScreen({ workspaceId, currentUserId, role, members }: ContactsScreenProps) {
  const [items, setItems] = useState<ContactDto[]>([]);
  const [labels, setLabels] = useState<LabelDto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [type, setType] = useState<ContactType | ''>('');
  const [labelId, setLabelId] = useState<number | ''>('');
  const [ownerId, setOwnerId] = useState<number | ''>('');
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, lbls] = await Promise.all([
        listContacts(workspaceId, {
          q: q.trim() || undefined,
          type: type || undefined,
          labelId: labelId === '' ? undefined : labelId,
          ownerId: ownerId === '' ? undefined : ownerId,
          page,
          limit: PAGE_SIZE,
        }),
        listLabels(workspaceId),
      ]);
      setItems(res.items);
      setTotal(res.total);
      setLabels(lbls);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, q, type, labelId, ownerId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="w-full min-w-0 space-y-4">
      <PageHeader
        title="Khách hàng"
        subtitle={`${total} khách hàng trong nhóm`}
        actions={
          <Button data-test="contacts-add" onClick={() => setSheetOpen(true)}>
            <Plus className="size-4" />
            Thêm khách
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-card p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            data-test="contacts-search"
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Tìm tên, SĐT, email, công ty..."
            className="pl-9"
          />
        </div>
        <select
          aria-label="Lọc loại khách"
          data-test="contacts-filter-type"
          value={type}
          onChange={(e) => {
            setPage(1);
            setType((e.target.value as ContactType) || '');
          }}
          className="h-9 rounded-ui border border-border bg-field px-3 text-sm"
        >
          <option value="">Tất cả loại</option>
          <option value="person">Cá nhân</option>
          <option value="company">Công ty</option>
        </select>
        <select
          aria-label="Lọc nhãn"
          data-test="contacts-filter-label"
          value={labelId}
          onChange={(e) => {
            setPage(1);
            setLabelId(e.target.value ? Number(e.target.value) : '');
          }}
          className="h-9 rounded-ui border border-border bg-field px-3 text-sm"
        >
          <option value="">Tất cả nhãn</option>
          {labels.map((lb) => (
            <option key={lb.id} value={lb.id}>
              {lb.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc người phụ trách"
          data-test="contacts-filter-owner"
          value={ownerId}
          onChange={(e) => {
            setPage(1);
            setOwnerId(e.target.value ? Number(e.target.value) : '');
          }}
          className="h-9 rounded-ui border border-border bg-field px-3 text-sm"
        >
          <option value="">Mọi phụ trách</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.displayName}
            </option>
          ))}
        </select>
      </div>

      {!loading && items.length === 0 ? (
        <EmptyState
          title="Chưa có khách hàng nào"
          hint="Thêm khách hàng đầu tiên để bắt đầu theo dõi cơ hội và lịch sử chăm sóc."
          action={
            <Button data-test="contacts-empty-add" onClick={() => setSheetOpen(true)}>
              <Plus className="size-4" />
              Thêm khách hàng
            </Button>
          }
        />
      ) : (
        <div className="w-full overflow-x-auto rounded-card border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Khách hàng</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Liên hệ</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Nhãn</th>
                <th className="px-4 py-3 font-medium">Phụ trách</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((c) => (
                <tr
                  key={c.id}
                  data-test={`contact-row-${c.id}`}
                  onClick={() => navigate(`/contacts/${c.id}`)}
                  className="cursor-pointer transition hover:bg-hover"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 font-medium text-foreground">
                      {c.type === 'company' ? <Building2 className="size-4 text-muted-foreground" /> : <User className="size-4 text-muted-foreground" />}
                      <span>{c.name}</span>
                    </div>
                    {c.company ? <div className="pl-6 text-xs text-muted-foreground">{c.company}</div> : null}
                  </td>
                  <td className="hidden px-4 py-3 text-xs text-muted-foreground sm:table-cell">
                    <div>{c.phone || '–'}</div>
                    <div>{c.email || ''}</div>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {c.labels.map((lb) => (
                        <LabelChip key={lb.id} name={lb.name} color={lb.color} />
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Avatar user={{ id: c.ownerId, displayName: c.ownerName, avatarUrl: c.ownerAvatarUrl }} size="sm" />
                      <span className="text-xs">
                        {c.ownerName}
                        {c.ownerLeft ? <span className="ml-1 text-danger">(đã rời nhóm)</span> : null}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} pageCount={pageCount} onPageChange={setPage} testPrefix="contacts" />

      {sheetOpen ? (
        <ContactSheet
          key="new"
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          workspaceId={workspaceId}
          role={role}
          currentUserId={currentUserId}
          members={members}
          labels={labels}
          onSaved={() => void load()}
        />
      ) : null}
    </div>
  );
}
