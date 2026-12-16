import { useState } from 'react';
import { Check, Info } from 'lucide-react';
import {
  MAX_DISPLAY_NAME_LENGTH, MAX_PASSWORD_LENGTH, MAX_USERNAME_LENGTH, MIN_PASSWORD_LENGTH, MIN_USERNAME_LENGTH,
} from "backend/contract";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../../core/components/ui/tooltip";

export const USERNAME_RULES = [
  `Từ ${MIN_USERNAME_LENGTH} đến ${MAX_USERNAME_LENGTH} ký tự`,
  'Chỉ gồm chữ thường không dấu và số',
];

export const PASSWORD_RULES = [
  `Từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự`,
  'Có cả chữ và số. Chữ có thể viết hoa hoặc viết thường',
  'Không dùng dấu, khoảng trắng hoặc ký tự đặc biệt',
];

export const DISPLAY_NAME_RULES = [`Từ 1 đến ${MAX_DISPLAY_NAME_LENGTH} ký tự. Có thể dùng tiếng Việt có dấu`];

export function AuthFieldRules({ rules }: { rules: readonly string[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {rules.map((rule) => (
        <li key={rule} className="flex items-start gap-1.5">
          <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{rule}</span>
        </li>
      ))}
    </ul>
  );
}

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
          setOpen(true);
        }}
      >
        <Info className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="max-w-[min(18rem,calc(100vw-2rem))] text-sm">
        <ul className="grid gap-1">
          {rules.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}
