// Good: core/ may use Intl and toLocale*String.
export function formatDateCore(d: Date): string {
  return new Intl.DateTimeFormat('vi-VN').format(d) + d.toLocaleDateString('vi-VN');
}
