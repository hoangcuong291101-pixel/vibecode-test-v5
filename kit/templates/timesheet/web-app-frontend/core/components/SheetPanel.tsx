// Right-hand sheet (bottom sheet on phones) with the sketch look. Focus stays inside; Esc or the overlay closes it.
import type { FormEvent, ReactNode } from 'react';
import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';

type Props = {
  scope: string;
  title: string;
  desc?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  onSubmit?: () => void;
  children: ReactNode;
};
export default function SheetPanel({ scope, title, desc, onClose, footer, onSubmit, children }: Props) {
  const submit = (event: FormEvent) => { event.preventDefault(); onSubmit?.(); };
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="ov" data-test={scope + '-overlay'}/>
      <Dialog.Content className="sheet" aria-describedby={undefined} data-test={scope + '-sheet'}>
        <div className="sheet-h">
          <div><Dialog.Title asChild><h2 data-test={scope + '-title'}>{title}</h2></Dialog.Title>{desc && <p className="muted sm sheet-desc">{desc}</p>}</div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Đóng" data-test={scope + '-close-sheet'} onClick={onClose}><X className="ico"/></button>
        </div>
        {onSubmit
          ? <form className="sheet-b" id={scope + '-form'} noValidate onSubmit={submit}>{children}</form>
          : <div className="sheet-b">{children}</div>}
        {footer && <div className="sheet-f">{footer}</div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
export const CloseButton = ({ scope, onClose, label = 'Huỷ', primary }: { scope: string; onClose: () => void; label?: string; primary?: boolean }) =>
  <button type="button" className={'btn' + (primary ? ' btn-primary' : '')} data-test={scope + '-cancel'} onClick={onClose}>{label}</button>;
export const SubmitButton = ({ scope, label, busy }: { scope: string; label: string; busy?: boolean }) =>
  <button type="submit" form={scope + '-form'} className="btn btn-primary" data-test={scope + '-submit'} disabled={busy} aria-busy={busy || undefined}>{label}</button>;
