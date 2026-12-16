import { useState } from 'react';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../core/components/ui/tooltip';

export const USERNAME_RULES = [
  'Từ 3 đến 30 ký tự',
  'Chỉ gồm chữ thường không dấu, số, dấu chấm (.) và gạch dưới (_)',
];

export const PASSWORD_RULES = [
  'Từ 6 đến 128 ký tự',
  'Chỉ gồm chữ không dấu, số và ký hiệu trên bàn phím',
  'Không chứa khoảng trắng hoặc xuống dòng',
];

// Help icon beside account labels, matching the auth tooltip pattern across templates.
export function AuthFieldTooltip({ label, rules, testId }: { label: string; rules: readonly string[]; testId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        type="button"
        aria-label={`Định dạng ${label}`}
        data-test={testId}
        className="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        onClick={(event) => {
          event.preventDefault();
          setOpen((current) => !current);
        }}
      >
        <Info className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="max-w-xs text-sm">
        <ul className="grid gap-1">
          {rules.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}
