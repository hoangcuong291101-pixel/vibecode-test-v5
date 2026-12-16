import { useEffect, useState } from 'react';
import { ApiError } from '../../../core/api/client';
import type { Member, Role } from '../../../core/api/types';
import ErrorText from '../../../core/components/ErrorText';
import RightSheet from '../../../core/components/RightSheet';
import { Button } from '../../../core/components/ui/button';
import { Input } from '../../../core/components/ui/input';
import { listContacts, type ContactDto } from '../../contacts/index';
import { createFollowUp, type FollowUpDto } from '../follow-ups.api';
import { canAssignFollowUp, vnTodayDateString } from '../follow-ups-ui';

type FollowUpSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: number;
  role: Role;
  currentUserId: number;
  members: Member[];
  defaultContactId?: number;
  onSaved: (saved: FollowUpDto) => void;
};

export default function FollowUpSheet({
  open,
  onOpenChange,
  workspaceId,
  role,
  currentUserId,
  members,
  defaultContactId,
  onSaved,
}: FollowUpSheetProps) {
  const [title, setTitle] = useState('');
  const [contacts, setContacts] = useState<ContactDto[]>([]);
  const [contactId, setContactId] = useState<number>(defaultContactId ?? 0);
  const [dueDate, setDueDate] = useState<string>(vnTodayDateString());
  const [dueTime, setDueTime] = useState('');
  const [ownerId, setOwnerId] = useState<number>(currentUserId);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const canAssign = canAssignFollowUp(role);

  useEffect(() => {
    if (!open || defaultContactId) return;
    let active = true;
    void listContacts(workspaceId, { limit: 50 }).then((res) => {
      if (!active) return;
      setContacts(res.items);
      setContactId((prev) => prev || res.items[0]?.id || 0);
    });
    return () => {
      active = false;
    };
  }, [open, workspaceId, defaultContactId]);

  async function handleSubmit() {
    setError('');
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề nhắc việc.');
      return;
    }
    const targetContactId = defaultContactId ?? contactId;
    if (!targetContactId) {
      setError('Vui lòng chọn khách hàng.');
      return;
    }
    setBusy(true);
    try {
      const saved = await createFollowUp(workspaceId, {
        contactId: targetContactId,
        title: title.trim(),
        dueDate,
        dueTime,
        ...(canAssign ? { ownerId } : {}),
      });
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể tạo nhắc việc.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <RightSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Thêm nhắc gọi lại"
      testId="followup-sheet"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" data-test="followup-cancel" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Huỷ
          </Button>
          <Button type="button" data-test="followup-save" onClick={handleSubmit} disabled={busy}>
            {busy ? 'Đang lưu…' : 'Lưu nhắc việc'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-6 pb-6">
        {error ? <ErrorText>{error}</ErrorText> : null}
        <div>
          <label htmlFor="fu-title" className="mb-1 block text-sm font-medium">
            Nội dung nhắc việc *
          </label>
          <Input
            id="fu-title"
            data-test="followup-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Gọi lại chốt báo giá"
          />
        </div>
        {!defaultContactId ? (
          <div>
            <label htmlFor="fu-contact" className="mb-1 block text-sm font-medium">
              Khách hàng *
            </label>
            <select
              id="fu-contact"
              data-test="followup-contact"
              value={contactId}
              onChange={(e) => setContactId(Number(e.target.value))}
              className="h-9 w-full rounded-ui border border-border bg-field px-3 text-sm"
            >
              {contacts.length === 0 ? <option value={0}>Chưa có khách hàng</option> : null}
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.company ? ` (${c.company})` : ''}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="fu-date" className="mb-1 block text-sm font-medium">
              Ngày hẹn *
            </label>
            <Input id="fu-date" data-test="followup-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="fu-time" className="mb-1 block text-sm font-medium">
              Giờ hẹn (tuỳ chọn)
            </label>
            <Input id="fu-time" data-test="followup-time" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </div>
        </div>
        {canAssign ? (
          <div>
            <label htmlFor="fu-owner" className="mb-1 block text-sm font-medium">
              Giao cho
            </label>
            <select
              id="fu-owner"
              data-test="followup-owner"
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
      </div>
    </RightSheet>
  );
}
