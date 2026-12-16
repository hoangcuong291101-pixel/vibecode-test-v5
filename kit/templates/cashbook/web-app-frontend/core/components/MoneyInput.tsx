import { useEffect, useRef, useState } from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import ErrorText from './ErrorText';
import { cn } from '../lib/utils';
import { formatNumberVi, parseMoney } from '../helpers/money';

type MoneyInputProps = {
  id?: string;
  testId?: string;
  label: string;
  value: number | null;
  onChange: (value: number | null, raw: string) => void;
  error?: string;
  disabled?: boolean;
  placeholder?: string;
  size?: 'default' | 'lg';
  tone?: 'income' | 'expense' | 'transfer' | 'neutral';
  allowNegative?: boolean;
  // Puts the cursor in the field when it first shows (quick-add sheet: type the amount right away).
  focusOnMount?: boolean;
};

export default function MoneyInput({
  id,
  testId,
  label,
  value,
  onChange,
  error,
  disabled,
  placeholder = '0',
  size = 'default',
  tone = 'neutral',
  allowNegative = false,
  focusOnMount = false,
}: MoneyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusOnMount) inputRef.current?.focus();
  }, [focusOnMount]);
  const [text, setText] = useState(() => (value !== null ? formatNumberVi(value) : ''));

  useEffect(() => {
    if (value === null) {
      setText((prev) => (parseMoney(prev) !== null ? '' : prev));
    } else {
      setText(formatNumberVi(value));
    }
  }, [value]);

  const inputId = id ?? testId ?? 'money-input';
  const errorId = testId ? `${testId}-error` : undefined;

  const toneClass =
    tone === 'income'
      ? 'text-income'
      : tone === 'expense'
        ? 'text-expense'
        : tone === 'transfer'
          ? 'text-transfer'
          : 'text-foreground';

  function handleChange(raw: string) {
    setText(raw);
    if (!raw.trim()) {
      onChange(null, '');
      return;
    }
    const parsed = parseMoney(raw);
    if (parsed !== null) {
      if (!allowNegative && parsed < 0) {
        onChange(parsed, raw);
        return;
      }
      onChange(parsed, raw);
    } else {
      onChange(null, raw);
    }
  }

  function handleBlur() {
    if (value !== null) {
      setText(formatNumberVi(value));
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId} className="text-sm font-medium text-foreground">
        {label}
      </Label>
      <div className="relative flex items-center">
        <Input
          id={inputId}
          data-test={testId}
          inputMode="numeric"
          ref={inputRef}
          disabled={disabled}
          placeholder={placeholder}
          value={text}
          aria-invalid={Boolean(error)}
          aria-describedby={error && errorId ? errorId : undefined}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={handleBlur}
          className={cn(
            'pr-9 text-right tabular-nums',
            size === 'lg' ? 'h-14 text-[30px] leading-9 font-semibold' : 'h-10 text-[15px]',
            toneClass,
            error && 'border-destructive focus-visible:ring-destructive',
          )}
        />
        <span className="pointer-events-none absolute right-3 text-sm font-medium text-muted-foreground">
          đ
        </span>
      </div>
      {error && <ErrorText testId={errorId}>{error}</ErrorText>}
    </div>
  );
}
