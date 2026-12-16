import type { ReactNode } from 'react';
import { cn } from '../lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

export type Option<T extends string> = { value: T; label: string; icon?: ReactNode };

type OptionSelectProps<T extends string> = {
  value: T;
  options: Option<T>[];
  onValueChange: (value: T) => void;
  // Vietnamese name for screen readers (there is often no visible label next to the control).
  label: string;
  id?: string;
  testId?: string;
  errorId?: string;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
};

// The one Select used for Người làm, Ưu tiên, Trạng thái, Nhóm and filters. Values are strings
// (Radix does not allow ""): use a word such as "none" for "no value" and map it in the caller.
export default function OptionSelect<T extends string>({ value, options, onValueChange, label, id, testId, errorId, disabled, placeholder, className, triggerClassName }: OptionSelectProps<T>) {
  return (
    <Select value={value} onValueChange={(next) => onValueChange(next as T)} disabled={disabled}>
      <SelectTrigger data-test={testId} id={id} aria-label={label} aria-invalid={errorId ? true : undefined} aria-describedby={errorId} className={cn('h-10', triggerClassName, className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <span className="inline-flex items-center gap-2">
              {option.icon}
              {option.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
