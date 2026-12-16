import { Minus, Plus } from 'lucide-react';
import { Button } from './ui/button';

export default function QtyStepper({
  value,
  min = 1,
  max = 1000000,
  onChange,
  disabled,
  'data-test': dataTest,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  'data-test'?: string;
}) {
  return (
    <div className="inline-flex items-center rounded-[var(--radius-ui)] border border-border bg-field">
      <Button data-test="qty-stepper-action-1"
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 rounded-r-none"
        disabled={disabled || value <= min}
        aria-label="Giảm số lượng"
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus className="size-3.5" aria-hidden="true" />
      </Button>
      <input
        type="number"
        min={min}
        max={max}
        disabled={disabled}
        data-test={dataTest}
        value={value}
        aria-label="Số lượng"
        className="w-12 bg-transparent text-center text-sm font-medium tabular-nums focus:outline-none"
        onChange={(e) => {
          const parsed = Number.parseInt(e.target.value, 10);
          if (!Number.isNaN(parsed)) {
            onChange(Math.min(max, Math.max(min, parsed)));
          }
        }}
      />
      <Button data-test="qty-stepper-action-1"
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 rounded-l-none"
        disabled={disabled || value >= max}
        aria-label="Tăng số lượng"
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus className="size-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
}
