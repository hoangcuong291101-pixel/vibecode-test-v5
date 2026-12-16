import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { z } from 'zod';
import { ApiError } from '../api/client';
import { fieldErrors, focusField } from '../helpers/form-errors';
import type { FormErrors } from '../helpers/form-errors';
import { testId } from '../helpers/test-id';

type Value = string | boolean;

// Form state for the sketch-style forms: values, one error per field, focus on the first bad field,
// typing clears that field's error, and a second submit is ignored while the first runs.
export function useForm<T extends Record<string, Value>>(scope: string, initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const ids = new Proxy({}, { get: (_, key) => testId(scope, String(key)) }) as Record<string, string>;

  const set = <K extends keyof T>(name: K, value: T[K]) => {
    setValues(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name as string]: undefined, form: undefined }));
  };
  const text = (name: keyof T & string) => ({
    id: 'f-' + scope + '-' + name,
    name,
    value: String(values[name] ?? ''),
    'data-test': testId(scope, name),
    'aria-invalid': errors[name] ? true : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(name, event.target.value as T[typeof name]),
  });
  const check = (name: keyof T & string) => ({
    id: 'f-' + scope + '-' + name,
    name,
    type: 'checkbox' as const,
    checked: Boolean(values[name]),
    'data-test': testId(scope, name),
    onChange: (event: ChangeEvent<HTMLInputElement>) => set(name, event.target.checked as T[typeof name]),
  });
  const fail = (next: FormErrors, root?: ParentNode) => {
    setErrors(next);
    const first = Object.keys(next).find(key => key !== 'form' && next[key]);
    setTimeout(() => focusField(first, ids, root ?? document));
  };
  // Checks with the shared zod schema, then sends. serverFields maps a server sentence to the field it belongs to.
  async function submit<S extends z.ZodType>(schema: S, raw: unknown, send: (data: z.output<S>) => Promise<unknown>,
    serverFields: Readonly<Record<string, string>> = {}): Promise<boolean> {
    if (running.current) return false;
    const result = fieldErrors(schema, raw);
    if (!result.success) { fail(result.errors); return false; }
    running.current = true;
    setBusy(true);
    try {
      await send(result.data);
      return true;
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Có lỗi xảy ra, vui lòng thử lại.';
      fail({ [serverFields[message] ?? 'form']: message });
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { scope, values, setValues, set, errors, setErrors, fail, busy, text, check, submit };
}
// What the field components need from a form (method syntax keeps it assignable from any useForm<T>).
export interface Form {
  scope: string;
  errors: FormErrors;
  text(name: string): ReturnType<ReturnType<typeof useForm>['text']>;
  check(name: string): ReturnType<ReturnType<typeof useForm>['check']>;
  set(name: string, value: string | boolean): void;
}
