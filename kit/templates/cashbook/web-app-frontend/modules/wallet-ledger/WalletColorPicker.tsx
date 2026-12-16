import { Check } from 'lucide-react';
import { WALLET_COLORS } from 'backend/contract';
import type { WalletColor } from 'backend/contract';
import { cn } from '../../core/lib/utils';
import { WALLET_BG_CLASS } from './wallet-style';

type WalletColorPickerProps = {
  value: WalletColor;
  onChange: (color: WalletColor) => void;
  testId?: string;
};

export default function WalletColorPicker({ value, onChange, testId = 'wallet-color-picker' }: WalletColorPickerProps) {
  return (
    <div data-test={testId} className="flex flex-wrap gap-2.5">
      {WALLET_COLORS.map((color) => {
        const selected = color === value;
        return (
          <button
            key={color}
            type="button"
            data-test={`${testId}-${color}`}
            aria-label={`Màu ${color}`}
            aria-pressed={selected}
            onClick={() => onChange(color)}
            className={cn(
              'grid size-9 place-items-center rounded-full text-on-wallet transition-transform',
              WALLET_BG_CLASS[color],
              selected && 'ring-2 ring-ring ring-offset-2 ring-offset-surface scale-105',
            )}
          >
            {selected && <Check className="size-4" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
