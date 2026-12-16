import { Input } from './ui/input';

const FMT = new Intl.NumberFormat('vi-VN');

export default function MoneyInput({
  value,
  onChange,
  placeholder = '0',
  id,
  disabled,
  'data-test': dataTest,
  className = '',
}: {
  value: number | null;
  onChange: (next: number | null) => void;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  'data-test'?: string;
  className?: string;
}) {
  const display = value === null || Number.isNaN(value) ? '' : FMT.format(Math.max(0, Math.trunc(value)));
  return (
    <Input
      id={id}
      type="text"
      inputMode="numeric"
      disabled={disabled}
      data-test={dataTest}
      value={display}
      placeholder={placeholder}
      className={`text-right tabular-nums ${className}`}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '');
        if (!digits) {
          onChange(null);
          return;
        }
        onChange(Number(digits));
      }}
    />
  );
}
