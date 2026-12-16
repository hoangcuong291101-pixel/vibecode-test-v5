import type { ComponentProps } from 'react';
import { cn } from '../lib/utils';
import { Toggle } from './ui/toggle';

type ChipProps = Omit<ComponentProps<typeof Toggle>, 'pressed' | 'defaultPressed' | 'onPressedChange' | 'variant' | 'size'> & {
  pressed: boolean;
};

// Filter chip: a pill that is either pressed (accent color) or not. The parent decides what a click does (onClick).
export default function Chip({ pressed, className, ...rest }: ChipProps) {
  return (
    <Toggle
      {...rest}
      pressed={pressed}
      className={cn(
        'h-auto rounded-full border border-border px-3 py-1 font-normal data-[state=on]:border-transparent data-[state=on]:bg-highlight data-[state=on]:text-highlight-foreground',
        className,
      )}
    />
  );
}
