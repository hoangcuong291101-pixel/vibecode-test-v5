import { useState } from 'react';
import type { ContactType } from 'backend/contract';
import type { Member, Role } from '../../../core/api/types';
import ErrorText from '../../../core/components/ErrorText';
import LabelChip from '../../../core/components/LabelChip';
import RightSheet from '../../../core/components/RightSheet';
import { Button } from '../../../core/components/ui/button';
import { Input } from '../../../core/components/ui/input';
import { ApiError } from '../../../core/api/client';
import { fieldErrors, type FormErrors } from '../../../core/helpers/form-errors';
import { createContact, updateContact, type ContactDto, type LabelDto } from '../contacts.api';
import { canChangeContactOwner, contactFormSchema } from '../contacts-ui';

type ContactSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: number;
  role: Role;
  currentUserId: number;
  members: Member[];
  labels: LabelDto[];
  contact?: ContactDto | null;
  onSaved: (saved: ContactDto) => void;
};

export default function ContactSheet({
  open,
  onOpenChange,
  workspaceId,
  role,
  currentUserId,
  members,
  labels,
  contact,
  onSaved,
}: ContactSheetProps) {
  const isEdit = Boolean(contact);
  const [type, setType] = useState<ContactType>(contact?.type ?? 'person');
  const [name, setName] = useState(contact?.name ?? '');
  const [company, setCompany] = useState(contact?.company ?? '');
  const [phone, setPhone] = useState(contact?.phone ?? '');
  const [email, setEmail] = useState(contact?.email ?? '');
  const [ownerId, setOwnerId] = useState<number>(contact?.ownerId ?? currentUserId);
  const [labelIds, setLabelIds] = useState<number[]>(contact?.labels.map((l) => l.id) ?? []);
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const canChangeOwner = canChangeContactOwner(role);

  function toggleLabel(id: number) {
    setLabelIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSubmit() {
    setServerError('');
    const parsed = fieldErrors(contactFormSchema, { type, name, company, phone, email, ownerId, labelIds });
    if (!parsed.success) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        type: parsed.data.type,
        name: parsed.data.name,
        company: parsed.data.company,
        phone: parsed.data.phone,
        email: parsed.data.email,
        labelIds: parsed.data.labelIds,
        ...(canChangeOwner ? { ownerId: parsed.data.ownerId } : {}),
      };
      const saved = isEdit && contact
        ? await updateContact(workspaceId, contact.id, payload)
        : await createContact(workspaceId, payload);
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Không thể lưu khách hàng.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <RightSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Sửa khách hàng' : 'Thêm khách hàng'}
      testId="contact-sheet"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" data-test="contact-cancel" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Huỷ
          </Button>
          <Button type="button" data-test="contact-save" onClick={handleSubmit} disabled={busy}>
            {busy ? 'Đang lưu…' : isEdit ? 'Lưu thay đổi' : 'Thêm khách'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-6 pb-6">
        {serverError ? <ErrorText>{serverError}</ErrorText> : null}
        <div>
          <span className="mb-1 block text-sm font-medium">Loại khách hàng</span>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              data-test="contact-type-person"
              variant={type === 'person' ? 'default' : 'outline'}
              onClick={() => setType('person')}
            >
              Cá nhân
            </Button>
            <Button
              type="button"
              data-test="contact-type-company"
              variant={type === 'company' ? 'default' : 'outline'}
              onClick={() => setType('company')}
            >
              Công ty
            </Button>
          </div>
        </div>
        <div>
          <label htmlFor="contact-name" className="mb-1 block text-sm font-medium">
            Tên khách hàng *
          </label>
          <Input
            id="contact-name"
            data-test="contact-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={type === 'company' ? 'Ví dụ: Công ty Ánh Dương' : 'Ví dụ: Nguyễn Minh Tuấn'}
          />
          {errors.name ? <ErrorText variant="field">{errors.name}</ErrorText> : null}
        </div>
        <div>
          <label htmlFor="contact-company" className="mb-1 block text-sm font-medium">
            Công ty
          </label>
          <Input
            id="contact-company"
            data-test="contact-company"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Tên công ty (tuỳ chọn)"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-phone" className="mb-1 block text-sm font-medium">
              Số điện thoại
            </label>
            <Input
              id="contact-phone"
              data-test="contact-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0901234567"
            />
          </div>
          <div>
            <label htmlFor="contact-email" className="mb-1 block text-sm font-medium">
              Email
            </label>
            <Input
              id="contact-email"
              data-test="contact-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ten@congty.vn"
            />
            {errors.email ? <ErrorText variant="field">{errors.email}</ErrorText> : null}
          </div>
        </div>
        {canChangeOwner ? (
          <div>
            <label htmlFor="contact-owner" className="mb-1 block text-sm font-medium">
              Người phụ trách
            </label>
            <select
              id="contact-owner"
              data-test="contact-owner"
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
        {labels.length > 0 ? (
          <div>
            <span className="mb-1.5 block text-sm font-medium">Nhãn</span>
            <div className="flex flex-wrap gap-2">
              {labels.map((lb) => {
                const active = labelIds.includes(lb.id);
                return (
                  <button
                    key={lb.id}
                    type="button"
                    data-test={`contact-label-${lb.id}`}
                    onClick={() => toggleLabel(lb.id)}
                    className={`rounded-ui border px-1 py-0.5 transition ${active ? 'border-primary ring-1 ring-primary' : 'border-transparent opacity-70 hover:opacity-100'}`}
                  >
                    <LabelChip name={lb.name} color={lb.color} />
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </RightSheet>
  );
}
