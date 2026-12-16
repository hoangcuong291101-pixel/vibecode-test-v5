import { useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { formatDateRange, shiftYmd, todayVnYmd } from '../utils/format';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

export default function DateRangeButton({
  from,
  to,
  onChange,
  testId = 'dashboard-period',
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState(from);
  const [customTo, setCustomTo] = useState(to);

  const today = todayVnYmd();
  const yesterday = shiftYmd(today, -1);
  const monthStart = `${today.slice(0, 8)}01`;
  const prevMonthDate = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1));
  const prevMonthStart = prevMonthDate.toISOString().slice(0, 10);
  const prevMonthEnd = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 0))
    .toISOString()
    .slice(0, 10);

  const presets = [
    { label: 'Hôm nay', from: today, to: today },
    { label: 'Hôm qua', from: yesterday, to: yesterday },
    { label: '7 ngày qua', from: shiftYmd(today, -6), to: today },
    { label: '30 ngày qua', from: shiftYmd(today, -29), to: today },
    { label: 'Tháng này', from: monthStart, to: today },
    { label: 'Tháng trước', from: prevMonthStart, to: prevMonthEnd },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-test={testId}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-[var(--shadow-card)] transition-colors hover:bg-[var(--color-hover)]"
        >
          <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
          <span>{formatDateRange(from, to)}</span>
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-3 p-3">
        <div className="grid grid-cols-2 gap-1.5">
          {presets.map((p) => (
            <button data-test="date-range-button-action-1"
              key={p.label}
              type="button"
              onClick={() => {
                onChange(p.from, p.to);
                setCustomFrom(p.from);
                setCustomTo(p.to);
                setOpen(false);
              }}
              className="rounded-[var(--radius-ui)] px-2.5 py-1.5 text-left text-sm hover:bg-[var(--color-hover)]"
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="space-y-2 border-t border-border pt-3">
          <div className="text-xs font-medium text-muted-foreground">Tuỳ chọn</div>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
          </div>
          <Button data-test="date-range-button-action-2"
            type="button"
            size="sm"
            className="w-full"
            onClick={() => {
              if (customFrom && customTo && customFrom <= customTo) {
                onChange(customFrom, customTo);
                setOpen(false);
              }
            }}
          >
            Áp dụng
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
