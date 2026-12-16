import { Check } from 'lucide-react';
import type { LabelColor } from '../api/types';
import { cn } from '../lib/utils';
import { COLOR_NAMES, COLOR_SWATCH, LABEL_COLORS } from './label-colors';

type ColorPickerProps = { value: LabelColor; onChange: (color: LabelColor) => void; label: string; testId?: string; errorId?: string };

// Pick one of the 8 colors (team color, label color). A group of toggle buttons; the chosen one shows a check.
export default function ColorPicker({ value, onChange, label, testId, errorId }: ColorPickerProps) {
  return (
    <div data-test={testId} role="group" aria-label={label} className="flex flex-wrap gap-2">
      {LABEL_COLORS.map((color) => (
        <button
          key={color}
          data-test={testId && `${testId}-option`}
          data-id={color}
          type="button"
          aria-pressed={value === color}
          aria-describedby={errorId}
          aria-label={COLOR_NAMES[color]}
          title={COLOR_NAMES[color]}
          onClick={() => onChange(color)}
          className={cn(
            'inline-flex size-8 items-center justify-center rounded-lg border-2 border-transparent text-foreground transition-colors outline-none hover:border-border focus-visible:ring-[3px] focus-visible:ring-ring/50 active:border-muted-foreground aria-pressed:border-foreground',
            COLOR_SWATCH[color],
          )}
        >
          {value === color && <Check className="size-4" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
