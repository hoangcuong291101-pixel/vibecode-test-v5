import { CircleAlert, CircleCheck, Info, LoaderCircle } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import type { ToasterProps } from 'sonner';

// Mounted once (in AppLayout). Show a message from anywhere with: import { toast } from 'sonner'; toast.success('Đã lưu.').
// `unstyled` + classNames: the look comes from the kit tokens, not from sonner's own CSS.
function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      containerAriaLabel="Thông báo"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: 'pointer-events-none flex w-full items-center gap-3 rounded-lg border border-l-4 border-border bg-popover p-4 text-sm text-popover-foreground shadow-card',
          success: 'border-l-success',
          error: 'border-l-destructive',
          title: 'font-semibold',
          description: 'text-muted-foreground',
        },
      }}
      icons={{
        success: <CircleCheck className="size-4 text-success" aria-hidden="true" />,
        error: <CircleAlert className="size-4 text-destructive" aria-hidden="true" />,
        info: <Info className="size-4" aria-hidden="true" />,
        loading: <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />,
      }}
      {...props}
    />
  );
}

export { Toaster };
