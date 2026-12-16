import { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Input } from './ui/input';
import { monthLabel, shiftMonth } from '../../modules/wallet-ledger/period';

type PeriodPickerProps = {
  mode?: 'month' | 'range';
  month: string;
  from?: string;
  to?: string;
  monthOnly?: boolean;
  onMonthChange: (month: string) => void;
  onRangeChange?: (from: string, to: string) => void;
  testId?: string;
};

export default function PeriodPicker({
  mode = 'month',
  month,
  from = '',
  to = '',
  monthOnly = true,
  onMonthChange,
  onRangeChange,
  testId = 'period-picker',
}: PeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);

  return (
    <div data-test={testId} className="inline-flex items-center gap-1 rounded-pill bg-surface px-1.5 py-1 shadow-card border border-border">
      {mode === 'month' && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 rounded-full"
          aria-label="Tháng trước"
          data-test={`${testId}-prev`}
          onClick={() => onMonthChange(shiftMonth(month, -1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
      )}
      <span className="px-2 text-sm font-medium text-foreground whitespace-nowrap">
        {mode === 'range' && from && to ? `${from.slice(8, 10)}/${from.slice(5, 7)} – ${to.slice(8, 10)}/${to.slice(5, 7)}` : monthLabel(month)}
      </span>
      {mode === 'month' && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 rounded-full"
          aria-label="Tháng sau"
          data-test={`${testId}-next`}
          onClick={() => onMonthChange(shiftMonth(month, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      )}
      {!monthOnly && onRangeChange && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button data-test="period-chon-khoang-ngay" type="button" variant="ghost" size="icon" className="size-8 rounded-full" aria-label="Chọn khoảng ngày">
              <Calendar className="size-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 p-4">
            <div className="flex flex-col gap-3">
              <p className="text-sm font-semibold">Khoảng ngày</p>
              <div className="flex flex-col gap-1">
                <label htmlFor="period-from" className="text-xs text-muted-foreground">Từ ngày</label>
                <Input id="period-from" data-test="period-from" type="date" value={draftFrom} onChange={(e) => setDraftFrom(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="period-to" className="text-xs text-muted-foreground">Đến ngày</label>
                <Input id="period-to" data-test="period-to" type="date" value={draftTo} onChange={(e) => setDraftTo(e.target.value)} />
              </div>
              <div className="flex justify-between gap-2 pt-1">
                <Button data-test="period-action"
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onMonthChange(month);
                    setOpen(false);
                  }}
                >
                  Theo tháng
                </Button>
                <Button
                  type="button"
                  size="sm"
                  data-test={`${testId}-apply`}
                  disabled={!draftFrom || !draftTo || draftFrom > draftTo}
                  onClick={() => {
                    onRangeChange(draftFrom, draftTo);
                    setOpen(false);
                  }}
                >
                  Áp dụng
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
