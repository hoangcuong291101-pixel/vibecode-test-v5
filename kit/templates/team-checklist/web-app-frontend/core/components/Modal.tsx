import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { cn } from '../lib/utils';

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  // false while something is being sent: no Esc, no click outside, no close button.
  dismissable?: boolean;
  children: ReactNode;
};

const SIZE_CLASS = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-3xl' } as const;

// A window over the page (shadcn Dialog): header (title + close button), body (scrolls when long), footer (buttons, right-aligned).
// Mark one element data-autofocus to start focus on it; otherwise focus starts on the first field.
export default function Modal({ open, onClose, title, footer, size = 'md', dismissable = true, children }: ModalProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const keepOpen = (event: Event) => event.preventDefault();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && dismissable && onClose()}>
      <DialogContent
        ref={boxRef}
        className={cn(SIZE_CLASS[size])}
        showCloseButton={dismissable}
        onEscapeKeyDown={dismissable ? undefined : keepOpen}
        onPointerDownOutside={dismissable ? undefined : keepOpen}
        onInteractOutside={dismissable ? undefined : keepOpen}
        onOpenAutoFocus={(event) => {
          const target = boxRef.current?.querySelector<HTMLElement>('[data-autofocus]');
          if (target) {
            event.preventDefault();
            target.focus();
          }
        }}
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">{title}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <DialogFooter className="border-t border-border pt-4">{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
