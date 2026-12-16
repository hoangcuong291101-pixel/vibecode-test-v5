// Form controls with the sketch look: label, control, hint, error under the field (data-test '<scope>-<name>-error').
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { fmtNum, parseMoney, MAX_MONEY } from 'backend/contract';
import { testId } from '../helpers/test-id';
import type { Form } from '../hooks/use-form';

type FieldProps = { form: Form; name: string; label: ReactNode; labelHelp?: ReactNode; hint?: ReactNode; children: ReactNode; className?: string };
export function Field({ form, name, label, labelHelp, hint, children, className = '' }: FieldProps) {
  const test = testId(form.scope, name);
  const id = 'f-' + form.scope + '-' + name;
  return <div className={'field ' + className}>
    {labelHelp ? <div className="field-head"><label htmlFor={id}>{label}</label>{labelHelp}</div> : <label htmlFor={id}>{label}</label>}
    {children}
    {hint && <span className="hint" data-test={test + '-hint'}>{hint}</span>}
    <span className="err" data-test={test + '-error'}>{form.errors[name] ?? ''}</span>
  </div>;
}
type InputExtra = {
  type?: string; placeholder?: string; inputMode?: 'numeric' | 'decimal' | 'tel';
  autoComplete?: string; autoCapitalize?: string; autoFocus?: boolean; disabled?: boolean; 'aria-describedby'?: string;
};
export function TextField({ form, name, label, labelHelp, hint, className, ...extra }: Omit<FieldProps, 'children'> & InputExtra) {
  return <Field form={form} name={name} label={label} labelHelp={labelHelp} hint={hint} className={className}><input className="input" {...extra} {...form.text(name)}/></Field>;
}
export function AreaField({ form, name, label, hint, placeholder }: Omit<FieldProps, 'children'> & { placeholder?: string }) {
  return <Field form={form} name={name} label={label} hint={hint}><textarea placeholder={placeholder} {...form.text(name)}/></Field>;
}
export function SelectField({ form, name, label, hint, options, disabled, className }: Omit<FieldProps, 'children'> & {
  options: [string, string, boolean?][]; disabled?: boolean;
}) {
  return <Field form={form} name={name} label={label} hint={hint} className={className}>
    <select className="select" disabled={disabled} {...form.text(name)}>
      {options.map(([value, text, off]) => <option key={value} value={value} disabled={off}>{text}</option>)}
    </select>
  </Field>;
}
// Unit shown at the right of the box ("phút", "đ"...).
export function UnitField({ form, name, label, unit, money, hint }: Omit<FieldProps, 'children'> & { unit: string; money?: boolean }) {
  const props = form.text(name);
  return <Field form={form} name={name} label={label} hint={hint}>
    <div className="unit-input">
      <input className="input" inputMode={money ? 'numeric' : 'decimal'} {...props} onChange={event => form.set(name, money ? groupMoney(event.target.value) : event.target.value)}/>
      <span>{unit}</span>
    </div>
  </Field>;
}
// Typing plain digits adds the thousands dots, as in the sketch (1250000 → 1.250.000).
export function groupMoney(raw: string): string {
  if (!/^-?\d+$/.test(raw)) return raw;
  const amount = parseMoney(raw);
  return amount !== null && Math.abs(amount) <= MAX_MONEY ? (amount < 0 ? '-' : '') + fmtNum(amount) : raw;
}
export function MoneyField({ form, name, label, hint, placeholder }: Omit<FieldProps, 'children'> & { placeholder?: string }) {
  const props = form.text(name);
  return <Field form={form} name={name} label={label} hint={hint}>
    <input className="input" inputMode="numeric" placeholder={placeholder} {...props} onChange={event => form.set(name, groupMoney(event.target.value))}/>
  </Field>;
}
export function PasswordField({ form, name, label, labelHelp, hint, autoComplete, placeholder }: Omit<FieldProps, 'children'> & { autoComplete: string; placeholder?: string }) {
  const [shown, setShown] = useState(false);
  const unfiltered = useRef<string | null>(null);
  const inputProps = form.text(name);
  return <Field form={form} name={name} label={label} labelHelp={labelHelp} hint={hint}>
    <div className="password-row">
      <input
        className="input"
        type={shown ? 'text' : 'password'}
        autoComplete={autoComplete}
        placeholder={placeholder}
        {...inputProps}
        onChange={event => {
          const kept = unfiltered.current;
          if (kept !== null && event.target.value === kept.replace(/[\r\n]/g, '')) return;
          unfiltered.current = null;
          inputProps.onChange(event);
        }}
        onPaste={event => {
          const pasted = event.clipboardData.getData('text');
          // A single-line input strips pasted line breaks before onChange. Keep them so the schema rejects whitespace.
          if (!/[\r\n]/.test(pasted)) return;
          event.preventDefault();
          const { value, selectionStart, selectionEnd } = event.currentTarget;
          const next = value.slice(0, selectionStart ?? value.length) + pasted + value.slice(selectionEnd ?? value.length);
          unfiltered.current = next;
          form.set(name, next);
        }}
      />
      <button type="button" className="btn btn-icon" data-test={testId(form.scope, name) + '-toggle'} aria-label={shown ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        onClick={() => setShown(value => !value)}>{shown ? <EyeOff className="ico"/> : <Eye className="ico"/>}</button>
    </div>
  </Field>;
}
export function SwitchRow({ form, name, label, sub, disabled }: { form: Form; name: string; label: ReactNode; sub?: ReactNode; disabled?: boolean }) {
  return <label className="set-row switch-row">
    <span className="grow">{label}{sub && <small className="muted">{sub}</small>}</span>
    <input className="switch" disabled={disabled} {...form.check(name)}/>
  </label>;
}
export function FormError({ form }: { form: Form }) {
  return <p className="err" role="alert" data-test={form.scope + '-error'}>{form.errors.form ?? ''}</p>;
}
