// Centered confirm box (sketch "dialog"). Call confirmBox({...}) from anywhere; it resolves with the typed text,
// or null when cancelled. Mount <ConfirmHost/> once.
import { useEffect, useState } from 'react';
import { AlertDialog } from 'radix-ui';

type Options = {
  title: string; body?: string; confirm?: string; danger?: boolean;
  input?: { label: string; placeholder?: string; required?: boolean; error?: string; max?: number; maxError?: string };
};
type Pending = Options & { resolve: (value: string | null) => void };
let open: ((value: Pending) => void) | null = null;
export const confirmBox = (options: Options): Promise<string | null> =>
  new Promise(resolve => { if (open) open({ ...options, resolve }); else resolve(null); });

export function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { open = value => { setText(''); setError(''); setPending(value); }; return () => { open = null; }; }, []);
  if (!pending) return null;
  const close = (value: string | null) => { pending.resolve(value); setPending(null); };
  const ok = () => {
    const value = text.trim();
    const input = pending.input;
    const message = input?.required && !value ? input.error ?? '' : input?.max && [...value].length > input.max ? input.maxError ?? '' : '';
    if (message) { setError(message); return; }
    close(value);
  };
  return <AlertDialog.Root open onOpenChange={next => { if (!next) close(null); }}>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="ov top"/>
      <AlertDialog.Content className="dialog" data-test="confirm-dialog" aria-describedby={undefined}
        onOpenAutoFocus={event => {
          if (pending.input) {
            event.preventDefault();
            document.getElementById('dlg-input')?.focus();
          }
        }}>
        <AlertDialog.Title asChild><h3 data-test="confirm-title">{pending.title}</h3></AlertDialog.Title>
        {pending.body && <p className="muted dlg-body">{pending.body}</p>}
        {pending.input && <div className="field">
          <label htmlFor="dlg-input">{pending.input.label}</label>
          <textarea id="dlg-input" data-test="confirm-textarea" placeholder={pending.input.placeholder} value={text}
            onChange={event => { setText(event.target.value); setError(''); }}/>
          <span className="err" data-test="confirm-textarea-error">{error}</span>
        </div>}
        <div className="actions">
          <AlertDialog.Cancel asChild><button type="button" className="btn" data-test="confirm-dlg-cancel">Huỷ</button></AlertDialog.Cancel>
          <button type="button" className={'btn pill ' + (pending.danger ? 'btn-danger' : 'btn-primary')} data-test="confirm-dlg-ok" onClick={ok}>{pending.confirm ?? 'Đồng ý'}</button>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>;
}
