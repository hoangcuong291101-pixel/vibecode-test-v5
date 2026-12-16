import type { StatusSummary } from '../api/types';
import { cn } from '../lib/utils';
import { COLOR_TONE } from './label-colors';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

type StatusSelectProps = {
  value: StatusSummary | undefined;
  options: StatusSummary[];
  onValueChange: (value: StatusSummary) => void;
  onOpenChange?: (open: boolean) => void;
  label: string;
  disabled?: boolean;
  width?: 'row' | 'full';
  id?: string;
  testId?: string;
  errorId?: string;
  openOnClick?: boolean;
};

export default function StatusSelect({ value, options, onValueChange, onOpenChange, label, disabled, width = 'row', id, testId, errorId, openOnClick }: StatusSelectProps) {
  function pick(id: string) {
    const selected = options.find(status => String(status.id) === id);
    if (selected) onValueChange(selected);
  }
  return (
    <Select value={value ? String(value.id) : undefined} onValueChange={pick} onOpenChange={onOpenChange} disabled={disabled}>
      <SelectTrigger
        openOnClick={openOnClick}
        id={id}
        data-test={testId}
        aria-label={label}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        className={cn('h-9 min-w-0 border-transparent text-xs font-semibold', value && COLOR_TONE[value.color], width === 'row' ? 'w-40' : 'w-full')}
      >
        <SelectValue>{value?.name}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map(status => <SelectItem key={status.id} value={String(status.id)}>{status.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
