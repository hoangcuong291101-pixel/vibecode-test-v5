import { useId, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import ErrorText from './ErrorText';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

type PasswordFieldProps = Omit<ComponentProps<'input'>, 'className' | 'type'> & {
  label: string;
  labelHelp?: ReactNode;
  error?: string;
  hint?: ReactNode;
  testId?: string;
  onUnfilteredPaste?: (value: string) => void;
};

// Password input with a show/hide button inside the box.
export default function PasswordField({ label, labelHelp, error, hint, testId, onUnfilteredPaste, onPaste, onChange, id: givenId, ...rest }: PasswordFieldProps) {
  const autoId = useId();
  const id = givenId ?? autoId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;
  const [visible, setVisible] = useState(false);
  // The last value kept with its line breaks. The input itself holds it without them, and on blur the browser
  // reports that stripped copy as a change; ignoring it keeps the line breaks for the schema to refuse.
  const unfiltered = useRef<string | null>(null);

  return (
    <div className="flex flex-col gap-1.5">
      {labelHelp ? (
        <div className="flex items-center gap-1">
          <Label htmlFor={id}>{label}</Label>
          {labelHelp}
        </div>
      ) : <Label htmlFor={id}>{label}</Label>}
      <div className="relative">
        <Input
          {...rest}
          id={id}
          data-test={testId}
          type={visible ? 'text' : 'password'}
          className="pr-11"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            const kept = unfiltered.current;
            if (kept !== null && event.target.value === kept.replace(/[\r\n]/g, '')) return;
            unfiltered.current = null;
            onChange?.(event);
          }}
          onPaste={(event) => {
            onPaste?.(event);
            if (event.defaultPrevented || !onUnfilteredPaste) return;
            const pasted = event.clipboardData.getData('text');
            // A single-line input strips pasted line breaks before onChange. Let the schema see them.
            if (!/[\r\n]/.test(pasted)) return;
            event.preventDefault();
            const { value, selectionStart, selectionEnd } = event.currentTarget;
            const next = value.slice(0, selectionStart ?? value.length) + pasted + value.slice(selectionEnd ?? value.length);
            unfiltered.current = next;
            onUnfilteredPaste(next);
          }}
        />
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-1/2 right-1 size-8 -translate-y-1/2 text-muted-foreground"
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          data-test={testId && `${testId}-toggle`}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {error && (
        <ErrorText id={errorId} testId={testId && `${testId}-error`} variant="field">
          {error}
        </ErrorText>
      )}
      {hint && <div id={hintId} data-test={testId && `${testId}-hint`} className="text-sm text-muted-foreground">{hint}</div>}
    </div>
  );
}
