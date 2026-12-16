import type { z } from 'zod';

export type FormErrors = Record<string, string | undefined>;

type FormResult<T> =
  | { success: true; data: T }
  | { success: false; errors: FormErrors; firstField?: string };

export function fieldErrors<S extends z.ZodType>(schema: S, values: unknown): FormResult<z.output<S>> {
  const result = schema.safeParse(values);
  if (result.success) return result;

  const errors: FormErrors = {};
  let firstField: string | undefined;
  for (const issue of result.error.issues) {
    const field = issue.path.length ? issue.path.map(String).join('.') : 'form';
    if (field !== 'form') firstField ??= field;
    if (!Object.hasOwn(errors, field)) errors[field] = issue.message;
  }
  return { success: false, errors, firstField };
}

export function serverErrorField(message: string, map: Readonly<Record<string, string>>): string {
  return Object.hasOwn(map, message) ? map[message] : 'form';
}

export function focusField(field: string | undefined, ids: Readonly<Record<string, string>>, root: Pick<ParentNode, 'querySelectorAll'> = document) {
  const testId = field && (ids[field] ?? ids[field.split('.')[0]]);
  if (!testId) return;
  const target = Array.from(root.querySelectorAll<HTMLElement>(`[data-test="${CSS.escape(testId)}"]`))
    .find((element) => element.getClientRects().length > 0);
  if (!target) return;
  if (target.tabIndex >= 0) target.focus();
  else (target.querySelector<HTMLElement>('button[aria-pressed="true"]') ?? target.querySelector<HTMLElement>('button, input, [tabindex]'))?.focus();
}
