// Pieces shared by the settings groups: card, inline form with "Lưu", and the props every group receives.
import type { FormEvent, ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { z } from 'zod';
import type { SettingsView } from './settings-api';
import { saveSettings } from './settings-api';
import { useForm } from '../../core/hooks/use-form';

export type GroupProps = { view: SettingsView; today: string; onSaved: (view: SettingsView, message: string) => void };

export function SetCard({ title, desc, right, className = '', children }: { title: string; desc?: string; right?: ReactNode; className?: string; children: ReactNode }) {
  return <section className={'card set-card ' + className}>
    <div className="panel-h"><div><h2>{title}</h2>{desc && <p className="muted sm">{desc}</p>}</div>{right}</div>
    {children}
  </section>;
}
export function SetForm({ name, busy, note, onSubmit, children, label = 'Lưu' }: {
  name: string; busy: boolean; note?: string; onSubmit: () => void; children: ReactNode; label?: string;
}) {
  const submit = (event: FormEvent) => { event.preventDefault(); onSubmit(); };
  return <form className="set-form" noValidate onSubmit={submit} data-form={name}>
    {children}
    <div className="set-save">
      <button className="btn btn-primary" type="submit" data-test="settings-submit" data-id={name} disabled={busy} aria-busy={busy || undefined}><Check className="ico"/>{label}</button>
      {note && <span className="muted sm">{note}</span>}
    </div>
  </form>;
}
// One settings form: checks with the shared schema, saves to /settings/<path>, then shows the new view.
export function useSettingsForm<T extends Record<string, string | boolean>>(initial: T, props: GroupProps) {
  const form = useForm('settings', initial);
  const save = <S extends z.ZodType>(path: string, schema: S, raw: unknown, message = 'Đã lưu cài đặt.', serverFields?: Record<string, string>) =>
    form.submit(schema, raw, async data => props.onSaved(await saveSettings(path, data), message), serverFields);
  return { form, save };
}
