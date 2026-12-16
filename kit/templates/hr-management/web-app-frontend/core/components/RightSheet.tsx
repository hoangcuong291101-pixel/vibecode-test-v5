import { useState } from 'react';
import type { ReactNode } from 'react';
import ConfirmDialog from './ConfirmDialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './ui/sheet';

type RightSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  testId?: string;
  description?: string;
  // True when the form has unsaved changes: closing (X, Esc, click outside) then asks first.
  dirty?: boolean;
  // Button row at the bottom (Huỷ, Lưu thay đổi...).
  footer?: ReactNode;
  widthClass?: string;
  children: ReactNode;
};

// The one right-side sheet of the app: up to 720 px wide (full width on phones), header, scrolling body, footer buttons.
// Every create/edit sheet uses it (task, label, invite, note, create team, team invitation).
export default function RightSheet({ open, onOpenChange, title, description, testId, dirty = false, footer, widthClass, children }: RightSheetProps) {
  const [asking, setAsking] = useState(false);

  function handleOpenChange(next: boolean) {
    if (next) return onOpenChange(true);
    if (dirty) return setAsking(true);
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        data-test={testId}
        closeTestId={testId && `${testId}-close`}
        // An inline editor marked data-escape-cancels (subtask rename) uses Esc to cancel its own edit, not to close the sheet.
        onEscapeKeyDown={(event) => {
          if (event.target instanceof Element && event.target.closest('[data-escape-cancels]')) event.preventDefault();
        }}
        className={widthClass ? `${widthClass} gap-0 overflow-hidden rounded-l-card bg-panel p-0 max-md:rounded-none` : 'w-[min(45rem,100vw)] gap-0 overflow-hidden rounded-l-card bg-panel p-0 max-md:rounded-none'}
      >
        <div className="flex h-16 shrink-0 items-center px-6 pr-16">
          <SheetTitle data-test={testId && `${testId}-title`} className="truncate text-xl leading-7 font-semibold">{title}</SheetTitle>
        </div>
        <SheetDescription className="sr-only">{description ?? title}</SheetDescription>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-2 pb-6">{children}</div>
        {footer && <div className="sticky bottom-0 flex shrink-0 gap-3 border-t border-border bg-panel px-6 py-4 [&>*]:flex-1">{footer}</div>}
        <ConfirmDialog
          open={asking}
          title="Bỏ thay đổi chưa lưu?"
          message="Những gì vừa nhập sẽ mất."
          confirmLabel="Bỏ thay đổi"
          cancelLabel="Tiếp tục sửa"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            onOpenChange(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}
