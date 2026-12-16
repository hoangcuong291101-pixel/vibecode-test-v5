import type { ReactNode } from 'react';
import ErrorText from './ErrorText';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { Button } from './ui/button';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmIcon?: ReactNode;
  cancelLabel?: string;
  busy?: boolean;
  busyLabel?: string;
  testPrefix?: string;
  destructive?: boolean;
  error?: string;
  // Optional extra content (for example a password field) shown under the message.
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
};

// "Are you sure?" window (shadcn AlertDialog). Focus starts on the cancel button (AlertDialogCancel), so Enter right after opening deletes nothing.
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Xoá',
  confirmIcon,
  cancelLabel = 'Huỷ',
  busy = false,
  busyLabel = 'Đang xử lý…',
  testPrefix = 'confirm',
  destructive = true,
  error,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !busy && onCancel()}>
      <AlertDialogContent data-test={`${testPrefix}-dialog`}>
        <AlertDialogHeader>
          <AlertDialogTitle data-test={`${testPrefix}-title`}>{title}</AlertDialogTitle>
          <AlertDialogDescription data-test={`${testPrefix}-message`}>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {error && <ErrorText testId={`${testPrefix}-error`}>{error}</ErrorText>}
        <AlertDialogFooter>
          <AlertDialogCancel data-test={`${testPrefix}-cancel`} disabled={busy}>{cancelLabel}</AlertDialogCancel>
          <Button data-test={`${testPrefix}-submit`} variant={destructive ? 'destructive' : 'default'} onClick={onConfirm} busy={busy} busyLabel={busyLabel}>
            {confirmIcon}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
