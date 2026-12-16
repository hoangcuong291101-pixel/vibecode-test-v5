// Toasts at the bottom center with the sketch look. Show one with notify('Đã lưu.') or notify('Lỗi', 'error').
import { Toaster, toast } from 'sonner';

export const notify = (message: string, type?: 'error') => (type === 'error' ? toast.error(message) : toast(message));
export function ToastHost() {
  return <Toaster position="bottom-center" containerAriaLabel="Thông báo nhanh" toastOptions={{ unstyled: true, classNames: { toast: 'toast', error: 'toast error' } }}/>;
}
