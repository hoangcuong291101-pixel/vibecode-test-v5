import { useEffect, useState } from 'react';
import { ApiError } from '../../../core/api/client';
import type { Member, Role } from '../../../core/api/types';
import ErrorText from '../../../core/components/ErrorText';
import RightSheet from '../../../core/components/RightSheet';
import { Button } from '../../../core/components/ui/button';
import { Input } from '../../../core/components/ui/input';
import { listContacts, type ContactDto } from '../../contacts/index';
import { createDeal, updateDeal, type DealDto, type StageDto } from '../deals.api';
import { canChangeDealOwner, formatVnd, parseVndShortcut } from '../deals-ui';

type DealSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: number;
  role: Role;
  currentUserId: number;
  members: Member[];
  stages?: StageDto[];
  defaultContactId?: number;
  deal?: DealDto | null;
  onSaved: (saved: DealDto) => void;
};

export default function DealSheet({
  open,
  onOpenChange,
  workspaceId,
  role,
  currentUserId,
  members,
  stages = [],
  defaultContactId,
  deal,
  onSaved,
}: DealSheetProps) {
  const isEdit = Boolean(deal);
  const [title, setTitle] = useState(deal?.title ?? '');
  const [contactSearch, setContactSearch] = useState('');
  const [contacts, setContacts] = useState<ContactDto[]>([]);
  const [contactId, setContactId] = useState<number>(deal?.contactId ?? defaultContactId ?? 0);
  const [stageId, setStageId] = useState<number>(deal?.stageId ?? stages[0]?.id ?? 0);
  const [valueInput, setValueInput] = useState(deal ? String(deal.value) : '');
  const [expectedCloseDate, setExpectedCloseDate] = useState(deal?.expectedCloseDate ?? '');
  const [ownerId, setOwnerId] = useState<number>(deal?.ownerId ?? currentUserId);
  const [note, setNote] = useState(deal?.note ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const canChangeOwner = canChangeDealOwner(role);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void listContacts(workspaceId, { q: contactSearch.trim() || undefined, limit: 30 }).then((res) => {
      if (!active) return;
      setContacts(res.items);
      setContactId((prev) => prev || res.items[0]?.id || 0);
    });
    return () => {
      active = false;
    };
  }, [open, workspaceId, contactSearch]);

  const parsedValue = parseVndShortcut(valueInput);

  async function handleSubmit() {
    setError('');
    if (!title.trim()) {
      setError('Vui lòng nhập tên cơ hội.');
      return;
    }
    if (!contactId) {
      setError('Vui lòng chọn khách hàng.');
      return;
    }
    if (parsedValue === null) {
      setError('Giá trị VND không hợp lệ (ví dụ: 15tr, 500k, 2500000).');
      return;
    }
    setBusy(true);
    try {
      const saved = isEdit && deal
        ? await updateDeal(workspaceId, deal.id, {
            contactId,
            title: title.trim(),
            value: parsedValue,
            expectedCloseDate,
            note: note.trim(),
            ...(canChangeOwner ? { ownerId } : {}),
          })
        : await createDeal(workspaceId, {
            contactId,
            stageId: stageId || undefined,
            title: title.trim(),
            value: parsedValue,
            expectedCloseDate,
            note: note.trim(),
            ...(canChangeOwner ? { ownerId } : {}),
          });
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể lưu cơ hội.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <RightSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Sửa cơ hội' : 'Thêm cơ hội'}
      testId="deal-sheet"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" data-test="deal-cancel" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Huỷ
          </Button>
          <Button type="button" data-test="deal-save" onClick={handleSubmit} disabled={busy}>
            {busy ? 'Đang lưu…' : isEdit ? 'Lưu thay đổi' : 'Tạo cơ hội'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-6 pb-6">
        {error ? <ErrorText>{error}</ErrorText> : null}
        <div>
          <label htmlFor="deal-title" className="mb-1 block text-sm font-medium">
            Tên cơ hội *
          </label>
          <Input
            id="deal-title"
            data-test="deal-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Gói phần mềm quản lý 20 người"
          />
        </div>
        <div>
          <label htmlFor="deal-contact-search" className="mb-1 block text-sm font-medium">
            Khách hàng *
          </label>
          <Input
            id="deal-contact-search"
            data-test="deal-contact-search"
            value={contactSearch}
            onChange={(e) => setContactSearch(e.target.value)}
            placeholder="Tìm khách hàng theo tên hoặc SĐT..."
            className="mb-2"
          />
          <select
            aria-label="Chọn khách hàng"
            data-test="deal-contact"
            value={contactId}
            onChange={(e) => setContactId(Number(e.target.value))}
            className="h-9 w-full rounded-ui border border-border bg-field px-3 text-sm"
          >
            {contacts.length === 0 ? <option value={0}>Không có khách hàng phù hợp</option> : null}
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.company ? ` (${c.company})` : ''}
              </option>
            ))}
          </select>
        </div>
        {!isEdit && stages.length > 0 ? (
          <div>
            <label htmlFor="deal-stage" className="mb-1 block text-sm font-medium">
              Giai đoạn
            </label>
            <select
              id="deal-stage"
              data-test="deal-stage"
              value={stageId}
              onChange={(e) => setStageId(Number(e.target.value))}
              className="h-9 w-full rounded-ui border border-border bg-field px-3 text-sm"
            >
              {stages.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="deal-value" className="mb-1 block text-sm font-medium">
              Giá trị (hỗ trợ 15tr, 500k)
            </label>
            <Input
              id="deal-value"
              data-test="deal-value"
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              placeholder="Ví dụ: 15tr"
            />
            {parsedValue !== null ? (
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">{formatVnd(parsedValue)}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="deal-close-date" className="mb-1 block text-sm font-medium">
              Ngày dự kiến chốt
            </label>
            <Input
              id="deal-close-date"
              data-test="deal-close-date"
              type="date"
              value={expectedCloseDate}
              onChange={(e) => setExpectedCloseDate(e.target.value)}
            />
          </div>
        </div>
        {canChangeOwner ? (
          <div>
            <label htmlFor="deal-owner" className="mb-1 block text-sm font-medium">
              Người phụ trách
            </label>
            <select
              id="deal-owner"
              data-test="deal-owner"
              value={ownerId}
              onChange={(e) => setOwnerId(Number(e.target.value))}
              className="h-9 w-full rounded-ui border border-border bg-field px-3 text-sm"
            >
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div>
          <label htmlFor="deal-note" className="mb-1 block text-sm font-medium">
            Ghi chú
          </label>
          <textarea
            id="deal-note"
            data-test="deal-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Nhu cầu chính, đối thủ hoặc lưu ý khi báo giá..."
            className="w-full rounded-ui border border-border bg-field px-3 py-2 text-sm outline-none focus:border-focus"
          />
        </div>
      </div>
    </RightSheet>
  );
}
