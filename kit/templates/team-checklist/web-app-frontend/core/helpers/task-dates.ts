const VI_TZ = 'Asia/Ho_Chi_Minh';

export function formatVietnamToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: VI_TZ }).format(new Date());
}

export function formatVietnamDateTime(iso: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VI_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}
