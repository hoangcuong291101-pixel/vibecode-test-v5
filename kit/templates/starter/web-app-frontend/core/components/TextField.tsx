import { useId } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import ErrorText from './ErrorText';
import { Input, Textarea } from './ui/input';
import { Label } from './ui/label';

type CommonProps = {
  label: string;
  labelHelp?: ReactNode;
  hint?: ReactNode;
  error?: string;
  testId?: string;
};

type InputProps = CommonProps & { multiline?: false } & Omit<ComponentProps<'input'>, 'className'>;
type TextareaProps = CommonProps & { multiline: true } & Omit<ComponentProps<'textarea'>, 'className'>;

// Label + input (or textarea with `multiline`) + error text under it.
export default function TextField(props: InputProps | TextareaProps) {
  const autoId = useId();
  const { label, labelHelp, hint, error, testId, multiline, id: givenId, ...rest } = props;
  const id = givenId ?? autoId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const shared = {
    id,
    'data-test': testId,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined,
  } as const;

  return (
    <div className="flex flex-col gap-1.5">
      {labelHelp ? (
        <div className="flex items-center gap-1">
          <Label htmlFor={id}>{label}</Label>
          {labelHelp}
        </div>
      ) : <Label htmlFor={id}>{label}</Label>}
      {multiline ? (
        <Textarea {...(rest as Omit<TextareaProps, 'label' | 'error' | 'multiline' | 'id'>)} {...shared} />
      ) : (
        <Input {...(rest as Omit<InputProps, 'label' | 'error' | 'multiline' | 'id'>)} {...shared} />
      )}
      {error && (
        <ErrorText id={errorId} testId={testId && `${testId}-error`} variant="field">
          {error}
        </ErrorText>
      )}
      {hint && <div id={hintId} data-test={testId && `${testId}-hint`} className="text-sm text-muted-foreground">{hint}</div>}
    </div>
  );
}
