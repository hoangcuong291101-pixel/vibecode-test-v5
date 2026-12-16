import { cn } from '../lib/utils';
import { formatMoney } from '../helpers/money';

type AmountTextProps = {
  value: number;
  signed?: boolean;
  tone?: 'income' | 'expense' | 'transfer' | 'neutral';
  className?: string;
};

export default function AmountText({ value, signed = false, tone = 'neutral', className }: AmountTextProps) {
  const prefix = signed ? (tone === 'income' ? '+' : tone === 'expense' ? '−' : '') : '';
  const absFormatted = formatMoney(signed ? Math.abs(value) : value);
  const toneClass =
    tone === 'income'
      ? 'text-income'
      : tone === 'expense'
        ? 'text-expense'
        : tone === 'transfer'
          ? 'text-transfer'
          : value < 0
            ? 'text-destructive'
            : 'text-foreground';

  return (
    <span className={cn('tabular-nums whitespace-nowrap', toneClass, className)}>
      {prefix}
      {absFormatted}
    </span>
  );
}
